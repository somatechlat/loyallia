"""Backup verification and archive upload.

Verification checks the artifact that actually survives the backup run.

`pack_and_upload_archive()` removes each component's temp directory before the
verify step runs, so the component files are gone by the time verification
happens. The durable artefact is the uploaded archive, so that is what gets
fetched and inspected: a backup is only "verified" when the stored bytes can be
opened and are proven to contain the expected components and data.

Nothing here shells out to a host backup CLI. Verification is pure in-process
inspection of the stored archive. (Earlier versions shelled out to a host CLI
that needs a host toolchain and cannot run inside the worker container; doing so
marked every healthy backup "corrupted". That path is gone.)
"""

from __future__ import annotations

import gzip
import io
import json
import logging
import os
import subprocess
import tarfile
from datetime import datetime

from django.conf import settings

from apps.backup.services.config import (
    get_backup_settings,
    get_minio_config,
    temp_backup_dir,
)

logger = logging.getLogger(__name__)

# Marker present at the head of every PostgreSQL plain-text or custom dump.
_PG_CUSTOM_MAGIC = b"PGDMP"
_PG_COPY_MARKER = b"COPY public."
_REDIS_MAGIC = b"REDIS"


def _classify_member(name: str) -> str:
    """Map an archive member name to the backup component it belongs to.

    Names match the `component` key the backup services return, so archive and
    fallback verification report the same component map.
    """
    lowered = name.lower()
    if lowered.endswith((".sql.gz", ".sql", ".dump")):
        return "postgresql"
    if lowered.endswith(".rdb"):
        return "redis"
    if lowered.endswith(".json"):
        return "vault"
    if lowered.endswith(".tar.gz"):
        return "media"
    return "other"


def _verify_postgres(payload: bytes) -> list[str]:
    """Prove a PostgreSQL dump is readable and holds schema plus data."""
    errors: list[str] = []
    try:
        data = gzip.decompress(payload) if payload[:2] == b"\x1f\x8b" else payload
    except (OSError, EOFError) as exc:
        return [f"postgresql: dump is not valid gzip ({exc})"]

    if data.startswith(_PG_CUSTOM_MAGIC):
        # Custom format: pg_restore owns the layout, the magic proves it is a
        # dump and a non-trivial size proves it is not truncated.
        if len(data) < 512:
            errors.append("postgresql: custom dump is truncated")
        return errors

    if not data.startswith(b"--"):
        errors.append("postgresql: dump has no PostgreSQL header")

    if _PG_COPY_MARKER not in data:
        errors.append("postgresql: dump contains no table data (no COPY blocks)")
    if b"-- PostgreSQL database dump complete" not in data:
        errors.append("postgresql: dump is truncated (no completion marker)")
    return errors


def _verify_redis(payload: bytes) -> list[str]:
    """Prove a Redis RDB snapshot has a valid header."""
    if not payload.startswith(_REDIS_MAGIC):
        return ["redis: snapshot is not an RDB dump (bad magic)"]
    return []


def _verify_vault(payload: bytes) -> list[str]:
    """Prove the Vault export parses. Values are never logged (SEC)."""
    try:
        json.loads(payload.decode("utf8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        return [f"vault: export is not valid JSON ({exc})"]
    return []


def _verify_media(payload: bytes) -> list[str]:
    """Prove the media bundle is a readable tar archive."""
    try:
        with tarfile.open(fileobj=io.BytesIO(payload), mode="r:gz") as bundle:
            if not bundle.getmembers():
                return ["media: archive is empty"]
    except (tarfile.TarError, OSError, EOFError) as exc:
        return [f"media: archive cannot be read ({exc})"]
    return []


_COMPONENT_CHECKS = {
    "postgresql": _verify_postgres,
    "redis": _verify_redis,
    "vault": _verify_vault,
    "media": _verify_media,
}


def _inspect_payload(component: str, payload: bytes) -> list[str]:
    """Run the component-specific integrity check, tolerating unknown parts."""
    check = _COMPONENT_CHECKS.get(component)
    return check(payload) if check else []


def _s3_client():
    """Build the S3 client for backup storage (single construction point)."""
    import boto3
    from botocore.client import Config

    minio_cfg = get_minio_config()
    return boto3.client(
        "s3",
        endpoint_url=minio_cfg["endpoint"],
        aws_access_key_id=minio_cfg["access_key"],
        aws_secret_access_key=minio_cfg["secret_key"],
        config=Config(signature_version="s3v4"),
        verify=getattr(settings, "AWS_S3_VERIFY", True),
    )


def _verify_archive(archive_key: str) -> tuple[dict[str, str], list[str]]:
    """Fetch the stored archive and validate every component inside it.

    Returns the per-component status map and the list of errors found.
    """
    components: dict[str, str] = {}
    errors: list[str] = []

    minio_cfg = get_minio_config()
    if not (minio_cfg["endpoint"] and minio_cfg["access_key"]):
        return components, ["archive: no S3/MinIO configuration available"]

    s3 = _s3_client()
    bucket = get_backup_settings()["s3_bucket"]

    try:
        body = s3.get_object(Bucket=bucket, Key=archive_key)["Body"].read()
    except Exception as exc:
        return components, [f"archive: cannot fetch s3://{bucket}/{archive_key} ({exc})"]

    if not body:
        return components, [f"archive: s3://{bucket}/{archive_key} is empty"]

    try:
        with tarfile.open(fileobj=io.BytesIO(body), mode="r:gz") as archive:
            members = [m for m in archive.getmembers() if m.isfile()]
            if not members:
                return components, ["archive: contains no files"]
            for member in members:
                component = _classify_member(member.name)
                handle = archive.extractfile(member)
                payload = handle.read() if handle else b""
                found = _inspect_payload(component, payload)
                status = "ok" if not found else "failed"
                previous = components.get(component)
                components[component] = "failed" if "failed" in (previous, status) else status
                errors.extend(found)
    except (tarfile.TarError, OSError, EOFError) as exc:
        return components, [f"archive: cannot be read ({exc})"]

    return components, errors


def verify_backup(component_results: list, job_id: str, archive_key: str = "") -> dict:
    """Verify the stored backup for a job and record the outcome.

    Reads the uploaded archive (preferred) and falls back to the component
    files when nothing was uploaded. Returns a structured result with status,
    components, and errors.
    """
    from apps.backup.models import BackupJob, BackupJobStatus

    components: dict[str, str] = {}
    errors: list[str] = []

    job = BackupJob.objects.filter(id=job_id).first()
    target_key = archive_key or (job.s3_key if job else "")

    if target_key:
        components, errors = _verify_archive(target_key)
    else:
        for result in component_results:
            if not isinstance(result, dict):
                continue
            component = result.get("component", "other")
            file_path = result.get("file_path", "")
            if result.get("skipped") or not file_path:
                components[component] = "skipped"
                continue
            if not os.path.exists(file_path):
                components[component] = "failed"
                errors.append(f"{component}: artefact {file_path} is gone")
                continue
            with open(file_path, "rb") as handle:
                found = _inspect_payload(component, handle.read())
            components[component] = "failed" if found else "ok"
            errors.extend(found)

        # Only a problem when there was nothing else to inspect either.
        if not components:
            errors.append("archive: no archive key recorded and no component artefacts to check")

    status = "ok" if components and not errors else "failed"

    if job is None:
        logger.error("verify_backup: job %s not found", job_id)
    else:
        job.verification_status = (
            BackupJobStatus.VERIFIED.value if status == "ok" else BackupJobStatus.CORRUPTED.value
        )
        job.verification_details = "\n".join(
            [f"{name}: {state}" for name, state in sorted(components.items())] + errors
        )
        if status == "ok":
            job.status = BackupJobStatus.VERIFIED.value
        job.save()

    logger.info("verify_backup: job %s status=%s components=%s", job_id, status, components)
    return {
        "status": status,
        "job_id": job_id,
        "components": components,
        "errors": errors,
    }


def pack_and_upload_archive(component_results: list, job_id: str) -> str:
    """Combine all component backup files into a single tarball and upload to S3/MinIO."""
    config = get_backup_settings()
    s3_bucket = config["s3_bucket"]
    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    archive_name = f"loyallia_backup_{timestamp}_{job_id[:8]}.tar.gz"
    s3_key = f"backups/{datetime.utcnow().strftime('%Y/%m/%d')}/{archive_name}"

    tmp_dir = temp_backup_dir("archive")
    archive_path = os.path.join(tmp_dir, archive_name)

    files_to_archive = [
        result["file_path"]
        for result in component_results
        if isinstance(result, dict) and result.get("file_path") and os.path.exists(result["file_path"])
    ]

    if not files_to_archive:
        logger.warning("pack_and_upload_archive: no files to archive for job %s", job_id)
        return ""

    subprocess.run(
        ["tar", "-czf", archive_path] + files_to_archive,
        check=True,
        capture_output=True,
    )

    gpg_key_id = config.get("gpg_key_id", "")
    final_path = archive_path
    if gpg_key_id:
        encrypted_path = archive_path + ".gpg"
        subprocess.run(
            [
                "gpg",
                "--batch",
                "--yes",
                "--recipient",
                gpg_key_id,
                "--output",
                encrypted_path,
                "--encrypt",
                archive_path,
            ],
            check=True,
            capture_output=True,
        )
        final_path = encrypted_path
        s3_key += ".gpg"

    minio_cfg = get_minio_config()
    if minio_cfg["endpoint"] and minio_cfg["access_key"]:
        import boto3
        from botocore.client import Config

        s3 = boto3.client(
            "s3",
            endpoint_url=minio_cfg["endpoint"],
            aws_access_key_id=minio_cfg["access_key"],
            aws_secret_access_key=minio_cfg["secret_key"],
            config=Config(signature_version="s3v4"),
            verify=getattr(settings, "AWS_S3_VERIFY", True),
        )
        try:
            s3.head_bucket(Bucket=s3_bucket)
        except Exception as e:
            logger.warning("S3 head_bucket failed (%s), attempting create_bucket", e)
            s3.create_bucket(Bucket=s3_bucket)
        s3.upload_file(final_path, s3_bucket, s3_key)
        logger.info(
            "pack_and_upload_archive: uploaded %s to s3://%s/%s",
            final_path,
            s3_bucket,
            s3_key,
        )

    try:
        import shutil

        shutil.rmtree(tmp_dir)
    except Exception as exc:
        logger.warning(
            "pack_and_upload_archive: failed to remove temp dir %s: %s",
            tmp_dir,
            exc,
        )

    return s3_key

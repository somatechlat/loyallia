"""Unit tests for apps.backup.services.verification artifact checks.

A backup is only trustworthy if the bytes that were stored can be opened and
proven to contain the data. These tests drive the real integrity checkers over
real PostgreSQL dumps, Redis RDB snapshots, Vault exports and media bundles,
and assert that `verify_backup` records the outcome on the BackupJob.

Why this exists: verification used to shell out to `deploy/backups/backup`,
which needs host tooling the worker container does not have, so every healthy
backup was marked `corrupted`. The S3 transport is the only thing replaced
here, using the same minimal-fake pattern as `test_vault_put_secret.py`.
"""

from __future__ import annotations

import gzip
import io
import json
import tarfile

import pytest

from apps.backup.models import BackupJob, BackupJobStatus
from apps.backup.services import verification

# --- real artefact builders -------------------------------------------------


def _plain_dump(complete: bool = True) -> bytes:
    """A minimal but genuine pg_dump plain-text body."""
    body = (
        b"-- PostgreSQL database dump\n"
        b"\n"
        b"SET statement_timeout = 0;\n"
        b"\n"
        b"CREATE TABLE public.loyallia_customers (id uuid);\n"
        b"\n"
        b"COPY public.loyallia_customers (id) FROM stdin;\n"
        b"0b1c2d3e-0000-4000-8000-000000000001\n"
        b"\\.\n"
        b"\n"
    )
    if complete:
        body += b"-- PostgreSQL database dump complete\n"
    return body


def _archive(members: dict[str, bytes]) -> bytes:
    """Build a real tar.gz containing the given name -> bytes members."""
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w:gz") as bundle:
        for name, payload in members.items():
            info = tarfile.TarInfo(name=name)
            info.size = len(payload)
            bundle.addfile(info, io.BytesIO(payload))
    return buffer.getvalue()


# --- component name mapping ------------------------------------------------


@pytest.mark.parametrize(
    ("member", "expected"),
    [
        ("tmp/pg_1/loyallia_pg_1.sql.gz", "postgresql"),
        ("tmp/pg_1/loyallia_pg_1.dump", "postgresql"),
        ("tmp/redis_1/loyallia_redis_1.rdb", "redis"),
        ("tmp/vault_1/loyallia_vault_1.json", "vault"),
        ("tmp/media_1/loyallia_media_1.tar.gz", "media"),
        ("tmp/notes.txt", "other"),
    ],
)
def test_classify_member_matches_service_component_names(member, expected):
    """Archive members must map to the same names the services report."""
    assert verification._classify_member(member) == expected


# --- PostgreSQL -------------------------------------------------------------


def test_plain_dump_with_data_verifies_clean():
    assert verification._verify_postgres(_plain_dump()) == []


def test_gzip_compressed_dump_verifies_clean():
    assert verification._verify_postgres(gzip.compress(_plain_dump())) == []


def test_custom_format_dump_verifies_clean():
    custom = b"PGDMP" + b"\x00" * 2048
    assert verification._verify_postgres(custom) == []


def test_truncated_dump_is_flagged():
    errors = verification._verify_postgres(_plain_dump(complete=False))
    assert any("truncated" in e for e in errors)


def test_dump_without_table_data_is_flagged():
    schema_only = (
        b"-- PostgreSQL database dump\n"
        b"CREATE TABLE public.loyallia_customers (id uuid);\n"
        b"-- PostgreSQL database dump complete\n"
    )
    errors = verification._verify_postgres(schema_only)
    assert any("no table data" in e for e in errors)


def test_non_dump_bytes_are_flagged():
    errors = verification._verify_postgres(b"not a dump at all")
    assert errors


def test_corrupt_gzip_is_flagged_not_raised():
    errors = verification._verify_postgres(b"\x1f\x8bgarbage")
    assert any("gzip" in e for e in errors)


# --- Redis ------------------------------------------------------------------


def test_valid_rdb_verifies_clean():
    assert verification._verify_redis(b"REDIS0011" + b"\x00" * 32) == []


def test_bad_rdb_magic_is_flagged():
    assert verification._verify_redis(b"NOTRDB") != []


# --- Vault (SEC: values must never surface) ---------------------------------


def test_valid_vault_export_verifies_clean():
    payload = json.dumps({"data": {"data": {"api_key": "synthetic-value"}}}).encode()
    assert verification._verify_vault(payload) == []


def test_invalid_vault_export_is_flagged():
    assert verification._verify_vault(b"{not json") != []


def test_vault_secret_values_never_appear_in_errors():
    secret = "synthetic-never-logged-value"
    errors = verification._verify_vault(b"{" + secret.encode() + b"")
    assert secret not in " ".join(errors)


# --- Media ------------------------------------------------------------------


def test_media_bundle_with_files_verifies_clean():
    assert verification._verify_media(_archive({"a.txt": b"hello"})) == []


def test_media_bundle_garbage_is_flagged():
    assert verification._verify_media(b"not a tarball") != []


# --- verify_backup end to end ---------------------------------------------


class _FakeS3:
    """Minimal S3 transport double: returns a stored body or raises."""

    def __init__(self, body: bytes | Exception):
        self._body = body

    def get_object(self, Bucket, Key):
        if isinstance(self._body, Exception):
            raise self._body
        return {"Body": io.BytesIO(self._body)}


def _job() -> BackupJob:
    return BackupJob.objects.create(status=BackupJobStatus.COMPLETED.value)


def _run_verify(monkeypatch, body, job, archive_key="backups/2026/01/01/a.tar.gz"):
    fake = _FakeS3(body)
    monkeypatch.setattr(verification, "get_minio_config", lambda: {
        "endpoint": "http://minio.test",
        "access_key": "synthetic",
        "secret_key": "synthetic",
    })
    monkeypatch.setattr(verification, "get_backup_settings", lambda: {"s3_bucket": "loyallia-backups"})
    monkeypatch.setattr(verification, "_s3_client", lambda: fake)
    return verification.verify_backup([], job.id, archive_key)


@pytest.mark.django_db
def test_good_archive_marks_job_verified(monkeypatch):
    job = _job()
    payload = _archive(
        {
            "tmp/pg_1/dump.sql.gz": gzip.compress(_plain_dump()),
            "tmp/redis_1/dump.rdb": b"REDIS0011",
            "tmp/vault_1/vault.json": json.dumps({"data": {}}).encode(),
        }
    )
    result = _run_verify(monkeypatch, payload, job)

    assert result["status"] == "ok"
    assert result["components"] == {
        "postgresql": "ok",
        "redis": "ok",
        "vault": "ok",
    }
    job.refresh_from_db()
    assert job.verification_status == BackupJobStatus.VERIFIED.value
    assert job.status == BackupJobStatus.VERIFIED.value


@pytest.mark.django_db
def test_corrupt_archive_marks_job_corrupted(monkeypatch):
    job = _job()
    payload = _archive({"tmp/pg_1/dump.sql.gz": b"\x1f\x8bgarbage"})
    result = _run_verify(monkeypatch, payload, job)

    assert result["status"] == "failed"
    assert result["errors"]
    job.refresh_from_db()
    assert job.verification_status == BackupJobStatus.CORRUPTED.value
    assert job.status != BackupJobStatus.VERIFIED.value


@pytest.mark.django_db
def test_unfetchable_archive_is_a_failed_verification(monkeypatch):
    job = _job()
    result = _run_verify(monkeypatch, RuntimeError("s3 down"), job)

    assert result["status"] == "failed"
    assert any("cannot fetch" in e for e in result["errors"])
    job.refresh_from_db()
    assert job.verification_status == BackupJobStatus.CORRUPTED.value


@pytest.mark.django_db
def test_job_without_archive_key_fails_without_crashing():
    job = _job()
    result = verification.verify_backup([], job.id)

    assert result["status"] == "failed"
    assert any("no archive key" in e for e in result["errors"])
    job.refresh_from_db()
    assert job.verification_status == BackupJobStatus.CORRUPTED.value


@pytest.mark.django_db
def test_skipped_components_do_not_fail_verification():
    """A deliberately skipped component (e.g. Vault off) is not corruption."""
    job = _job()
    result = verification.verify_backup(
        [{"component": "vault", "file_path": "", "skipped": True}], job.id
    )
    assert result["components"]["vault"] == "skipped"


@pytest.mark.django_db
def test_fallback_checks_component_files_when_nothing_was_uploaded(tmp_path, monkeypatch):
    dump = tmp_path / "dump.sql.gz"
    dump.write_bytes(gzip.compress(_plain_dump()))
    job = _job()
    monkeypatch.setattr(verification, "get_minio_config", lambda: {"endpoint": "", "access_key": ""})

    result = verification.verify_backup(
        [{"component": "postgresql", "file_path": str(dump)}], job.id
    )

    assert result["status"] == "ok"
    assert result["components"] == {"postgresql": "ok"}

"""Unit tests for apps.backup.services.cleanup retention.

The retention task used to die nightly with `InvalidCursorName`: it walked the
expired rows with `QuerySet.iterator()`, which opens a server-side cursor, then
called S3 `delete_object` inside the loop. Each S3 round-trip lets PgBouncer
re-assign the pooled backend, so the named cursor was gone by the next FETCH.

These tests assert retention behaviour and pin the fix: cleanup must complete
even if `iterator()` is made unusable, because it no longer depends on it.
"""

from __future__ import annotations

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.backup.models import BackupJob, BackupJobStatus
from apps.backup.services import cleanup


class _FakeS3:
    """Minimal S3 transport double recording delete_object calls."""

    def __init__(self, failing: bool = False):
        self.deleted: list[str] = []
        self._failing = failing

    def delete_object(self, Bucket, Key):
        if self._failing:
            raise RuntimeError("synthetic S3 outage")
        self.deleted.append(Key)
        return {}


def _backdate(job: BackupJob, days: int) -> None:
    """Rewrite created_at; auto_now_add would otherwise pin it to now."""
    BackupJob.objects.filter(id=job.id).update(
        created_at=timezone.now() - timedelta(days=days)
    )


def _make_job(days_old: int, status: str, s3_key: str = "") -> BackupJob:
    job = BackupJob.objects.create(
        status=status,
        s3_key=s3_key,
        backup_type="full",
    )
    _backdate(job, days_old)
    return job


def _fake_s3(monkeypatch, s3: _FakeS3, *, configured: bool = True):
    """Wire cleanup to a fake S3 transport (or none at all)."""
    monkeypatch.setattr(
        cleanup,
        "get_minio_config",
        lambda: {
            "endpoint": "http://minio.test" if configured else "",
            "access_key": "synthetic" if configured else "",
            "secret_key": "synthetic",
        },
    )
    if configured:
        monkeypatch.setattr("boto3.client", lambda *a, **kw: s3)


@pytest.mark.django_db
def test_expired_jobs_are_deleted_and_recent_ones_kept(monkeypatch):
    old = _make_job(45, BackupJobStatus.COMPLETED.value)
    recent = _make_job(3, BackupJobStatus.COMPLETED.value)
    _fake_s3(monkeypatch, _FakeS3())

    result = cleanup.cleanup_old_backups()

    assert result["deleted_jobs"] == 1
    assert BackupJob.objects.filter(id=old.id).count() == 0
    assert BackupJob.objects.filter(id=recent.id).count() == 1


@pytest.mark.django_db
def test_still_running_jobs_are_never_purged(monkeypatch):
    """A backup in flight must survive retention even if it is old."""
    running = _make_job(90, BackupJobStatus.RUNNING.value)
    _fake_s3(monkeypatch, _FakeS3())

    cleanup.cleanup_old_backups()

    assert BackupJob.objects.filter(id=running.id).count() == 1


@pytest.mark.django_db
def test_s3_objects_are_deleted_for_purged_jobs(monkeypatch):
    s3 = _FakeS3()
    _make_job(45, BackupJobStatus.COMPLETED.value, s3_key="backups/2026/01/01/a.tar.gz")
    _fake_s3(monkeypatch, s3)

    result = cleanup.cleanup_old_backups()

    assert result["deleted_s3_objects"] == 1
    assert s3.deleted == ["backups/2026/01/01/a.tar.gz"]


@pytest.mark.django_db
def test_job_without_archive_key_is_purged_without_an_s3_call(monkeypatch):
    s3 = _FakeS3()
    _make_job(45, BackupJobStatus.FAILED.value, s3_key="")
    _fake_s3(monkeypatch, s3)

    result = cleanup.cleanup_old_backups()

    assert result["deleted_jobs"] == 1
    assert s3.deleted == []


@pytest.mark.django_db
def test_s3_outage_does_not_block_retention(monkeypatch):
    """Retention must still purge rows when object storage is unreachable."""
    _make_job(45, BackupJobStatus.COMPLETED.value, s3_key="backups/2026/01/01/a.tar.gz")
    _fake_s3(monkeypatch, _FakeS3(failing=True))

    result = cleanup.cleanup_old_backups()

    assert result["deleted_jobs"] == 1
    assert result["deleted_s3_objects"] == 0


@pytest.mark.django_db
def test_cleanup_does_not_depend_on_server_side_cursors(monkeypatch):
    """Regression guard for the nightly InvalidCursorName crash.

    Break `QuerySet.iterator()` outright: retention must still work because it
    materialises its rows instead of streaming them across S3 round-trips.
    """
    _make_job(45, BackupJobStatus.COMPLETED.value, s3_key="backups/2026/01/01/a.tar.gz")
    _fake_s3(monkeypatch, _FakeS3())

    def _explode(self, *args, **kwargs):
        raise AssertionError("iterator() must not be used by cleanup_old_backups")

    monkeypatch.setattr("django.db.models.query.QuerySet.iterator", _explode)

    result = cleanup.cleanup_old_backups()

    assert result["deleted_jobs"] == 1

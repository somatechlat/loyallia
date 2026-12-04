"""Clear rate-limit counters so all windows start fresh.

The rate limiter (``common.rate_limit``) writes counters via the default Django
cache. How they are cleared depends on the cache backend:

* ``django_redis`` (production): deletes the ``rl:*`` counter keys from Redis,
  accounting for ``KEY_PREFIX`` / version namespacing.
* ``LocMemCache`` (development): counters live in the API process memory and
  cannot be removed from another process — restarting the API container clears
  them. The command reports this instead of pretending to succeed.

Usage::

    python manage.py reset_rate_limits [--pattern "rl:*"] [--dry-run]
"""

from django.core.cache import cache
from django.core.management.base import BaseCommand

RATE_KEY_GLOB = "rl:*"


class Command(BaseCommand):
    """Delete rate-limit counter keys (Redis) or report the dev limitation."""

    help = "Clear rate-limit counters (Redis rl:* keys; LocMemCache needs an API restart)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--pattern",
            default=RATE_KEY_GLOB,
            help=f"Key substring to delete (default: {RATE_KEY_GLOB!r}).",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Count matching keys without deleting anything.",
        )

    def handle(self, *args, **options):
        pattern = options["pattern"]
        dry_run = options["dry_run"]

        client = self._redis_client()
        if client is None:
            backend = getattr(cache, "_wrapped", cache).__class__.__name__
            self.stdout.write(
                self.style.WARNING(
                    f"Cache backend is {backend}: rate-limit "
                    "counters are process-local and cannot be cleared from this "
                    "process. Restart the API container to reset them "
                    "(docker compose restart api)."
                )
            )
            return

        # django_redis namespacing (KEY_PREFIX:version:key) means raw counters
        # are not literally `rl:*` in the keyspace — match on the substring.
        match = f"*{pattern}*"
        keys = list(client.scan_iter(match=match, count=500))
        if dry_run:
            self.stdout.write(f"would delete {len(keys)} key(s) matching {match!r}.")
            return

        if keys:
            try:
                client.unlink(*keys)
            except Exception:  # noqa: BLE001 — UNLINK unsupported on old Redis
                client.delete(*keys)
        self.stdout.write(self.style.SUCCESS(f"deleted {len(keys)} rate-limit key(s)."))

    @staticmethod
    def _redis_client():
        """Return the raw Redis client behind django_redis, or None."""
        try:
            client = getattr(cache, "client", None)
            if client is not None:
                return client.get_client()
        except Exception:  # noqa: BLE001 — fall through
            pass
        try:
            from django_redis import get_redis_connection

            return get_redis_connection("default")
        except Exception:  # noqa: BLE001
            return None

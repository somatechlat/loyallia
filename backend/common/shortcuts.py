"""Shortcuts with API-safe error semantics.

`get_object_or_404` here is a drop-in for `django.shortcuts.get_object_or_404`
that treats an unparseable lookup value the same as "no match".

Why: path parameters arrive as strings and are handed straight to `id=` on UUID
fields. `UUIDField.to_python` raises Django's `ValidationError` on a malformed
value (e.g. `/api/v1/customers/not-a-uuid/`), and `get_object_or_404` only
translates `DoesNotExist` — so the `ValidationError` escaped the handler and the
client got a 500 for what is semantically a 404: a value that cannot match any
row can never identify a resource.

The same wrapper keeps the existing exception type for the normal case
(`Http404`), so genuinely missing rows respond exactly as before.
"""

from django.core.exceptions import ValidationError
from django.http import Http404
from django.shortcuts import get_object_or_404 as _django_get_object_or_404

__all__ = ["get_object_or_404"]


def get_object_or_404(klass, *args, **kwargs):
    """`django.shortcuts.get_object_or_404` that maps malformed lookup values to 404."""
    try:
        return _django_get_object_or_404(klass, *args, **kwargs)
    except ValidationError as exc:
        raise Http404("No object matches the given query.") from exc

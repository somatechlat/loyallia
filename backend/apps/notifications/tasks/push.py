"""
Loyallia Push Notification Celery Tasks (apps/notifications/tasks/push.py)

Single notification dispatch task.
"""

import logging

from celery import shared_task
from django.conf import settings

logger = logging.getLogger(__name__)



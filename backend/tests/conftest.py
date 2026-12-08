"""
Loyallia Shared Test Fixtures (pytest conftest)
Provides reusable fixtures for pytest-based tests.
Django TestCase setUp methods are used for Django-native tests.
"""

import pytest
from django.test import RequestFactory

from apps.cards.models import CardType
from tests.factories import (
    make_card,
    make_customer,
    make_customer_pass,
    make_full_stack,
    make_manager,
    make_owner,
    make_plan,
    make_staff,
    make_subscription,
    make_superadmin,
    make_tenant,
)


@pytest.fixture
def tenant(db):
    """Create a tenant."""
    return make_tenant()


@pytest.fixture
def plan(db):
    """Create a subscription plan."""
    return make_plan()


@pytest.fixture
def subscription(tenant, plan, db):
    """Create an active subscription."""
    return make_subscription(tenant, plan=plan)


@pytest.fixture
def customer(tenant, db):
    """Create a customer."""
    return make_customer(tenant)


@pytest.fixture
def customer_pass(customer, stamp_card, db):
    """Create a customer pass."""
    return make_customer_pass(customer, stamp_card)



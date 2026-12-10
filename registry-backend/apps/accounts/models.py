import uuid

from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models

from apps.core.models import TimeStampedModel

from .managers import UserManager


class User(AbstractBaseUser, PermissionsMixin, TimeStampedModel):
    """
    `is_superuser` (from PermissionsMixin) IS the "Super Admin" role at the
    platform level — it bypasses all department-scoped RBAC checks.
    Department-level roles (Dept Head / Secretary / Staff) live in
    `apps.rbac.UserDepartmentRole`, not here, because one person can hold
    different roles in different departments.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30, blank=True)
    staff_id = models.CharField(
        max_length=30, blank=True, help_text="Official staff/employee number, if your office uses one."
    )
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False, help_text="Grants access to the Django admin site.")

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    objects = UserManager()

    class Meta:
        ordering = ["full_name"]

    def __str__(self):
        return f"{self.full_name} <{self.email}>"

    @property
    def is_super_admin(self):
        return self.is_superuser

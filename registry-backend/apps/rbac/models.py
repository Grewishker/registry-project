from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import TimeStampedModel


class Role(TimeStampedModel):
    """
    The four roles agreed for launch (Super Admin is NOT a Role row — it's
    `User.is_superuser`, a platform-wide bypass, not department-scoped):
      DEPT_HEAD, SECRETARY, STAFF

    Modeled as data, not a hardcoded enum, so a 5th role (e.g. "Records
    Auditor") can be added later from the admin/UI with zero code changes —
    only its RolePermission rows need to be set.
    """

    name = models.CharField(max_length=50, unique=True)
    code = models.SlugField(max_length=50, unique=True, help_text="Stable machine key, e.g. SECRETARY.")
    description = models.CharField(max_length=255, blank=True)
    is_system = models.BooleanField(
        default=False, help_text="Seeded launch role — hidden from the 'delete role' action in the UI."
    )

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Permission(TimeStampedModel):
    """A single, granular capability, e.g. 'correspondence.change_status'."""

    code = models.SlugField(max_length=100, unique=True)
    description = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.code


class RolePermission(models.Model):
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name="role_permissions")
    permission = models.ForeignKey(Permission, on_delete=models.CASCADE, related_name="permission_roles")

    class Meta:
        unique_together = ("role", "permission")

    def __str__(self):
        return f"{self.role.code} -> {self.permission.code}"


class UserDepartmentRole(TimeStampedModel):
    """
    The actual assignment: WHO holds WHAT role in WHICH department.

    This is the crux of the whole RBAC design — a user can appear multiple
    times across different departments with different roles (e.g. Secretary
    in Registry, Staff in Academic Affairs), and adding a brand-new
    department to the platform never requires touching this model, only
    adding new rows.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="department_roles"
    )
    department = models.ForeignKey(
        "departments.Department", on_delete=models.CASCADE, related_name="user_roles"
    )
    role = models.ForeignKey(Role, on_delete=models.PROTECT, related_name="assignments")
    is_primary = models.BooleanField(
        default=False, help_text="This user's main department — shown by default after login."
    )

    class Meta:
        unique_together = ("user", "department", "role")
        ordering = ["-is_primary", "department__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["user"],
                condition=Q(is_primary=True),
                name="one_primary_department_per_user",
            )
        ]

    def __str__(self):
        return f"{self.user} — {self.role.code} @ {self.department.code}"

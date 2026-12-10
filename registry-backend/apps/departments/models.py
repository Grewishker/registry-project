from django.db import models

from apps.core.models import BaseModel, TimeStampedModel


class Department(TimeStampedModel):
    """
    A unit/department/section using the system. Self-referencing so a
    Faculty can contain Departments which contain Units, without limiting
    how deep your org chart actually goes.

    Not a BaseModel (no soft-delete) — deactivating a department is done
    via `is_active`, since its cabinets/files must remain permanently
    addressable for audit/history even if the unit is later closed down.
    """

    name = models.CharField(max_length=150)
    code = models.SlugField(
        max_length=20, unique=True, help_text="Short code used in reference numbers, e.g. REG, FIN, HR."
    )
    parent_department = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="sub_units"
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Cabinet(BaseModel):
    """The digital stand-in for a physical filing cabinet."""

    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name="cabinets")
    name = models.CharField(max_length=150)
    code = models.SlugField(max_length=30)
    room_location = models.CharField(max_length=100, blank=True, help_text="e.g. 'Registry, Ground Floor'")
    shelf_location = models.CharField(max_length=100, blank=True, help_text="e.g. 'Shelf B, Cabinet 3'")
    is_starter = models.BooleanField(
        default=False,
        help_text="Pre-loaded by the system seed. Still fully editable/deletable by a Super Admin — "
        "this flag is informational only, not a lock.",
    )

    class Meta:
        unique_together = ("department", "code")
        ordering = ["name"]

    def __str__(self):
        return f"{self.department.code} / {self.name}"


class Category(BaseModel):
    """A classification drawer inside a Cabinet. Supports nesting, e.g.
    Finance Cabinet -> Payroll Category -> 2026 Sub-category."""

    cabinet = models.ForeignKey(Cabinet, on_delete=models.CASCADE, related_name="categories")
    parent_category = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.CASCADE, related_name="sub_categories"
    )
    name = models.CharField(max_length=150)
    code = models.SlugField(max_length=30)
    is_starter = models.BooleanField(default=False)

    class Meta:
        unique_together = ("cabinet", "parent_category", "code")
        ordering = ["name"]
        verbose_name_plural = "categories"

    def __str__(self):
        return f"{self.cabinet.name} / {self.name}"

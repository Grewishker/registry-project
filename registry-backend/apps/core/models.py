from django.db import models
from django.utils import timezone


class TimeStampedModel(models.Model):
    """created_at / updated_at on every table, no exceptions."""

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class SoftDeleteQuerySet(models.QuerySet):
    def alive(self):
        return self.filter(deleted_at__isnull=True)

    def dead(self):
        return self.filter(deleted_at__isnull=False)

    def delete(self):
        """Bulk soft-delete: `MyModel.objects.filter(...).delete()`."""
        return self.update(deleted_at=timezone.now())

    def hard_delete(self):
        return super().delete()


class SoftDeleteManager(models.Manager):
    """
    `MyModel.objects` only returns non-deleted rows.
    `MyModel.all_objects` returns everything, including soft-deleted rows —
    used by Super Admin "recycle bin" views and audit reports.
    """

    def __init__(self, *args, alive_only=True, **kwargs):
        self.alive_only = alive_only
        super().__init__(*args, **kwargs)

    def get_queryset(self):
        qs = SoftDeleteQuerySet(self.model, using=self._db)
        return qs.alive() if self.alive_only else qs


class SoftDeleteModel(models.Model):
    """
    Registry records are never hard-deleted by normal application flow —
    that's a compliance requirement, not a preference. `delete()` sets
    `deleted_at`. `hard_delete()` is the real thing, reserved for explicit
    Super Admin cleanup actions.
    """

    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = SoftDeleteManager()
    all_objects = SoftDeleteManager(alive_only=False)

    class Meta:
        abstract = True

    def delete(self, using=None, keep_parents=False):
        self.deleted_at = timezone.now()
        self.save(using=using, update_fields=["deleted_at"])

    def hard_delete(self, using=None, keep_parents=False):
        super().delete(using=using, keep_parents=keep_parents)

    @property
    def is_deleted(self):
        return self.deleted_at is not None


class BaseModel(TimeStampedModel, SoftDeleteModel):
    """Use this for any table holding real registry data (files, letters,
    cabinets, categories, templates, ...). Plain lookup/config tables that
    should never accumulate soft-deleted cruft (e.g. Role, Permission) can
    use TimeStampedModel alone."""

    class Meta:
        abstract = True


class SequenceCounter(models.Model):
    """
    Backs auto-generated (but still editable) reference numbers, e.g.
    File Numbers and Correspondence Reference Numbers. One counter row per
    (scope, department, year) — 'FILE'/'REG'/'2026' -> 142, etc.

    Concurrency note: `next_reference_number()` in apps/core/utils.py wraps
    the read-increment-write in `select_for_update()` inside an atomic
    transaction, so two secretaries logging letters at the same instant
    won't collide on the same number.
    """

    scope = models.CharField(max_length=20, help_text="e.g. FILE, CORR")
    department_code = models.CharField(max_length=20)
    year = models.IntegerField()
    last_value = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = ("scope", "department_code", "year")

    def __str__(self):
        return f"{self.scope}/{self.department_code}/{self.year} -> {self.last_value}"

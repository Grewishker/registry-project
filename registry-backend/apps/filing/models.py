from django.conf import settings
from django.db import models

from apps.core.models import BaseModel
from apps.core.utils import next_reference_number
from apps.departments.models import Cabinet, Category, Department


class FileRecord(BaseModel):
    """
    The digital stand-in for a manila folder/dossier. It doesn't hold a
    letter's content itself — see `Correspondence` for that — this is the
    long-lived container (e.g. "Mr. Mensah — Staff Personnel File") that
    accumulates correspondence over months or years.
    """

    STATUS_OPEN = "OPEN"
    STATUS_IN_PROGRESS = "IN_PROGRESS"
    STATUS_PENDING_ACTION = "PENDING_ACTION"
    STATUS_CLOSED = "CLOSED"
    STATUS_ARCHIVED = "ARCHIVED"
    STATUS_CHOICES = [
        (STATUS_OPEN, "Open"),
        (STATUS_IN_PROGRESS, "In Progress"),
        (STATUS_PENDING_ACTION, "Pending Action"),
        (STATUS_CLOSED, "Closed"),
        (STATUS_ARCHIVED, "Archived"),
    ]

    file_number = models.CharField(
        max_length=50, unique=True, blank=True,
        help_text="Auto-generated on save if left blank (e.g. REG/2026/000012) — editable to match an existing paper number.",
    )
    title = models.CharField(max_length=255)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="file_records")
    cabinet = models.ForeignKey(Cabinet, on_delete=models.PROTECT, related_name="file_records")
    category = models.ForeignKey(
        Category, on_delete=models.SET_NULL, related_name="file_records", null=True, blank=True
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_OPEN)
    drawer_location = models.CharField(
        max_length=100, blank=True, help_text="Physical drawer/folder position within the cabinet's shelf."
    )
    is_confidential = models.BooleanField(default=False)
    opened_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="opened_files"
    )
    opened_date = models.DateField(auto_now_add=True)
    closed_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.file_number} — {self.title}"

    def save(self, *args, **kwargs):
        if not self.file_number:
            self.file_number = next_reference_number("FILE", self.department.code)
        super().save(*args, **kwargs)


class FileMovement(BaseModel):
    """
    A physical hand-off — the digital version of the paper 'file movement
    slip' registries use to track who is currently holding a folder.
    """

    file_record = models.ForeignKey(FileRecord, on_delete=models.CASCADE, related_name="movements")
    from_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="files_sent"
    )
    to_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="files_received"
    )
    reason = models.CharField(max_length=255)
    moved_at = models.DateTimeField(auto_now_add=True)
    returned_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-moved_at"]

    def __str__(self):
        return f"{self.file_record.file_number}: {self.from_user} -> {self.to_user}"

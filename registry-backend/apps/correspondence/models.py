import io
import os

from django.conf import settings
from django.core.files.base import ContentFile
from django.db import models
from django.utils import timezone

from apps.core.models import BaseModel, TimeStampedModel
from apps.core.utils import add_working_days, next_reference_number
from apps.filing.models import FileRecord
from apps.letter_templates.models import LetterTemplate


class Tag(models.Model):
    name = models.CharField(max_length=50, unique=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


def attachment_upload_path(instance, filename):
    correspondence = instance.correspondence
    dept_code = correspondence.file_record.department.code
    year = correspondence.created_at.year if correspondence.created_at else timezone.now().year
    return f"correspondence/{dept_code}/{year}/{correspondence.id}/{filename}"


class Correspondence(BaseModel):
    """One letter/memo — incoming or outgoing — living inside a FileRecord."""

    DIRECTION_INCOMING = "INCOMING"
    DIRECTION_OUTGOING = "OUTGOING"
    DIRECTION_CHOICES = [(DIRECTION_INCOMING, "Incoming"), (DIRECTION_OUTGOING, "Outgoing")]

    PRIORITY_LOW = "LOW"
    PRIORITY_NORMAL = "NORMAL"
    PRIORITY_HIGH = "HIGH"
    PRIORITY_URGENT = "URGENT"
    PRIORITY_CHOICES = [
        (PRIORITY_LOW, "Low"),
        (PRIORITY_NORMAL, "Normal"),
        (PRIORITY_HIGH, "High"),
        (PRIORITY_URGENT, "Urgent"),
    ]

    STATUS_PENDING = "PENDING"
    STATUS_IN_PROGRESS = "IN_PROGRESS"
    STATUS_ACTIONED = "ACTIONED"
    STATUS_FILED = "FILED"
    STATUS_ARCHIVED = "ARCHIVED"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_IN_PROGRESS, "In Progress"),
        (STATUS_ACTIONED, "Actioned"),
        (STATUS_FILED, "Filed"),
        (STATUS_ARCHIVED, "Archived"),
    ]
    CLOSED_STATUSES = {STATUS_FILED, STATUS_ARCHIVED}

    file_record = models.ForeignKey(FileRecord, on_delete=models.CASCADE, related_name="correspondences")
    direction = models.CharField(max_length=10, choices=DIRECTION_CHOICES)
    reference_number = models.CharField(
        max_length=50, unique=True, blank=True,
        help_text="Auto-generated on save if left blank (e.g. REG/2026/000142) — editable to match a paper reference.",
    )
    subject = models.CharField(max_length=255)

    # Correspondent details
    sender_name = models.CharField(max_length=150, blank=True)
    sender_organization = models.CharField(max_length=150, blank=True)
    recipient_name = models.CharField(max_length=150, blank=True)
    recipient_organization = models.CharField(max_length=150, blank=True)

    # ── Outgoing letter composition (matches the two real UEW formats:
    #    an addressed letter like "Dear Madam, ... REQUEST FOR WATER..."
    #    and a circular/notice like "Attention: All Departmental
    #    Administrators ... INVITATION TO...") ─────────────────────────
    LETTER_STYLE_ADDRESSED = "ADDRESSED"
    LETTER_STYLE_CIRCULAR = "CIRCULAR"
    LETTER_STYLE_CHOICES = [
        (LETTER_STYLE_ADDRESSED, "Addressed Letter (Dear ..., recipient address)"),
        (LETTER_STYLE_CIRCULAR, "Circular / Notice (Attention: ..., no salutation)"),
    ]
    letter_style = models.CharField(max_length=10, choices=LETTER_STYLE_CHOICES, default=LETTER_STYLE_ADDRESSED)
    recipient_address = models.TextField(
        blank=True,
        help_text='The printed address block, e.g. "The Ag. Registrar\\nUniversity of Education Winneba\\nWinneba." '
        'For a circular, this holds the "Attention:" line instead, e.g. "All Departmental Administrators".',
    )
    through = models.TextField(blank=True, help_text='Optional "Thru:" routing block, e.g. "Deputy Registrar (Academic Affairs)\\nUEW\\nWinneba."')
    salutation = models.CharField(max_length=50, blank=True, default="Dear Sir/Madam,", help_text="Addressed letters only.")
    closing_phrase = models.CharField(max_length=50, blank=True, default="Yours faithfully,")
    cc = models.TextField(blank=True, help_text="One name/line per row, e.g. \"Vice-Chancellor\\nActing Registrar\".")

    # Dates
    date_on_letter = models.DateField(null=True, blank=True, help_text="The date printed on the letter itself.")
    date_received = models.DateField(null=True, blank=True, help_text="Incoming only.")
    date_sent = models.DateField(null=True, blank=True, help_text="Outgoing only.")
    due_date = models.DateField(
        null=True, blank=True,
        help_text="Auto-computed from priority + date received; editable if the letter states its own deadline.",
    )

    received_by = models.CharField(max_length=150, blank=True, help_text="Who physically signed for the letter.")
    signatory = models.CharField(max_length=150, blank=True, help_text="Name that will/did sign an outgoing letter.")
    signatory_title = models.CharField(max_length=150, blank=True, help_text='e.g. "Head, Students Records Office".')

    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default=PRIORITY_NORMAL)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)

    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_correspondence"
    )
    description = models.TextField(blank=True, help_text="Free-text summary/minute — doubles as the outgoing letter's body text.")

    template = models.ForeignKey(
        LetterTemplate, on_delete=models.SET_NULL, null=True, blank=True, related_name="generated_correspondence"
    )
    tags = models.ManyToManyField(Tag, blank=True, related_name="correspondences")

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="logged_correspondence"
    )

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "correspondence"

    def __str__(self):
        return f"{self.reference_number} — {self.subject}"

    @property
    def is_overdue(self) -> bool:
        if not self.due_date or self.status in self.CLOSED_STATUSES:
            return False
        return timezone.localdate() > self.due_date

    def _compute_due_date(self):
        from django.conf import settings as dj_settings

        if self.due_date or self.direction != self.DIRECTION_INCOMING or not self.date_received:
            return
        working_days = dj_settings.SLA_WORKING_DAYS.get(self.priority)
        if working_days is None:
            return
        self.due_date = add_working_days(self.date_received, working_days)

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = next_reference_number("CORR", self.file_record.department.code)
        self._compute_due_date()
        super().save(*args, **kwargs)


class StatusHistory(TimeStampedModel):
    """
    The digital 'minute sheet' — every status transition is recorded here
    with a mandatory comment. Never edited or deleted; it's the audit
    trail of how a letter was actually handled.
    """

    correspondence = models.ForeignKey(Correspondence, on_delete=models.CASCADE, related_name="status_history")
    previous_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20)
    comment = models.TextField()
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "status histories"

    def __str__(self):
        return f"{self.correspondence.reference_number}: {self.previous_status} -> {self.new_status}"


class Attachment(BaseModel):
    """A scanned page/PDF backing a Correspondence. Never overwritten —
    re-scans create a new version, so nothing is ever silently lost."""

    FILE_TYPE_PDF = "PDF"
    FILE_TYPE_IMAGE = "IMAGE"
    FILE_TYPE_CHOICES = [(FILE_TYPE_PDF, "PDF"), (FILE_TYPE_IMAGE, "Image")]

    correspondence = models.ForeignKey(Correspondence, on_delete=models.CASCADE, related_name="attachments")
    file = models.FileField(upload_to=attachment_upload_path)
    thumbnail = models.ImageField(upload_to=attachment_upload_path, null=True, blank=True)
    file_type = models.CharField(max_length=10, choices=FILE_TYPE_CHOICES)
    original_filename = models.CharField(max_length=255, blank=True)
    mime_type = models.CharField(max_length=100, blank=True)
    size_bytes = models.PositiveIntegerField(default=0)
    version_number = models.PositiveIntegerField(default=1)
    is_primary = models.BooleanField(default=False)
    ocr_text = models.TextField(
        null=True, blank=True,
        help_text="Reserved for future full-text search — empty until OCR is switched on (Phase 2+).",
    )
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-version_number"]

    def __str__(self):
        return f"{self.correspondence.reference_number} v{self.version_number} ({self.file_type})"

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)
        if is_new and self.file_type == self.FILE_TYPE_IMAGE and self.file and not self.thumbnail:
            self._generate_thumbnail()

    def _generate_thumbnail(self):
        """Best-effort — a missing/unreadable image should never block the
        upload itself, so failures here are swallowed, not raised."""
        try:
            from PIL import Image

            img = Image.open(self.file.path)
            img.thumbnail((400, 400))
            buffer = io.BytesIO()
            img_format = img.format or "JPEG"
            img.save(buffer, format=img_format)
            filename = f"thumb_{os.path.basename(self.file.name)}"
            self.thumbnail.save(filename, ContentFile(buffer.getvalue()), save=False)
            super().save(update_fields=["thumbnail"])
        except Exception:
            pass

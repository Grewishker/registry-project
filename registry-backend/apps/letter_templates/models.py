import re

from django.conf import settings
from django.db import models

from apps.core.models import BaseModel, TimeStampedModel
from apps.departments.models import Department

PLACEHOLDER_PATTERN = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}")


class LetterTemplate(BaseModel):
    CATEGORY_MEMO = "MEMO"
    CATEGORY_CIRCULAR = "CIRCULAR"
    CATEGORY_QUERY = "QUERY"
    CATEGORY_INTRODUCTION = "INTRODUCTION"
    CATEGORY_APPOINTMENT = "APPOINTMENT"
    CATEGORY_INVITATION = "INVITATION"
    CATEGORY_TRANSFER = "TRANSFER"
    CATEGORY_OTHER = "OTHER"
    CATEGORY_CHOICES = [
        (CATEGORY_MEMO, "Memo"),
        (CATEGORY_CIRCULAR, "Circular"),
        (CATEGORY_QUERY, "Query Letter"),
        (CATEGORY_INTRODUCTION, "Introduction Letter"),
        (CATEGORY_APPOINTMENT, "Appointment Letter"),
        (CATEGORY_INVITATION, "Invitation Letter"),
        (CATEGORY_TRANSFER, "Transfer Letter"),
        (CATEGORY_OTHER, "Other"),
    ]

    name = models.CharField(max_length=150)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default=CATEGORY_OTHER)
    department = models.ForeignKey(
        Department, on_delete=models.CASCADE, related_name="letter_templates", null=True, blank=True,
        help_text="Leave blank for a template available to every department.",
    )
    body_html = models.TextField(
        help_text="Use {{placeholder}} for merge fields, e.g. {{recipient_name}}, {{date}}, {{subject}}."
    )
    is_active = models.BooleanField(default=True)
    is_demo = models.BooleanField(default=False, help_text="Seeded placeholder template — replace with your real one anytime.")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="created_templates"
    )

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def placeholders(self):
        """List the {{tokens}} this template expects, so the frontend can
        render the right form fields for it automatically."""
        return sorted(set(PLACEHOLDER_PATTERN.findall(self.body_html)))

    def render(self, context: dict) -> str:
        def replace(match):
            key = match.group(1)
            return str(context.get(key, match.group(0)))

        return PLACEHOLDER_PATTERN.sub(replace, self.body_html)


def letterhead_upload_path(instance, filename):
    scope = instance.department.code if instance.department_id else "global"
    return f"letterheads/{scope}/{filename}"


class Letterhead(TimeStampedModel):
    """
    The University's letterhead banner (header) and footer strip, uploaded
    ONCE as images and reused on every outgoing letter's preview — rather
    than every secretary re-typing the university's address/logo as text.

    `department=None` is the global/shared letterhead (used when a
    department hasn't uploaded its own). Only one row is expected per
    department in practice; `views.py`'s `mine`/`upload` actions resolve
    "the letterhead that applies to me" rather than exposing raw CRUD by
    ID to the composer UI.
    """

    name = models.CharField(max_length=150, default="Default Letterhead")
    department = models.ForeignKey(
        Department, on_delete=models.CASCADE, null=True, blank=True, related_name="letterheads",
        help_text="Leave blank for a letterhead shared by every department.",
    )
    header_image = models.ImageField(upload_to=letterhead_upload_path, null=True, blank=True)
    footer_image = models.ImageField(upload_to=letterhead_upload_path, null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="uploaded_letterheads")

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.department.code if self.department_id else 'global'})"

from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    """
    One row per tracked create/update/delete anywhere in the platform.
    Deliberately generic (model_name + object_id as strings, not FKs) so
    it works uniformly across every app — including ones that don't exist
    yet (Daily Tasks & Reminders, etc.) — without a schema change.

    `object_id` is a CharField, not an IntegerField, because some models
    use UUID primary keys (User) and others use BigAutoField (everything
    else) — this keeps one audit table usable for both.
    """

    ACTION_CREATE = "CREATE"
    ACTION_UPDATE = "UPDATE"
    ACTION_DELETE = "DELETE"
    ACTION_CHOICES = [
        (ACTION_CREATE, "Create"),
        (ACTION_UPDATE, "Update"),
        (ACTION_DELETE, "Delete"),
    ]

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_actions",
        help_text="Null for system-initiated actions (e.g. a management command seed).",
    )
    action = models.CharField(max_length=10, choices=ACTION_CHOICES)
    model_name = models.CharField(max_length=100)
    object_id = models.CharField(max_length=64)
    object_repr = models.CharField(max_length=255, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["model_name", "object_id"]),
            models.Index(fields=["actor", "created_at"]),
        ]

    def __str__(self):
        return f"{self.action} {self.model_name}#{self.object_id} by {self.actor}"

from django.conf import settings
from django.db import models


class Notification(models.Model):
    """
    Generic, reusable notification — NOT specific to correspondence. Any
    future module (Daily Tasks & Reminders, Leave Management, ...) creates
    rows here too via `apps.notifications.utils.notify()`, so the
    frontend only ever needs ONE notification bell, not one per module.
    """

    TYPE_ASSIGNMENT = "ASSIGNMENT"
    TYPE_OVERDUE = "OVERDUE"
    TYPE_STATUS_CHANGE = "STATUS_CHANGE"
    TYPE_INFO = "INFO"
    TYPE_CHOICES = [
        (TYPE_ASSIGNMENT, "Assignment"),
        (TYPE_OVERDUE, "Overdue"),
        (TYPE_STATUS_CHANGE, "Status Change"),
        (TYPE_INFO, "Info"),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, default=TYPE_INFO)
    title = models.CharField(max_length=200)
    message = models.CharField(max_length=500, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user}: {self.title}"

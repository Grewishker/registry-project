from django.db.models.signals import post_delete, post_save

from .middleware import get_current_request

# ── Which models get audited ─────────────────────────────────────────────
# (app_label, ModelName) — add a tuple here to start auditing a new model.
# Deliberately excludes AuditLog itself (no infinite loop) and read-heavy/
# low-value models (e.g. StatusHistory, which is already its own audit
# trail for correspondence specifically).
TRACKED_MODELS = [
    ("filing", "FileRecord"),
    ("filing", "FileMovement"),
    ("correspondence", "Correspondence"),
    ("correspondence", "Attachment"),
    ("letter_templates", "LetterTemplate"),
    ("departments", "Department"),
    ("departments", "Cabinet"),
    ("departments", "Category"),
    ("rbac", "UserDepartmentRole"),
]


def _actor_and_ip():
    request = get_current_request()
    actor, ip = None, None
    if request is not None:
        user = getattr(request, "user", None)
        if user is not None and getattr(user, "is_authenticated", False):
            actor = user
        ip = request.META.get("REMOTE_ADDR")
    return actor, ip


def _log_save(sender, instance, created, **kwargs):
    from .models import AuditLog

    actor, ip = _actor_and_ip()
    AuditLog.objects.create(
        actor=actor,
        action=AuditLog.ACTION_CREATE if created else AuditLog.ACTION_UPDATE,
        model_name=sender.__name__,
        object_id=str(instance.pk),
        object_repr=str(instance)[:255],
        ip_address=ip,
    )


def _log_delete(sender, instance, **kwargs):
    from .models import AuditLog

    actor, ip = _actor_and_ip()
    AuditLog.objects.create(
        actor=actor,
        action=AuditLog.ACTION_DELETE,
        model_name=sender.__name__,
        object_id=str(instance.pk),
        object_repr=str(instance)[:255],
        ip_address=ip,
    )


def connect_all():
    """Called once from AuditConfig.ready(). Imports models lazily (inside
    the function body) so this never runs before the app registry is fully
    populated."""
    from django.apps import apps as django_apps

    for app_label, model_name in TRACKED_MODELS:
        try:
            model = django_apps.get_model(app_label, model_name)
        except LookupError:
            continue
        post_save.connect(_log_save, sender=model, dispatch_uid=f"audit_save_{app_label}_{model_name}")
        post_delete.connect(_log_delete, sender=model, dispatch_uid=f"audit_delete_{app_label}_{model_name}")

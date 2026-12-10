from rest_framework import permissions, serializers, viewsets

from apps.rbac.permissions import HasPermissionCode

from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, default="System")

    class Meta:
        model = AuditLog
        fields = ["id", "actor", "actor_name", "action", "model_name", "object_id", "object_repr", "ip_address", "created_at"]
        read_only_fields = fields


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Super Admin sees every action platform-wide. A Dept Head sees actions
    performed by members of their own department(s) — a reasonable proxy
    for "audit trail of my department", since AuditLog is intentionally
    generic and doesn't itself carry a department FK.
    """

    serializer_class = AuditLogSerializer
    filterset_fields = ["action", "model_name", "actor"]
    required_permission = "auditlog.view"
    permission_classes = [permissions.IsAuthenticated, HasPermissionCode]

    def get_queryset(self):
        user = self.request.user
        qs = AuditLog.objects.select_related("actor")
        if user.is_superuser:
            return qs
        from apps.rbac.models import UserDepartmentRole

        dept_ids = set(
            UserDepartmentRole.objects.filter(user=user, role__code="DEPT_HEAD").values_list(
                "department_id", flat=True
            )
        )
        colleague_ids = set(
            UserDepartmentRole.objects.filter(department_id__in=dept_ids).values_list("user_id", flat=True)
        )
        return qs.filter(actor_id__in=colleague_ids)

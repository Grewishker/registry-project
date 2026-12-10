from rest_framework import permissions, viewsets
from rest_framework.exceptions import PermissionDenied

from apps.departments.models import Department
from apps.rbac.permissions import HasPermissionCode, get_role_codes, has_permission_code

from .models import FileMovement, FileRecord
from .serializers import FileMovementSerializer, FileRecordSerializer


class FileRecordViewSet(viewsets.ModelViewSet):
    """
    Visibility rules (see design doc §4):
      - Super Admin: everything.
      - Dept Head / Secretary (file.view_all_department): all files in
        their own department(s), confidential ones only if they also hold
        file.view_confidential.
      - Staff (file.view_assigned_only): only files that have at least one
        Correspondence assigned to them.
    """

    serializer_class = FileRecordSerializer
    filterset_fields = ["department", "cabinet", "category", "status", "is_confidential"]
    search_fields = ["file_number", "title", "drawer_location"]
    ordering_fields = ["created_at", "opened_date", "title"]
    required_permission = "file.create"

    def get_department_scope(self, request):
        dept_id = request.data.get("department")
        if dept_id:
            return Department.objects.filter(pk=dept_id).first()
        return None

    def get_permissions(self):
        if self.action in ("create", "destroy"):
            return [permissions.IsAuthenticated(), HasPermissionCode()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = FileRecord.objects.select_related("department", "cabinet", "category", "opened_by")

        if user.is_superuser:
            base = qs
        elif has_permission_code(user, "file.view_all_department"):
            dept_ids = set(
                user.department_roles.values_list("department_id", flat=True)
            )
            base = qs.filter(department_id__in=dept_ids)
        else:
            # file.view_assigned_only (Staff): only files with a
            # correspondence assigned to this user.
            base = qs.filter(correspondences__assigned_to=user).distinct()

        if not (user.is_superuser or has_permission_code(user, "file.view_confidential")):
            base = base.filter(is_confidential=False)

        return base

    def perform_update(self, serializer):
        instance = serializer.instance
        user = self.request.user
        if not user.is_superuser:
            if "DEPT_HEAD" not in get_role_codes(user, department=instance.department) and not has_permission_code(
                user, "file.view_all_department", department=instance.department
            ):
                raise PermissionDenied("You don't have permission to edit this file record.")
        serializer.save()


class FileMovementViewSet(viewsets.ModelViewSet):
    """Every hand-off of physical custody is logged, never edited after the
    fact — only created (and 'returned_at' patched when the file comes
    back)."""

    serializer_class = FileMovementSerializer
    filterset_fields = ["file_record", "to_user", "from_user"]
    required_permission = "filemovement.create"

    def get_department_scope(self, request):
        file_record_id = request.data.get("file_record")
        if file_record_id:
            fr = FileRecord.objects.filter(pk=file_record_id).select_related("department").first()
            return fr.department if fr else None
        return None

    def get_permissions(self):
        if self.action == "create":
            return [permissions.IsAuthenticated(), HasPermissionCode()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = FileMovement.objects.select_related("file_record", "from_user", "to_user")
        if user.is_superuser:
            return qs
        dept_ids = set(user.department_roles.values_list("department_id", flat=True))
        return qs.filter(file_record__department_id__in=dept_ids)

from rest_framework import permissions, viewsets

from apps.core.permissions import IsSuperAdmin
from apps.rbac.permissions import HasRoleInDepartment

from .models import Cabinet, Category, Department
from .serializers import (
    CabinetSerializer,
    CategorySerializer,
    DepartmentDetailSerializer,
    DepartmentSerializer,
)


class DepartmentViewSet(viewsets.ModelViewSet):
    """
    Every authenticated user can list departments (needed for dropdowns
    everywhere). Only Super Admin can create/delete a department outright;
    a Dept Head may update their own department's details (e.g. renaming).
    """

    queryset = Department.objects.all()
    search_fields = ["name", "code"]
    ordering_fields = ["name", "created_at"]
    required_roles = ["DEPT_HEAD"]

    def get_serializer_class(self):
        if self.action == "retrieve":
            return DepartmentDetailSerializer
        return DepartmentSerializer

    def get_department_scope(self, request):
        # For update/partial_update the object itself IS the department;
        # DRF checks object permissions separately, so this only matters
        # for actions without a PK in the URL yet (not used here since
        # create/destroy are locked to Super Admin regardless).
        return None

    def get_permissions(self):
        if self.action in ("create", "destroy"):
            return [IsSuperAdmin()]
        if self.action in ("update", "partial_update"):
            return [permissions.IsAuthenticated(), HasRoleInDepartment()]
        return [permissions.IsAuthenticated()]

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if self.action in ("update", "partial_update") and not request.user.is_superuser:
            from apps.rbac.permissions import get_role_codes

            if "DEPT_HEAD" not in get_role_codes(request.user, department=obj):
                self.permission_denied(request, message="Only this department's Head can edit it.")


class CabinetViewSet(viewsets.ModelViewSet):
    """Cabinets belong to one department. Dept Head manages their own;
    Super Admin manages any."""

    serializer_class = CabinetSerializer
    filterset_fields = ["department"]
    search_fields = ["name", "code"]
    required_roles = ["DEPT_HEAD"]

    def get_queryset(self):
        user = self.request.user
        qs = Cabinet.objects.select_related("department").prefetch_related("categories")
        if user.is_superuser:
            return qs
        return qs.filter(department__user_roles__user=user).distinct()

    def get_department_scope(self, request):
        dept_id = request.data.get("department")
        if dept_id:
            return Department.objects.filter(pk=dept_id).first()
        return None

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [permissions.IsAuthenticated(), HasRoleInDepartment()]
        return [permissions.IsAuthenticated()]


class CategoryViewSet(viewsets.ModelViewSet):
    """Categories (and sub-categories) live inside a Cabinet."""

    serializer_class = CategorySerializer
    filterset_fields = ["cabinet", "parent_category"]
    search_fields = ["name", "code"]
    required_roles = ["DEPT_HEAD"]

    def get_queryset(self):
        user = self.request.user
        qs = Category.objects.select_related("cabinet__department")
        if user.is_superuser:
            return qs
        return qs.filter(cabinet__department__user_roles__user=user).distinct()

    def get_department_scope(self, request):
        cabinet_id = request.data.get("cabinet")
        if cabinet_id:
            cabinet = Cabinet.objects.filter(pk=cabinet_id).select_related("department").first()
            return cabinet.department if cabinet else None
        return None

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [permissions.IsAuthenticated(), HasRoleInDepartment()]
        return [permissions.IsAuthenticated()]

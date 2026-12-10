from rest_framework import permissions, viewsets

from apps.core.permissions import IsSuperAdmin

from .models import Permission, Role, UserDepartmentRole
from .permissions import HasRoleInDepartment
from .serializers import PermissionSerializer, RoleSerializer, UserDepartmentRoleSerializer


class RoleViewSet(viewsets.ModelViewSet):
    """Role catalog. Anyone authenticated can view (needed to populate
    dropdowns); only Super Admin can create/edit/delete a role definition."""

    queryset = Role.objects.all()
    serializer_class = RoleSerializer

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsSuperAdmin()]
        return [permissions.IsAuthenticated()]


class PermissionViewSet(viewsets.ReadOnlyModelViewSet):
    """Permission catalog is fixed by the codebase (seeded), read-only via API."""

    queryset = Permission.objects.all()
    serializer_class = PermissionSerializer


class UserDepartmentRoleViewSet(viewsets.ModelViewSet):
    """
    Assign/revoke a role for a user within a department.

    - Super Admin: full access, any department.
    - Dept Head: can manage assignments only within their OWN department(s).
    - Everyone else: read-only (e.g. to see "who's who" in their department).
    """

    serializer_class = UserDepartmentRoleSerializer
    required_roles = ["DEPT_HEAD"]
    filterset_fields = ["department", "role", "user"]

    def get_department_scope(self, request):
        # For writes, the department is in the payload; for the permission
        # check on list/create this returns None (checked per-object instead
        # for update/destroy) which HasRoleInDepartment treats as "any
        # department this user is a Dept Head of" via get_role_codes().
        dept_id = request.data.get("department")
        if dept_id:
            from apps.departments.models import Department

            return Department.objects.filter(pk=dept_id).first()
        return None

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [permissions.IsAuthenticated(), HasRoleInDepartment()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = UserDepartmentRole.objects.select_related("user", "department", "role")
        if user.is_superuser:
            return qs
        # Dept Heads and everyone else only see assignments for departments
        # they themselves belong to.
        return qs.filter(department__user_roles__user=user).distinct()

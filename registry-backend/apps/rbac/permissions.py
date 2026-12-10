from rest_framework.permissions import BasePermission

from .models import UserDepartmentRole


def get_role_codes(user, department=None):
    """All role codes a user holds, optionally scoped to one department."""
    qs = UserDepartmentRole.objects.filter(user=user)
    if department is not None:
        qs = qs.filter(department=department)
    return set(qs.values_list("role__code", flat=True))


def has_permission_code(user, code, department=None):
    """Does this user hold ANY role (in the given department, if passed)
    that carries the given permission code? Super Admin always passes."""
    if user.is_superuser:
        return True
    qs = UserDepartmentRole.objects.filter(
        user=user, role__role_permissions__permission__code=code
    )
    if department is not None:
        qs = qs.filter(department=department)
    return qs.exists()


class HasRoleInDepartment(BasePermission):
    """
    Generic, reusable DRF permission.

    Usage on a view:
        class MyView(APIView):
            required_roles = ["DEPT_HEAD", "SECRETARY"]

            def get_department_scope(self, request):
                # return the Department instance this request concerns,
                # or None to check "any department" the user belongs to.
                ...

    Super Admin (is_superuser) always passes, regardless of required_roles.
    """

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.user.is_superuser:
            return True

        required_roles = getattr(view, "required_roles", None)
        if not required_roles:
            return True

        department = None
        get_scope = getattr(view, "get_department_scope", None)
        if callable(get_scope):
            department = get_scope(request)

        roles = get_role_codes(request.user, department=department)
        return bool(roles.intersection(set(required_roles)))


class HasPermissionCode(BasePermission):
    """
    Checks a single permission CODE from the capability matrix directly
    (e.g. 'correspondence.create_incoming'), rather than a role name — this
    is what the matrix in the design doc actually maps to, and is what
    filing/correspondence/templates views use.

    Usage on a view:
        class MyView(APIView):
            required_permission = "correspondence.create_incoming"

            def get_department_scope(self, request):
                ...
    """

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.user.is_superuser:
            return True

        code = getattr(view, "required_permission", None)
        if not code:
            return True

        department = None
        get_scope = getattr(view, "get_department_scope", None)
        if callable(get_scope):
            department = get_scope(request)

        return has_permission_code(request.user, code, department=department)

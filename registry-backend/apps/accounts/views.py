from rest_framework import generics, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.core.permissions import IsSuperAdmin

from .models import User
from .serializers import (
    ChangePasswordSerializer,
    RegistryTokenObtainPairSerializer,
    UserCreateSerializer,
    UserSerializer,
)


class LoginView(TokenObtainPairView):
    """POST { email, password } -> { access, refresh, user }"""

    serializer_class = RegistryTokenObtainPairSerializer


class MeView(generics.RetrieveUpdateAPIView):
    """GET/PATCH the logged-in user's own profile (not their roles — those
    are managed via the RBAC endpoints by a Dept Head/Super Admin)."""

    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response({"detail": "Password updated."}, status=status.HTTP_200_OK)


class UserViewSet(viewsets.ModelViewSet):
    """
    Full user directory management.

    Only Super Admin can create/deactivate accounts platform-wide in this
    phase. (Phase 1b tightens this further so a Dept Head can manage staff
    within their own department only, via the UserDepartmentRole scope.)
    """

    queryset = User.objects.all().prefetch_related("department_roles__department", "department_roles__role")
    search_fields = ["full_name", "email", "staff_id"]
    ordering_fields = ["full_name", "created_at"]

    def get_serializer_class(self):
        if self.action == "create":
            return UserCreateSerializer
        return UserSerializer

    def get_permissions(self):
        if self.action in ("create", "destroy", "partial_update", "update"):
            return [IsSuperAdmin()]
        return [permissions.IsAuthenticated()]

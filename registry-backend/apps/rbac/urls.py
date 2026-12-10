from rest_framework.routers import DefaultRouter

from .views import PermissionViewSet, RoleViewSet, UserDepartmentRoleViewSet

router = DefaultRouter()
router.register("roles", RoleViewSet, basename="role")
router.register("permissions", PermissionViewSet, basename="permission")
router.register("assignments", UserDepartmentRoleViewSet, basename="user-department-role")

urlpatterns = router.urls

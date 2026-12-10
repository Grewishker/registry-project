from rest_framework.routers import DefaultRouter

from .views import CabinetViewSet, CategoryViewSet, DepartmentViewSet

router = DefaultRouter()
router.register("departments", DepartmentViewSet, basename="department")
router.register("cabinets", CabinetViewSet, basename="cabinet")
router.register("categories", CategoryViewSet, basename="category")

urlpatterns = router.urls

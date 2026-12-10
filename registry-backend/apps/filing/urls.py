from rest_framework.routers import DefaultRouter

from .views import FileMovementViewSet, FileRecordViewSet

router = DefaultRouter()
router.register("file-records", FileRecordViewSet, basename="file-record")
router.register("file-movements", FileMovementViewSet, basename="file-movement")

urlpatterns = router.urls

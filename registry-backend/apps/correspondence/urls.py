from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import AttachmentViewSet, CorrespondenceViewSet, TagViewSet
from .dashboard import DashboardSummaryView

router = DefaultRouter()
router.register("correspondence", CorrespondenceViewSet, basename="correspondence")
router.register("attachments", AttachmentViewSet, basename="attachment")
router.register("tags", TagViewSet, basename="tag")

urlpatterns = [
    path("dashboard/summary/", DashboardSummaryView.as_view(), name="dashboard-summary"),
] + router.urls

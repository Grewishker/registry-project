from rest_framework.routers import DefaultRouter

from .views import LetterheadViewSet, LetterTemplateViewSet

router = DefaultRouter()
router.register("letter-templates", LetterTemplateViewSet, basename="letter-template")
router.register("letterheads", LetterheadViewSet, basename="letterhead")

urlpatterns = router.urls

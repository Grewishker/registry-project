from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/rbac/", include("apps.rbac.urls")),
    path("api/departments/", include("apps.departments.urls")),
    path("api/filing/", include("apps.filing.urls")),
    path("api/correspondence/", include("apps.correspondence.urls")),
    path("api/templates/", include("apps.letter_templates.urls")),
    path("api/audit/", include("apps.audit.urls")),
    path("api/notifications/", include("apps.notifications.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

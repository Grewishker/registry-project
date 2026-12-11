import mimetypes

from django.http import FileResponse, Http404
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.departments.models import Department
from apps.rbac.permissions import HasPermissionCode

from .models import Letterhead, LetterTemplate
from .serializers import LetterheadSerializer, LetterTemplateSerializer, RenderTemplateSerializer


class LetterTemplateViewSet(viewsets.ModelViewSet):
    """
    Everyone authenticated can list/view/render templates (template.use is
    implicitly granted to all roles for reading). Only template.manage
    holders (Dept Head, Super Admin) can create/edit/delete one.
    """

    serializer_class = LetterTemplateSerializer
    filterset_fields = ["category", "department", "is_active"]
    search_fields = ["name"]
    required_permission = "template.manage"

    def get_department_scope(self, request):
        dept_id = request.data.get("department")
        if dept_id:
            return Department.objects.filter(pk=dept_id).first()
        return None

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [permissions.IsAuthenticated(), HasPermissionCode()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        # Global templates (department=None) are visible to everyone;
        # department-specific ones only to that department's members.
        user = self.request.user
        qs = LetterTemplate.objects.filter(is_active=True).select_related("department", "created_by")
        if user.is_superuser:
            return LetterTemplate.objects.all().select_related("department", "created_by")
        dept_ids = set(user.department_roles.values_list("department_id", flat=True))
        from django.db.models import Q

        return qs.filter(Q(department__isnull=True) | Q(department_id__in=dept_ids))

    @action(detail=True, methods=["post"])
    def render(self, request, pk=None):
        """POST {"context": {"recipient_name": "...", ...}} -> {"rendered_body": "..."}"""
        template = self.get_object()
        serializer = RenderTemplateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rendered = template.render(serializer.validated_data["context"])
        return Response({"rendered_body": rendered, "placeholders": template.placeholders})


class LetterheadViewSet(viewsets.ModelViewSet):
    """
    The header/footer banner images stamped on every outgoing letter's
    preview. Deliberately NOT exposed as raw "pick an ID" CRUD to the
    composer UI — the frontend calls `mine` to resolve what applies to
    the current user, and `upload` to create/replace it, so nobody has to
    think about Letterhead row IDs at all.
    """

    serializer_class = LetterheadSerializer
    queryset = Letterhead.objects.select_related("department")
    required_permission = "template.manage"

    def get_department_scope(self, request):
        dept_id = request.data.get("department")
        if dept_id:
            return Department.objects.filter(pk=dept_id).first()
        return None

    def get_permissions(self):
        if self.action == "image":
            return [permissions.IsAuthenticated()]
        if self.action in ("create", "update", "partial_update", "destroy", "upload"):
            return [permissions.IsAuthenticated(), HasPermissionCode()]
        return [permissions.IsAuthenticated()]

    def _resolve_for_user(self, user, department_id=None):
        if department_id:
            dept_letterhead = Letterhead.objects.filter(department_id=department_id).select_related("department").first()
            if dept_letterhead:
                return dept_letterhead
        elif not user.is_superuser:
            dept_ids = list(user.department_roles.values_list("department_id", flat=True))
            dept_letterhead = Letterhead.objects.filter(department_id__in=dept_ids).select_related("department").first()
            if dept_letterhead:
                return dept_letterhead
        return Letterhead.objects.filter(department__isnull=True).first()

    @action(detail=False, methods=["get"])
    def mine(self, request):
        """GET /letterheads/mine/?department=<id> -> the letterhead that
        applies (department-specific if one exists, else the shared
        global one, else null if nothing's been uploaded yet)."""
        department_id = request.query_params.get("department")
        letterhead = self._resolve_for_user(request.user, department_id)
        if not letterhead:
            return Response(None)
        return Response(LetterheadSerializer(letterhead, context={"request": request}).data)

    @action(detail=True, methods=["get"])
    def image(self, request, pk=None):
        letterhead = self.get_object()
        variant = request.query_params.get("variant", "header")
        if variant not in ("header", "footer"):
            return Response({"detail": "Unknown image variant."}, status=400)
        stored_file = getattr(letterhead, f"{variant}_image")
        if not stored_file:
            raise Http404("Letterhead image not found.")

        filename = stored_file.name.rsplit("/", 1)[-1]
        response = FileResponse(
            stored_file.open("rb"),
            content_type=mimetypes.guess_type(filename)[0] or "application/octet-stream",
        )
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response

    @action(detail=False, methods=["post"], permission_classes=[permissions.IsAuthenticated, HasPermissionCode])
    def upload(self, request):
        """
        multipart/form-data: department=<id optional>, name=<optional>,
        header_image=<file optional>, footer_image=<file optional>.

        Creates or replaces the ONE letterhead for that scope (department,
        or global if department is omitted) — a Dept Head re-uploading
        just swaps the images in place rather than creating duplicates.
        """
        department_id = request.data.get("department") or None
        defaults = {"created_by": request.user, "name": request.data.get("name", "Default Letterhead")}
        if "header_image" in request.FILES:
            defaults["header_image"] = request.FILES["header_image"]
        if "footer_image" in request.FILES:
            defaults["footer_image"] = request.FILES["footer_image"]

        letterhead, _ = Letterhead.objects.update_or_create(department_id=department_id, defaults=defaults)
        return Response(LetterheadSerializer(letterhead, context={"request": request}).data, status=201)

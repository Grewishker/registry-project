from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.departments.models import Department
from apps.filing.models import FileRecord
from apps.rbac.permissions import HasPermissionCode, has_permission_code

from .models import Attachment, Correspondence, StatusHistory, Tag
from .serializers import (
    AttachmentSerializer,
    ChangeStatusSerializer,
    CorrespondenceSerializer,
    TagSerializer,
)


class CorrespondenceViewSet(viewsets.ModelViewSet):
    """
    The incoming/outgoing letter itself. Creation is gated by direction:
    incoming needs correspondence.create_incoming, outgoing needs
    correspondence.create_outgoing — both held by Secretary/Dept Head.
    Status can only change via `change_status` (never a plain PATCH).
    """

    serializer_class = CorrespondenceSerializer
    filterset_fields = ["file_record", "direction", "status", "priority", "assigned_to"]
    search_fields = ["reference_number", "subject", "sender_name", "recipient_name"]
    ordering_fields = ["created_at", "due_date", "priority"]

    def get_department_scope(self, request):
        file_record_id = request.data.get("file_record")
        if file_record_id:
            fr = FileRecord.objects.filter(pk=file_record_id).select_related("department").first()
            return fr.department if fr else None
        return None

    def get_permissions(self):
        if self.action == "create":
            direction = self.request.data.get("direction")
            self.required_permission = (
                "correspondence.create_outgoing" if direction == Correspondence.DIRECTION_OUTGOING
                else "correspondence.create_incoming"
            )
            return [permissions.IsAuthenticated(), HasPermissionCode()]
        if self.action in ("change_status", "update", "partial_update", "destroy"):
            # Default (see the `required_permission` property below) is
            # correspondence.change_status — editing/removing a logged
            # letter is treated the same as "working on it".
            return [permissions.IsAuthenticated(), HasPermissionCode()]
        return [permissions.IsAuthenticated()]

    @property
    def required_permission(self):
        return getattr(self, "_required_permission", "correspondence.change_status")

    @required_permission.setter
    def required_permission(self, value):
        self._required_permission = value

    def get_queryset(self):
        user = self.request.user
        qs = Correspondence.objects.select_related(
            "file_record__department", "assigned_to", "created_by", "template"
        ).prefetch_related("attachments", "status_history", "tags")

        if user.is_superuser:
            base = qs
        elif has_permission_code(user, "file.view_all_department"):
            dept_ids = set(user.department_roles.values_list("department_id", flat=True))
            base = qs.filter(file_record__department_id__in=dept_ids)
        else:
            base = qs.filter(assigned_to=user)

        if not (user.is_superuser or has_permission_code(user, "file.view_confidential")):
            base = base.exclude(file_record__is_confidential=True)

        overdue_only = self.request.query_params.get("overdue")
        if overdue_only == "true":
            base = base.filter(due_date__lt=timezone.localdate()).exclude(
                status__in=Correspondence.CLOSED_STATUSES
            )

        return base

    @action(detail=True, methods=["post"])
    def change_status(self, request, pk=None):
        """
        POST { "new_status": "...", "comment": "...", "assigned_to": "<uuid>" (optional) }

        This is the ONLY way status changes — enforces a mandatory comment
        and always writes a StatusHistory row (the digital minute sheet).
        """
        correspondence = self.get_object()
        serializer = ChangeStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        previous_status = correspondence.status
        correspondence.status = data["new_status"]

        reassigned = False
        if "assigned_to" in data and data["assigned_to"]:
            from apps.accounts.models import User

            new_assignee = get_object_or_404(User, pk=data["assigned_to"])
            reassigned = new_assignee != correspondence.assigned_to
            correspondence.assigned_to = new_assignee

        correspondence.save()

        StatusHistory.objects.create(
            correspondence=correspondence,
            previous_status=previous_status,
            new_status=correspondence.status,
            comment=data["comment"],
            changed_by=request.user,
        )

        if reassigned and correspondence.assigned_to:
            from apps.notifications.utils import notify

            notify(
                user=correspondence.assigned_to,
                title="A letter has been assigned to you",
                message=f"{correspondence.reference_number} — {correspondence.subject}",
                notif_type="ASSIGNMENT",
            )

        return Response(CorrespondenceSerializer(correspondence, context={"request": request}).data)

    @action(detail=False, methods=["get"])
    def known_correspondents(self, request):
        """
        GET /api/correspondence/correspondence/known_correspondents/?direction=INCOMING

        Returns the distinct sender (or recipient) names/organizations
        already used in past letters this user can see — powers a
        type-ahead in the wizard/composer so the secretary isn't retyping
        the same names every time, without needing a whole new
        "correspondents directory" model. direction defaults to INCOMING.
        """
        direction = request.query_params.get("direction", Correspondence.DIRECTION_INCOMING)
        qs = self.filter_queryset(self.get_queryset()).filter(direction=direction)

        if direction == Correspondence.DIRECTION_OUTGOING:
            names = qs.exclude(recipient_name="").values_list("recipient_name", flat=True).distinct()
            orgs = qs.exclude(recipient_organization="").values_list("recipient_organization", flat=True).distinct()
        else:
            names = qs.exclude(sender_name="").values_list("sender_name", flat=True).distinct()
            orgs = qs.exclude(sender_organization="").values_list("sender_organization", flat=True).distinct()

        return Response({
            "names": sorted(set(names))[:100],
            "organizations": sorted(set(orgs))[:100],
        })


class AttachmentViewSet(viewsets.ModelViewSet):
    """Scans/photos backing a Correspondence. Deleting an attachment is
    intentionally restricted (soft-delete only) — see BaseModel."""

    serializer_class = AttachmentSerializer
    filterset_fields = ["correspondence"]
    required_permission = "correspondence.create_incoming"

    def get_department_scope(self, request):
        correspondence_id = request.data.get("correspondence")
        if correspondence_id:
            corr = Correspondence.objects.filter(pk=correspondence_id).select_related(
                "file_record__department"
            ).first()
            return corr.file_record.department if corr else None
        return None

    def get_permissions(self):
        if self.action in ("create", "combine_images", "destroy"):
            return [permissions.IsAuthenticated(), HasPermissionCode()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = Attachment.objects.select_related("correspondence", "uploaded_by")
        if user.is_superuser:
            return qs
        dept_ids = set(user.department_roles.values_list("department_id", flat=True))
        return qs.filter(correspondence__file_record__department_id__in=dept_ids)

    @action(detail=False, methods=["post"])
    def combine_images(self, request):
        """
        multipart/form-data:
          correspondence=<id>
          images=<file1>, images=<file2>, ...  (repeat the 'images' key)

        Combines multiple photographed pages into ONE clean PDF attachment
        — the wizard's "scan" step when the secretary photographs a
        multi-page letter instead of using a flatbed scanner.
        """
        correspondence_id = request.data.get("correspondence")
        images = request.FILES.getlist("images")
        if not correspondence_id or not images:
            return Response({"detail": "correspondence and at least one image are required."}, status=400)

        correspondence = get_object_or_404(Correspondence, pk=correspondence_id)

        import img2pdf

        try:
            image_bytes_list = [img.read() for img in images]
            pdf_bytes = img2pdf.convert(image_bytes_list)
        except Exception as exc:
            return Response({"detail": f"Could not combine images into a PDF: {exc}"}, status=400)

        existing = Attachment.objects.filter(correspondence=correspondence)
        last = existing.order_by("-version_number").first()
        version_number = (last.version_number + 1) if last else 1

        from django.core.files.base import ContentFile

        attachment = Attachment(
            correspondence=correspondence,
            file_type=Attachment.FILE_TYPE_PDF,
            original_filename="combined_scan.pdf",
            size_bytes=len(pdf_bytes),
            mime_type="application/pdf",
            version_number=version_number,
            is_primary=not existing.exists(),
            uploaded_by=request.user,
        )
        attachment.file.save(
            f"combined_scan_v{version_number}.pdf", ContentFile(pdf_bytes), save=False
        )
        attachment.save()

        return Response(AttachmentSerializer(attachment, context={"request": request}).data, status=201)


class TagViewSet(viewsets.ModelViewSet):
    """Free-form labels (e.g. 'Urgent', 'Legal') for cross-cutting search."""

    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    search_fields = ["name"]

from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.filing.models import FileRecord
from apps.rbac.permissions import has_permission_code

from .models import Correspondence


class DashboardSummaryView(APIView):
    """
    GET /api/correspondence/dashboard/summary/

    Powers the StatCard row + the 'Attention Needed' section: pending,
    overdue, due-today, and files-by-status — scoped to whatever
    department(s) the requesting user actually belongs to (or everything,
    for Super Admin).
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        today = timezone.localdate()

        corr_qs = Correspondence.objects.all()
        file_qs = FileRecord.objects.all()

        if not user.is_superuser:
            if has_permission_code(user, "file.view_all_department"):
                dept_ids = set(user.department_roles.values_list("department_id", flat=True))
                corr_qs = corr_qs.filter(file_record__department_id__in=dept_ids)
                file_qs = file_qs.filter(department_id__in=dept_ids)
            else:
                corr_qs = corr_qs.filter(assigned_to=user)
                file_qs = file_qs.filter(correspondences__assigned_to=user).distinct()

            if not has_permission_code(user, "file.view_confidential"):
                corr_qs = corr_qs.exclude(file_record__is_confidential=True)
                file_qs = file_qs.filter(is_confidential=False)

        overdue_qs = corr_qs.filter(due_date__lt=today).exclude(status__in=Correspondence.CLOSED_STATUSES)
        due_today_qs = corr_qs.filter(due_date=today).exclude(status__in=Correspondence.CLOSED_STATUSES)

        status_breakdown = {
            code: corr_qs.filter(status=code).count() for code, _ in Correspondence.STATUS_CHOICES
        }
        file_status_breakdown = {
            code: file_qs.filter(status=code).count() for code, _ in FileRecord.STATUS_CHOICES
        }

        recently_assigned = corr_qs.filter(assigned_to=user).order_by("-updated_at")[:10]

        return Response({
            "total_files": file_qs.count(),
            "total_correspondence": corr_qs.count(),
            "pending_count": corr_qs.filter(status=Correspondence.STATUS_PENDING).count(),
            "overdue_count": overdue_qs.count(),
            "due_today_count": due_today_qs.count(),
            "correspondence_by_status": status_breakdown,
            "files_by_status": file_status_breakdown,
            "recently_assigned_to_me": [
                {
                    "id": c.id,
                    "reference_number": c.reference_number,
                    "subject": c.subject,
                    "status": c.status,
                    "due_date": c.due_date,
                }
                for c in recently_assigned
            ],
        })

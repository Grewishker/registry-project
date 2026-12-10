from django.contrib import admin

from .models import FileMovement, FileRecord


@admin.register(FileRecord)
class FileRecordAdmin(admin.ModelAdmin):
    list_display = ["file_number", "title", "department", "cabinet", "status", "is_confidential", "opened_date"]
    list_filter = ["department", "status", "is_confidential"]
    search_fields = ["file_number", "title"]
    autocomplete_fields = ["department", "cabinet", "category", "opened_by"]


@admin.register(FileMovement)
class FileMovementAdmin(admin.ModelAdmin):
    list_display = ["file_record", "from_user", "to_user", "moved_at", "returned_at"]
    list_filter = ["moved_at"]
    search_fields = ["file_record__file_number", "reason"]
    autocomplete_fields = ["file_record", "from_user", "to_user"]

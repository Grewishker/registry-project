from django.contrib import admin
from django.conf import settings

from .models import Attachment, Correspondence, StatusHistory, Tag


class AttachmentInline(admin.TabularInline):
    model = Attachment
    extra = 0
    readonly_fields = ["version_number", "uploaded_by", "uploaded_at", "size_bytes"]
    if settings.VERCEL_BLOB_STORAGE:
        exclude = ["file", "thumbnail"]


class StatusHistoryInline(admin.TabularInline):
    model = StatusHistory
    extra = 0
    readonly_fields = ["previous_status", "new_status", "comment", "changed_by", "created_at"]
    can_delete = False


@admin.register(Correspondence)
class CorrespondenceAdmin(admin.ModelAdmin):
    list_display = ["reference_number", "subject", "direction", "priority", "status", "due_date", "assigned_to"]
    list_filter = ["direction", "priority", "status"]
    search_fields = ["reference_number", "subject", "sender_name", "recipient_name"]
    autocomplete_fields = ["file_record", "assigned_to", "template", "created_by"]
    inlines = [AttachmentInline, StatusHistoryInline]


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    search_fields = ["name"]

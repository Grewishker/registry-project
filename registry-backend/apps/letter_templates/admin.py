from django.contrib import admin

from .models import Letterhead, LetterTemplate


@admin.register(LetterTemplate)
class LetterTemplateAdmin(admin.ModelAdmin):
    list_display = ["name", "category", "department", "is_active", "is_demo"]
    list_filter = ["category", "department", "is_active", "is_demo"]
    search_fields = ["name"]


@admin.register(Letterhead)
class LetterheadAdmin(admin.ModelAdmin):
    list_display = ["name", "department", "created_at"]
    list_filter = ["department"]

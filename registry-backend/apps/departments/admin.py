from django.contrib import admin

from .models import Cabinet, Category, Department


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ["name", "code", "parent_department", "is_active"]
    search_fields = ["name", "code"]
    list_filter = ["is_active"]


class CategoryInline(admin.TabularInline):
    model = Category
    extra = 0
    fk_name = "cabinet"


@admin.register(Cabinet)
class CabinetAdmin(admin.ModelAdmin):
    list_display = ["name", "department", "code", "room_location", "is_starter"]
    list_filter = ["department", "is_starter"]
    search_fields = ["name", "code"]
    inlines = [CategoryInline]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "cabinet", "parent_category", "is_starter"]
    list_filter = ["cabinet__department", "is_starter"]
    search_fields = ["name", "code"]

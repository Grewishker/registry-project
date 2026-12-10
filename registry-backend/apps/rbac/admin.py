from django.contrib import admin

from .models import Permission, Role, RolePermission, UserDepartmentRole


class RolePermissionInline(admin.TabularInline):
    model = RolePermission
    extra = 1


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ["name", "code", "is_system"]
    search_fields = ["name", "code"]
    inlines = [RolePermissionInline]


@admin.register(Permission)
class PermissionAdmin(admin.ModelAdmin):
    list_display = ["code", "description"]
    search_fields = ["code", "description"]


@admin.register(UserDepartmentRole)
class UserDepartmentRoleAdmin(admin.ModelAdmin):
    list_display = ["user", "department", "role", "is_primary"]
    list_filter = ["department", "role"]
    search_fields = ["user__full_name", "user__email", "department__name"]
    autocomplete_fields = ["user", "department", "role"]

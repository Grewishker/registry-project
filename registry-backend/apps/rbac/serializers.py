from django.db import transaction
from rest_framework import serializers

from .models import Permission, Role, RolePermission, UserDepartmentRole
from .permissions import get_role_codes


class PermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Permission
        fields = ["id", "code", "description"]


class RoleSerializer(serializers.ModelSerializer):
    permissions = serializers.SerializerMethodField()
    permission_ids = serializers.PrimaryKeyRelatedField(
        source="_permission_ids",
        queryset=Permission.objects.all(),
        many=True,
        write_only=True,
        required=False,
    )

    class Meta:
        model = Role
        fields = ["id", "name", "code", "description", "is_system", "permissions", "permission_ids"]

    def get_permissions(self, obj):
        codes = RolePermission.objects.filter(role=obj).values_list("permission__code", flat=True)
        return list(codes)

    @transaction.atomic
    def create(self, validated_data):
        permission_ids = validated_data.pop("_permission_ids", [])
        role = super().create(validated_data)
        RolePermission.objects.bulk_create(
            [RolePermission(role=role, permission=permission) for permission in permission_ids]
        )
        return role

    @transaction.atomic
    def update(self, instance, validated_data):
        permission_ids = validated_data.pop("_permission_ids", None)
        role = super().update(instance, validated_data)
        if permission_ids is not None:
            RolePermission.objects.filter(role=role).exclude(permission__in=permission_ids).delete()
            existing = set(RolePermission.objects.filter(role=role).values_list("permission_id", flat=True))
            RolePermission.objects.bulk_create(
                [RolePermission(role=role, permission=permission) for permission in permission_ids if permission.id not in existing]
            )
        return role


class UserDepartmentRoleSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True)
    role_name = serializers.CharField(source="role.name", read_only=True)
    role_code = serializers.CharField(source="role.code", read_only=True)

    class Meta:
        model = UserDepartmentRole
        fields = [
            "id",
            "user",
            "user_name",
            "user_email",
            "department",
            "department_name",
            "role",
            "role_name",
            "role_code",
            "is_primary",
            "created_at",
        ]

    def validate(self, attrs):
        request = self.context.get("request")
        actor = request.user if request else None
        user = attrs.get("user", getattr(self.instance, "user", None))
        department = attrs.get("department", getattr(self.instance, "department", None))
        role = attrs.get("role", getattr(self.instance, "role", None))

        if not user or not department or not role:
            return attrs
        if not user.is_active:
            raise serializers.ValidationError({"user": "Inactive users cannot receive assignments."})
        if not department.is_active:
            raise serializers.ValidationError({"department": "Assignments require an active department."})
        if actor and not actor.is_superuser:
            if not get_role_codes(actor, department).intersection({"DEPT_HEAD"}):
                raise serializers.ValidationError("You can only manage assignments in your own department.")
            if role.code == "DEPT_HEAD":
                raise serializers.ValidationError("Only a Super Admin can assign Department Head roles.")
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        if validated_data.get("is_primary"):
            UserDepartmentRole.objects.filter(user=validated_data["user"]).update(is_primary=False)
        return super().create(validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        if validated_data.get("is_primary", instance.is_primary):
            UserDepartmentRole.objects.filter(user=instance.user).exclude(pk=instance.pk).update(is_primary=False)
        return super().update(instance, validated_data)

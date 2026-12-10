from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.rbac.models import UserDepartmentRole

from .models import User


class DepartmentRoleBriefSerializer(serializers.ModelSerializer):
    department_id = serializers.IntegerField(source="department.id")
    department_name = serializers.CharField(source="department.name")
    department_code = serializers.CharField(source="department.code")
    role_code = serializers.CharField(source="role.code")
    role_name = serializers.CharField(source="role.name")

    class Meta:
        model = UserDepartmentRole
        fields = [
            "department_id",
            "department_name",
            "department_code",
            "role_code",
            "role_name",
            "is_primary",
        ]


class UserSerializer(serializers.ModelSerializer):
    department_roles = DepartmentRoleBriefSerializer(many=True, read_only=True)
    is_super_admin = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "phone",
            "staff_id",
            "is_active",
            "is_super_admin",
            "department_roles",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class UserCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "phone", "staff_id", "password"]
        read_only_fields = ["id"]

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value


class RegistryTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Adds basic identity info straight into the JWT payload so the
    frontend doesn't need a second round trip just to render the navbar."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["full_name"] = user.full_name
        token["email"] = user.email
        token["is_super_admin"] = user.is_superuser
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data

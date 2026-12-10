from rest_framework import serializers

from .models import FileMovement, FileRecord


class FileRecordSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    cabinet_name = serializers.CharField(source="cabinet.name", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True, default=None)
    opened_by_name = serializers.CharField(source="opened_by.full_name", read_only=True, default=None)
    correspondence_count = serializers.IntegerField(source="correspondences.count", read_only=True)

    class Meta:
        model = FileRecord
        fields = [
            "id",
            "file_number",
            "title",
            "department",
            "department_name",
            "cabinet",
            "cabinet_name",
            "category",
            "category_name",
            "status",
            "drawer_location",
            "is_confidential",
            "opened_by",
            "opened_by_name",
            "opened_date",
            "closed_date",
            "correspondence_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "opened_by", "opened_date", "created_at", "updated_at"]

    def create(self, validated_data):
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            validated_data["opened_by"] = request.user
        return super().create(validated_data)


class FileMovementSerializer(serializers.ModelSerializer):
    from_user_name = serializers.CharField(source="from_user.full_name", read_only=True, default=None)
    to_user_name = serializers.CharField(source="to_user.full_name", read_only=True)
    file_number = serializers.CharField(source="file_record.file_number", read_only=True)

    class Meta:
        model = FileMovement
        fields = [
            "id",
            "file_record",
            "file_number",
            "from_user",
            "from_user_name",
            "to_user",
            "to_user_name",
            "reason",
            "moved_at",
            "returned_at",
        ]
        read_only_fields = ["id", "from_user", "moved_at"]

    def create(self, validated_data):
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            validated_data["from_user"] = request.user
        return super().create(validated_data)

from rest_framework import serializers

from .models import Cabinet, Category, Department


class CategorySerializer(serializers.ModelSerializer):
    sub_categories = serializers.SerializerMethodField()
    # Explicit default=None is required here: DRF's auto-generated
    # UniqueTogetherValidator (from Category.Meta.unique_together) treats
    # every field in that tuple as required-in-the-payload unless it has
    # an explicit default — even though the model itself makes this field
    # optional (null=True, blank=True). Without this, creating a
    # top-level category (no parent) fails with "This field is required."
    parent_category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), required=False, allow_null=True, default=None
    )

    class Meta:
        model = Category
        fields = [
            "id",
            "cabinet",
            "parent_category",
            "name",
            "code",
            "is_starter",
            "sub_categories",
            "created_at",
        ]

    def get_sub_categories(self, obj):
        children = obj.sub_categories.all()
        return CategorySerializer(children, many=True).data


class CabinetSerializer(serializers.ModelSerializer):
    categories = serializers.SerializerMethodField()
    department_name = serializers.CharField(source="department.name", read_only=True)

    class Meta:
        model = Cabinet
        fields = [
            "id",
            "department",
            "department_name",
            "name",
            "code",
            "room_location",
            "shelf_location",
            "is_starter",
            "categories",
            "created_at",
        ]

    def get_categories(self, obj):
        top_level = obj.categories.filter(parent_category__isnull=True)
        return CategorySerializer(top_level, many=True).data


class DepartmentSerializer(serializers.ModelSerializer):
    cabinet_count = serializers.IntegerField(source="cabinets.count", read_only=True)

    class Meta:
        model = Department
        fields = [
            "id",
            "name",
            "code",
            "parent_department",
            "is_active",
            "cabinet_count",
            "created_at",
        ]


class DepartmentDetailSerializer(DepartmentSerializer):
    cabinets = CabinetSerializer(many=True, read_only=True)

    class Meta(DepartmentSerializer.Meta):
        fields = DepartmentSerializer.Meta.fields + ["cabinets"]

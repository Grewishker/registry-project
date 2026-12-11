from rest_framework import serializers
from django.urls import reverse

from .models import Letterhead, LetterTemplate


class LetterTemplateSerializer(serializers.ModelSerializer):
    placeholders = serializers.ListField(child=serializers.CharField(), read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default=None)

    class Meta:
        model = LetterTemplate
        fields = [
            "id",
            "name",
            "category",
            "department",
            "department_name",
            "body_html",
            "is_active",
            "is_demo",
            "placeholders",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]

    def create(self, validated_data):
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            validated_data["created_by"] = request.user
        return super().create(validated_data)


class RenderTemplateSerializer(serializers.Serializer):
    context = serializers.DictField(child=serializers.CharField(allow_blank=True), required=True)


class LetterheadSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    header_image = serializers.SerializerMethodField()
    footer_image = serializers.SerializerMethodField()

    class Meta:
        model = Letterhead
        fields = ["id", "name", "department", "department_name", "header_image", "footer_image", "created_at"]
        read_only_fields = ["id", "created_at"]

    def _image_url(self, instance, variant):
        if not getattr(instance, f"{variant}_image"):
            return None
        request = self.context.get("request")
        url = reverse("letterhead-image", kwargs={"pk": instance.pk})
        url = f"{url}?variant={variant}"
        return request.build_absolute_uri(url) if request else url

    def get_header_image(self, instance):
        return self._image_url(instance, "header")

    def get_footer_image(self, instance):
        return self._image_url(instance, "footer")

import os

from django.conf import settings
from django.urls import reverse
from rest_framework import serializers

from .models import Attachment, Correspondence, StatusHistory, Tag


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ["id", "name"]


class StatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source="changed_by.full_name", read_only=True, default=None)

    class Meta:
        model = StatusHistory
        fields = ["id", "previous_status", "new_status", "comment", "changed_by", "changed_by_name", "created_at"]
        read_only_fields = fields


class AttachmentSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(source="uploaded_by.full_name", read_only=True, default=None)
    file = serializers.FileField(use_url=False)
    thumbnail = serializers.ImageField(use_url=False, read_only=True)

    class Meta:
        model = Attachment
        fields = [
            "id",
            "correspondence",
            "file",
            "thumbnail",
            "file_type",
            "original_filename",
            "mime_type",
            "size_bytes",
            "version_number",
            "is_primary",
            "uploaded_by",
            "uploaded_by_name",
            "uploaded_at",
        ]
        read_only_fields = [
            "id", "thumbnail", "file_type", "original_filename", "mime_type",
            "size_bytes", "version_number", "is_primary", "uploaded_by", "uploaded_at",
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        download_url = reverse("attachment-download", kwargs={"pk": instance.pk})
        thumbnail_url = f"{download_url}?variant=thumbnail"
        data["file"] = request.build_absolute_uri(download_url) if request else download_url
        data["thumbnail"] = None
        if instance.thumbnail:
            data["thumbnail"] = (
                request.build_absolute_uri(thumbnail_url) if request else thumbnail_url
            )
        return data

    def validate_file(self, value):
        ext = os.path.splitext(value.name)[1].lower()
        if ext not in settings.ALLOWED_ATTACHMENT_EXTENSIONS:
            raise serializers.ValidationError(
                f"Unsupported file type '{ext}'. Allowed: {', '.join(settings.ALLOWED_ATTACHMENT_EXTENSIONS)}"
            )
        return value

    def create(self, validated_data):
        request = self.context["request"]
        file_obj = validated_data["file"]
        ext = os.path.splitext(file_obj.name)[1].lower()
        correspondence = validated_data["correspondence"]

        validated_data["file_type"] = Attachment.FILE_TYPE_PDF if ext == ".pdf" else Attachment.FILE_TYPE_IMAGE
        validated_data["original_filename"] = file_obj.name
        validated_data["size_bytes"] = file_obj.size
        validated_data["mime_type"] = getattr(file_obj, "content_type", "") or ""
        validated_data["uploaded_by"] = request.user

        existing = Attachment.objects.filter(correspondence=correspondence)
        last = existing.order_by("-version_number").first()
        validated_data["version_number"] = (last.version_number + 1) if last else 1
        validated_data["is_primary"] = not existing.exists()

        return super().create(validated_data)


class CorrespondenceSerializer(serializers.ModelSerializer):
    file_number = serializers.CharField(source="file_record.file_number", read_only=True)
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default=None)
    is_overdue = serializers.BooleanField(read_only=True)
    attachments = AttachmentSerializer(many=True, read_only=True)
    status_history = StatusHistorySerializer(many=True, read_only=True)
    tags = serializers.SlugRelatedField(slug_field="name", many=True, queryset=Tag.objects.all(), required=False)

    class Meta:
        model = Correspondence
        fields = [
            "id",
            "file_record",
            "file_number",
            "direction",
            "reference_number",
            "subject",
            "sender_name",
            "sender_organization",
            "recipient_name",
            "recipient_organization",
            "letter_style",
            "recipient_address",
            "through",
            "salutation",
            "closing_phrase",
            "cc",
            "date_on_letter",
            "date_received",
            "date_sent",
            "due_date",
            "received_by",
            "signatory",
            "signatory_title",
            "priority",
            "status",
            "is_overdue",
            "assigned_to",
            "assigned_to_name",
            "description",
            "template",
            "tags",
            "attachments",
            "status_history",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "status", "created_by", "created_at", "updated_at"]
        # `status` is deliberately read-only here — it can ONLY change via
        # the dedicated change_status action, which enforces a mandatory
        # comment and writes StatusHistory. No silent status edits.

    def create(self, validated_data):
        tags = validated_data.pop("tags", [])
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            validated_data["created_by"] = request.user
        instance = super().create(validated_data)
        if tags:
            instance.tags.set(tags)
        # Seed the very first status history row so the timeline always has
        # a starting point, not just a blank slate.
        StatusHistory.objects.create(
            correspondence=instance,
            previous_status="",
            new_status=instance.status,
            comment="Logged into the registry.",
            changed_by=request.user if request and request.user.is_authenticated else None,
        )
        return instance

    def validate(self, attrs):
        if self.instance and self.instance.direction == Correspondence.DIRECTION_OUTGOING:
            if self.instance.status not in {
                Correspondence.STATUS_PENDING,
                Correspondence.STATUS_IN_PROGRESS,
            }:
                raise serializers.ValidationError(
                    "Only pending or in-progress outgoing letters can be edited."
                )
        return attrs

    def update(self, instance, validated_data):
        tags = validated_data.pop("tags", None)
        instance = super().update(instance, validated_data)
        if tags is not None:
            instance.tags.set(tags)
        return instance


class ChangeStatusSerializer(serializers.Serializer):
    new_status = serializers.ChoiceField(choices=Correspondence.STATUS_CHOICES)
    comment = serializers.CharField(min_length=3)
    assigned_to = serializers.UUIDField(required=False, allow_null=True)

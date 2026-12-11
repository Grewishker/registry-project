from django.core import signing
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.correspondence.views import UPLOAD_GRANT_SALT


class AttachmentUploadGrantTests(APITestCase):
    def test_authorize_upload_requires_authentication(self):
        response = self.client.post(
            reverse("attachment-authorize-upload"),
            {
                "correspondence": "b9a2c31f-943c-4c7f-8ddd-4751c3277600",
                "original_filename": "scan.pdf",
                "size_bytes": 100,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_invalid_upload_grant_is_rejected(self):
        response = self.client.post(
            reverse("attachment-validate-upload"),
            {"grant": "invalid", "pathname": "attachments/anything.pdf"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_valid_upload_grant_returns_upload_constraints(self):
        pathname = "attachments/registry/scan.pdf"
        grant = signing.dumps(
            {
                "upload_path": pathname,
                "mime_type": "application/pdf",
                "size_bytes": 100,
            },
            salt=UPLOAD_GRANT_SALT,
        )

        response = self.client.post(
            reverse("attachment-validate-upload"),
            {"grant": grant, "pathname": pathname},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["content_type"], "application/pdf")
        self.assertEqual(response.data["size_bytes"], 100)

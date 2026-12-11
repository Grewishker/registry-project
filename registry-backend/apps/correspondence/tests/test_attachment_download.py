from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase


class AttachmentDownloadTests(APITestCase):
    def test_download_requires_authentication(self):
        response = self.client.get(reverse("attachment-download", kwargs={"pk": 1}))

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

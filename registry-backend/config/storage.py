from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible
from vercel.blob import sync as blob


@deconstructible
class VercelBlobStorage(Storage):
    def _open(self, name, mode="rb"):
        if mode != "rb":
            raise ValueError("Vercel Blob files can only be opened in binary read mode.")
        result = blob.get_blob(name, access="private")
        return ContentFile(result.body, name=name)

    def _save(self, name, content):
        uploaded = blob.put_blob(
            name,
            content.read(),
            access="private",
            content_type=getattr(content, "content_type", None),
        )
        return uploaded.pathname

    def delete(self, name):
        blob.delete_blob(name)

    def exists(self, name):
        try:
            blob.head_blob(name)
        except blob.BlobNotFoundError:
            return False
        return True

    def size(self, name):
        return blob.head_blob(name).size

    def url(self, _name):
        raise ValueError("Private files must be served through an authorized API endpoint.")

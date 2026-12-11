import { upload } from "@vercel/blob/client";
import { api } from "./axios";

interface UploadAuthorization {
  grant: string;
  pathname: string;
  content_type: string;
}

export async function uploadCorrespondenceAttachment(
  correspondenceId: string,
  file: File
) {
  const uploadUrl = import.meta.env.VITE_BLOB_UPLOAD_URL;
  if (!uploadUrl) {
    const form = new FormData();
    form.append("correspondence", correspondenceId);
    form.append("file", file);
    await api.post("/correspondence/attachments/", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return;
  }

  const { data: authorization } = await api.post<UploadAuthorization>(
    "/correspondence/attachments/authorize_upload/",
    {
      correspondence: correspondenceId,
      original_filename: file.name,
      size_bytes: file.size,
    }
  );
  const uploadFile = new File([file], file.name, { type: authorization.content_type });
  await upload(authorization.pathname, uploadFile, {
    access: "private",
    handleUploadUrl: uploadUrl,
    clientPayload: JSON.stringify({
      grant: authorization.grant,
      pathname: authorization.pathname,
    }),
    multipart: file.size > 5 * 1024 * 1024,
  });
}

export async function combineImagesToPdf(files: File[]) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();

  for (const file of files) {
    const bytes = await file.arrayBuffer();
    const extension = file.name.split(".").pop()?.toLowerCase();
    const image = extension === "png"
      ? await pdf.embedPng(bytes)
      : await pdf.embedJpg(bytes);
    const page = pdf.addPage([image.width, image.height]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: image.width,
      height: image.height,
    });
  }

  const savedPdf = await pdf.save();
  const pdfBuffer = new ArrayBuffer(savedPdf.byteLength);
  new Uint8Array(pdfBuffer).set(savedPdf);
  return new File([pdfBuffer], "combined_scan.pdf", {
    type: "application/pdf",
  });
}

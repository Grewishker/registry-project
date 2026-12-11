import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

type UploadClientPayload = {
  grant: string;
  pathname: string;
};

class RetryableBackendError extends Error {}

function getBackendUrl(action: string) {
  const apiBase = process.env.REGISTRY_API_URL;
  if (!apiBase) {
    throw new Error("REGISTRY_API_URL is not configured.");
  }
  return `${apiBase.replace(/\/+$/, "")}/correspondence/attachments/${action}/`;
}

async function callBackend(action: string, payload: Record<string, unknown>) {
  let response: Response;
  try {
    response = await fetch(getBackendUrl(action), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new RetryableBackendError("The registry backend could not be reached.");
  }
  if (!response.ok) {
    if (response.status >= 500) {
      throw new RetryableBackendError("The registry backend temporarily rejected the upload.");
    }
    throw new Error("The registry backend rejected the upload.");
  }
  return response.json() as Promise<Record<string, unknown>>;
}

function parseClientPayload(payload: string | null | undefined): UploadClientPayload {
  if (!payload) {
    throw new Error("Upload authorization is missing.");
  }
  const parsed: unknown = JSON.parse(payload);
  if (
    typeof parsed !== "object"
    || parsed === null
    || !("grant" in parsed)
    || !("pathname" in parsed)
    || typeof parsed.grant !== "string"
    || typeof parsed.pathname !== "string"
  ) {
    throw new Error("Upload authorization is invalid.");
  }
  return parsed as UploadClientPayload;
}

function parseTokenPayload(payload: string | null | undefined): UploadClientPayload {
  if (!payload) {
    throw new Error("Upload authorization is missing.");
  }
  return parseClientPayload(payload);
}

export default async function handler(request: Request) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed." }, { status: 405 });
  }

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const authorization = parseClientPayload(clientPayload);
        if (pathname !== authorization.pathname) {
          throw new Error("Upload path does not match its authorization.");
        }

        const validated = await callBackend("validate_upload", authorization);
        if (
          typeof validated.content_type !== "string"
          || typeof validated.size_bytes !== "number"
        ) {
          throw new Error("Upload authorization response is invalid.");
        }

        return {
          allowedContentTypes: [validated.content_type],
          maximumSizeInBytes: validated.size_bytes,
          addRandomSuffix: false,
          tokenPayload: JSON.stringify(authorization),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const authorization = parseTokenPayload(tokenPayload);
        if (blob.pathname !== authorization.pathname) {
          throw new Error("Uploaded path does not match its authorization.");
        }
        await callBackend("complete_upload", {
          grant: authorization.grant,
          pathname: blob.pathname,
        });
      },
    });
    return Response.json(result);
  } catch (error) {
    console.error(
      "Vercel Blob upload request failed.",
      error instanceof Error ? error.message : "Unknown error"
    );
    return Response.json(
      { error: "Upload could not be authorized or registered." },
      { status: error instanceof RetryableBackendError ? 503 : 400 },
    );
  }
}

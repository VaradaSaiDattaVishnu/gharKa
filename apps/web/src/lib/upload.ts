import { api } from "./api-client";
import type { ApiResponse } from "@gharka/shared";

interface UploadSignature {
  signature: string;
  timestamp: number;
  cloudName: string;
  apiKey: string;
  folder: string;
}

// Must match the params the API signs in upload.service.ts.
const TRANSFORMATION = "c_limit,w_1200,h_1200,q_auto:good,f_auto";
const MAX_BYTES = 10 * 1024 * 1024;

// Uploads straight from the browser to Cloudinary using a short-lived
// signature from our API, and returns the permanent https URL.
export async function uploadImage(
  file: File,
  folder: "listings" | "avatars"
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`${file.name} isn't an image`);
  }
  if (file.size > MAX_BYTES) {
    throw new Error(`${file.name} is larger than 10 MB`);
  }

  const { data: sig } = await api.post<ApiResponse<UploadSignature>>(
    "/api/upload/signature",
    { folder }
  );

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", String(sig.timestamp));
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  form.append("transformation", TRANSFORMATION);

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
      { method: "POST", body: form }
    );
  } catch {
    throw new Error("Couldn't reach the photo service. Check your connection and try again.");
  }

  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.secure_url) {
    throw new Error(
      body?.error?.message
        ? `Photo upload failed: ${body.error.message}`
        : "Photo upload failed. Please try again."
    );
  }
  return body.secure_url as string;
}

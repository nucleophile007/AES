import { readApiJson } from "@/lib/api-response";
import {
  MAX_RESOURCE_UPLOAD_FILE_SIZE_BYTES,
  RESOURCE_UPLOAD_SIZE_LIMIT_MESSAGE,
} from "@/shared/upload-limits";

type PresignResponse = {
  success?: boolean;
  url?: string;
  publicUrl?: string;
  error?: string;
};

/** Upload a file directly to R2 so application servers never receive its body. */
export async function uploadFileToR2(file: File, resourceType: string): Promise<string> {
  if (file.size > MAX_RESOURCE_UPLOAD_FILE_SIZE_BYTES) {
    const fileSizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`This file is ${fileSizeMb} MB. ${RESOURCE_UPLOAD_SIZE_LIMIT_MESSAGE}`);
  }

  let presignResponse: Response;
  try {
    presignResponse = await fetch("/api/r2-presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type,
        fileSize: file.size,
        resourceType,
      }),
    });
  } catch {
    throw new Error("We couldn't reach AES to prepare the upload. Check your connection and try again.");
  }

  const presignData = await readApiJson<PresignResponse>(presignResponse, {
    payloadTooLargeMessage: RESOURCE_UPLOAD_SIZE_LIMIT_MESSAGE,
  });
  if (!presignResponse.ok || !presignData.success || !presignData.url || !presignData.publicUrl) {
    throw new Error(presignData.error || "We couldn't prepare the file upload. Please try again.");
  }

  let uploadResponse: Response;
  try {
    uploadResponse = await fetch(presignData.url, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
      mode: "cors",
      credentials: "omit",
    });
  } catch {
    throw new Error("We couldn't reach secure file storage. Check your connection and try again.");
  }

  if (!uploadResponse.ok) {
    if (uploadResponse.status === 413) throw new Error(RESOURCE_UPLOAD_SIZE_LIMIT_MESSAGE);
    throw new Error("The file upload didn't complete. Please try again; if it keeps failing, choose a smaller file.");
  }

  return presignData.publicUrl;
}

import { readApiJson } from "@/lib/api-response";
import { TASK_UPLOAD_SIZE_LIMIT_MESSAGE } from "@/shared/upload-limits";
/** Small fetch wrapper: returns parsed JSON and throws with the server's error message. */
export async function taskApi<T = any>(
  url: string,
  init?: RequestInit & { json?: unknown; payloadTooLargeMessage?: string }
): Promise<T> {
  const { json, payloadTooLargeMessage, ...rest } = init ?? {};
  const res = await fetch(url, {
    credentials: "include",
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...(rest.headers ?? {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data: any = await readApiJson(res, { payloadTooLargeMessage });
  if (!res.ok || (data && data.success === false)) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

/** Uploads one file to the task upload endpoint. */
export async function uploadTaskFile(file: File): Promise<{ fileUrl: string; fileName: string }> {
  const form = new FormData();
  form.append("file", file);
  return taskApi("/api/tasks/upload", {
    method: "POST",
    body: form,
    payloadTooLargeMessage: TASK_UPLOAD_SIZE_LIMIT_MESSAGE,
  });
}

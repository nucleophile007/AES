import { REQUEST_TOO_LARGE_MESSAGE } from "@/shared/upload-limits";

interface ReadApiJsonOptions {
  payloadTooLargeMessage?: string;
}

/**
 * Read an API response without exposing JSON parser errors or raw proxy pages
 * to the user when an upstream service returns text/HTML instead of JSON.
 */
export async function readApiJson<T = any>(
  response: Response,
  options: ReadApiJsonOptions = {}
): Promise<T> {
  let body: string;

  try {
    body = await response.text();
  } catch {
    throw new Error("We couldn't read the server response. Please try again.");
  }

  if (!body.trim()) {
    if (response.ok) return null as T;
    if (response.status === 413) {
      throw new Error(options.payloadTooLargeMessage || REQUEST_TOO_LARGE_MESSAGE);
    }
    throw new Error(messageForStatus(response.status));
  }

  if (isPayloadTooLarge(response.status, body)) {
    throw new Error(options.payloadTooLargeMessage || REQUEST_TOO_LARGE_MESSAGE);
  }

  try {
    return JSON.parse(body) as T;
  } catch {
    if (!response.ok) {
      throw new Error(messageForStatus(response.status));
    }

    throw new Error("The server returned an unexpected response. Please try again. If this continues, contact support.");
  }
}

function isPayloadTooLarge(status: number, body: string): boolean {
  return status === 413 || /request\s+entity\s+too\s+large|payload\s+too\s+large|entity\s+too\s+large/i.test(body);
}

function messageForStatus(status: number): string {
  if (status === 401) return "Your session may have expired. Sign in again and retry.";
  if (status === 403) return "You don't have permission to complete this action.";
  if (status === 404) return "The requested item could not be found. Refresh the page and try again.";
  if (status === 413) return REQUEST_TOO_LARGE_MESSAGE;
  if (status === 429) return "There have been too many requests. Wait a moment and try again.";
  if (status >= 500) return "The server is having trouble completing this request. Please try again in a moment.";
  return "The request couldn't be completed. Check your details and try again.";
}

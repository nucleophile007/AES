export const MAX_UPLOAD_FILE_SIZE_MB = 10;
export const MAX_UPLOAD_FILE_SIZE_BYTES = MAX_UPLOAD_FILE_SIZE_MB * 1024 * 1024;

export const UPLOAD_SIZE_LIMIT_MESSAGE =
  `AES accepts files up to ${MAX_UPLOAD_FILE_SIZE_MB} MB each. Choose a smaller file and try again.`;

export const MAX_RESOURCE_UPLOAD_FILE_SIZE_MB = 25;
export const MAX_RESOURCE_UPLOAD_FILE_SIZE_BYTES = MAX_RESOURCE_UPLOAD_FILE_SIZE_MB * 1024 * 1024;
export const RESOURCE_UPLOAD_SIZE_LIMIT_MESSAGE =
  `Resource files can be up to ${MAX_RESOURCE_UPLOAD_FILE_SIZE_MB} MB each. Choose a smaller file and try again.`;

export const MAX_TASK_UPLOAD_FILE_SIZE_MB = 25;
export const MAX_TASK_UPLOAD_FILE_SIZE_BYTES = MAX_TASK_UPLOAD_FILE_SIZE_MB * 1024 * 1024;
export const TASK_UPLOAD_SIZE_LIMIT_MESSAGE =
  `Task attachments can be up to ${MAX_TASK_UPLOAD_FILE_SIZE_MB} MB each. Choose a smaller file and try again.`;

export const REQUEST_TOO_LARGE_MESSAGE =
  "The server couldn't process this request because it was too large. Reduce the request size or split it into smaller parts and try again.";

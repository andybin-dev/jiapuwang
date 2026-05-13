import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const DEFAULT_DATA_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "data");

function getUploadRootDir() {
  return process.env.UPLOAD_DIR ?? path.join(process.env.DATA_DIR ?? DEFAULT_DATA_DIR, "uploads");
}

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function getSafeExtension(fileName: string) {
  const ext = path.extname(fileName).toLowerCase();

  if (!ext) {
    return ".bin";
  }

  if (/^\.[a-z0-9]{1,8}$/.test(ext)) {
    return ext;
  }

  return ".bin";
}

export function validateUploadFile(file: File) {
  if (file.size <= 0) {
    return { ok: false as const, message: "上传文件为空。" };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { ok: false as const, message: "文件大小不能超过 20MB。" };
  }

  if (!allowedMimeTypes.has(file.type)) {
    return { ok: false as const, message: "当前文件类型不支持上传。" };
  }

  return { ok: true as const };
}

export async function saveUploadFile(file: File) {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const extension = getSafeExtension(file.name);
  const fileName = `${randomUUID()}${extension}`;

  const relativeDir = path.join("uploads", year, month);
  const absoluteDir = path.join(getUploadRootDir(), year, month);
  const relativePath = path.join(relativeDir, fileName);
  const absolutePath = path.join(absoluteDir, fileName);

  await fs.mkdir(absoluteDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(absolutePath, buffer);

  return {
    relativePath,
    absolutePath,
  };
}

export async function removeStoredFile(relativePath: string) {
  const absolutePath = resolveStoredFilePath(relativePath);

  try {
    await fs.unlink(absolutePath);
  } catch {
    // Ignore missing file errors, database record should still be removable.
  }
}

export function resolveStoredFilePath(relativePath: string) {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^uploads\//, "");
  return path.join(getUploadRootDir(), normalized);
}

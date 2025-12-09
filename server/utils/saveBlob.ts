import { put } from "@vercel/blob";

export const missingTokenMessage =
  "AWE_READ_WRITE_TOKEN is not configured. Set it in your environment (local .env or Vercel project settings) so we can write blobs.";

type PutOptions = {
  access?: "public";
  addRandomSuffix?: boolean;
  allowOverwrite?: boolean;
  cacheControlMaxAge?: number;
  contentType?: string;
};

export interface SnapshotOptions extends PutOptions {
  metadata?: Record<string, unknown>;
  date?: Date;
  pretty?: boolean;
}

function requireBlobToken(): string {
  const token = process.env.AWE_READ_WRITE_TOKEN;
  if (!token) {
    throw new Error(missingTokenMessage);
  }
  return token;
}

export function formatHumanTimestamp(date: Date = new Date()): string {
  return date.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatUxiTestFileName(date: Date = new Date()): string {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const hours24 = date.getHours();
  const suffix = hours24 >= 12 ? "pm" : "am";
  const hour12 = hours24 % 12 || 12;
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const day = date.getDate().toString();
  const month = months[date.getMonth()];
  const year = date.getFullYear().toString().slice(-2);

  return `uxiData-${hour12}${minutes}${suffix}-${day}${month}-${year}.json`;
}

export async function putJsonBlob(
  fileName: string,
  payload: unknown,
  options: PutOptions & { pretty?: boolean } = {}
): Promise<string> {
  const token = requireBlobToken();
  const { pretty = true, ...putOptions } = options;

  const contents =
    typeof payload === "string"
      ? payload
      : JSON.stringify(payload, null, pretty ? 2 : 0);

  const { url } = await put(fileName, contents, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    ...putOptions,
    token,
  });

  console.info(`[putJsonBlob] ${fileName} saved → ${url}`);
  return url;
}

export async function saveBlobSnapshot(
  fileName: string,
  payload: unknown,
  options: SnapshotOptions = {}
): Promise<string> {
  const { metadata = {}, date = new Date(), pretty, ...putOptions } = options;
  const envelope = {
    timestamp: date.toISOString(),
    humanTimestamp: formatHumanTimestamp(date),
    ...metadata,
    data: payload,
  };

  return putJsonBlob(fileName, envelope, { ...putOptions, pretty });
}


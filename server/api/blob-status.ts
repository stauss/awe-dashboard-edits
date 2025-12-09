import { defineEventHandler } from "h3";

const BLOB_BASE =
  process.env.BLOB_BASE_URL ||
  "https://awe-data.public.blob.vercel-storage.com";

const FILES = [
  { name: "jira", path: "jiraData.json" },
  { name: "asana", path: "asanaData.json" },
  { name: "uxi", path: "uxiData.json" },
];

export default defineEventHandler(async () => {
  const results = await Promise.all(
    FILES.map(async (file) => {
      const url = `${BLOB_BASE}/${file.path}`;
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) {
          return {
            file: file.name,
            url,
            ok: false,
            status: response.status,
          };
        }
        const json = await response.json();
        return {
          file: file.name,
          url,
          ok: true,
          size: JSON.stringify(json).length,
          timestamp: json?.timestamp ?? null,
        };
      } catch (error) {
        return {
          file: file.name,
          url,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    })
  );

  const success = results.every((r) => r.ok);

  return {
    success,
    files: results,
    checkedAt: new Date().toISOString(),
  };
});


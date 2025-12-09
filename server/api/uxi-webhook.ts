const BLOB_BASE_URL =
  process.env.BLOB_BASE_URL || "https://1x4wgd9waxmezhut.public.blob.vercel-storage.com";

const UXI_DATA_URL = `${BLOB_BASE_URL}/uxiData.json`;

const testUxiData = true; // Set to true to save timestamped snapshots to _uxiDataTests folder

import {
  formatUxiTestFileName,
  saveBlobSnapshot,
} from "../utils/saveBlob";

export default defineEventHandler(async (event) => {
  try {
    if (getMethod(event) !== "POST") {
      return sendError(
        event,
        createError({ statusCode: 405, statusMessage: "Method Not Allowed" })
      );
    }

    const body = await readBody(event);
    if (!Array.isArray(body)) {
      return sendError(
        event,
        createError({ statusCode: 400, statusMessage: "Body must be an array" })
      );
    }

    // Step 1: Fetch the existing uxiData.json file
    let latestData: Record<string, any> = {};
    try {
      const response = await fetch(UXI_DATA_URL);
      if (response.ok) {
        const snapshotEnvelope = await response.json();
        // Unwrap the snapshot envelope - data is stored in .data property
        latestData = snapshotEnvelope.data || {};
      }
    } catch (err) {
      console.warn("Starting with fresh data because uxiData.json not found.");
    }

    // Clean and restructure latestData
    // We want to ensure ALL sensor data is under 'sensors' key
    // and remove any root-level sensor keys
    const cleanedData: { sensors: Record<string, any>; _meta?: any } = {
      sensors: {},
      _meta: latestData._meta || {},
    };

    // Migrate existing data to cleaned structure
    for (const key in latestData) {
      if (key === "_meta") continue; // Keep meta separate
      if (key === "sensors") {
        // Merge existing sensors block
        cleanedData.sensors = { ...cleanedData.sensors, ...latestData.sensors };
      } else {
        // Assuming any other key is a misplaced sensor
        // We move it into sensors if it looks like a sensor object (has sensor_serial or similar structure)
        // For safety, we'll just assume non-meta/non-sensors keys are sensors to be cleaned up
        if (typeof latestData[key] === "object" && latestData[key] !== null) {
            cleanedData.sensors[key] = latestData[key];
        }
      }
    }
    
    // Use cleanedData as our working latestData
    latestData = cleanedData;

    // Step 2: Merge incoming data into latestData
    let lastUpdatedSensor = null;
    let lastUpdatedEvent = null;
    // Ensure sensors key exists at the root
    if (!latestData.sensors) {
      latestData.sensors = {};
    }
    for (const item of body) {
      const serial = item?.context?.sensor_serial || item?.sensor_serial;
      if (!serial) continue;

      // Create timestamp properties to track when we received this sensor data
      const now = new Date();
      const lastUpdateTimestamp = now.toISOString();
      const lastUpdateHuman = now.toLocaleString("en-US", {
        timeZone: "America/Chicago",
        year: "2-digit",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true
      });

      // Always add/update under sensors key
      // Structure with timestamps FIRST for easy debugging
      if (!latestData.sensors[serial]) {
        latestData.sensors[serial] = {
          lastUpdateTimestamp,
          lastUpdateHuman,
          ...item
        };
      } else {
        const existing = latestData.sensors[serial];
        const updated = deepMerge(existing, item);
        
        // Remove old timestamp properties so they don't overwrite the fresh ones
        delete updated.lastUpdateTimestamp;
        delete updated.lastUpdateHuman;
        
        // Reconstruct with timestamps first
        latestData.sensors[serial] = {
          lastUpdateTimestamp,
          lastUpdateHuman,
          ...updated
        };
      }

      const code = item.code;
      if (code) {
        lastUpdatedSensor = serial;
        lastUpdatedEvent = code;
      }
    }

    // Step 2.5: Add metadata at the top level of latestData
    const lastUpdateTimestamp = new Date().toISOString();
    const lastUpdateHuman = new Date().toLocaleString("en-US", {
      timeZone: "America/Chicago",
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    latestData._meta = {
      lastUpdateTimestamp,
      lastUpdateHuman,
      lastUpdatedSensor: lastUpdatedSensor || null,
      lastUpdatedEvent: lastUpdatedEvent || null,
    };

    // Step 3: Save updated data to uxiData.json
    const snapshotDate = new Date(lastUpdateTimestamp);
    let blobUrl;
    try {
      blobUrl = await saveBlobSnapshot("uxiData.json", latestData, {
        metadata: { source: "uxi" },
        date: snapshotDate,
      });
    } catch (error) {
      console.error("Failed to save uxiData.json:", error);
      return sendError(
        event,
        createError({
          statusCode: 500,
          statusMessage: "Failed to save uxiData.json: " + (error instanceof Error ? error.message : error),
        })
      );
    }

    if (testUxiData) {
      try {
        const testFileName = `_uxiDataTests/${formatUxiTestFileName(
          snapshotDate
        )}`;
        await saveBlobSnapshot(
          testFileName,
          body, // Save only the raw webhook payload
          {
            metadata: { source: "uxi-test" },
            allowOverwrite: false,
            date: snapshotDate,
          }
        );
        console.info(`[uxi-webhook] test snapshot saved → ${testFileName}`);
      } catch (error) {
        console.error("Failed to save UXI test snapshot:", error);
      }
    }

    console.log("Updated uxiData.json:", blobUrl);
    return { status: 200, message: "UXI data updated", blobUrl };
  } catch (err: any) {
    console.error("Unexpected error in uxi-webhook:", err?.message || err);
    return sendError(
      event,
      createError({
        statusCode: 500,
        statusMessage: "Internal Server Error: " + (err?.message || err),
      })
    );
  }
});

// Helper to deep merge objects
function deepMerge(target: any = {}, source: any) {
  if (!source || typeof source !== "object") return target;
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === "object" &&
      !Array.isArray(source[key])
    ) {
      target[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

const SENSORS_EVENTS_URL =
  "https://neifxqaziiyoifwc.public.blob.vercel-storage.com/uxi-data/webhook-test.json";

import { putJsonBlob } from "../utils/saveBlob";

export default defineEventHandler(async (event) => {
  try {
    if (event.method !== "POST") {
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

    // Fetch existing data or create new
    let data = { numRequests: 0, items: [] };
    try {
      const response = await fetch(SENSORS_EVENTS_URL);
      if (response.ok) {
        data = await response.json();
      }
    } catch (err) {
      // File does not exist, will create new
    }

    // Concatenate new data
    data.items = data.items.concat(body);
    data.numRequests += 1;

    // Save back to blob
    await putJsonBlob("uxi-data/webhook-test.json", data);

    return {
      status: 200,
      message: "Data saved",
      numRequests: data.numRequests,
    };
  } catch (err) {
    return sendError(
      event,
      createError({
        statusCode: 500,
        statusMessage: "Internal Server Error: " + (err?.message || err),
      })
    );
  }
});

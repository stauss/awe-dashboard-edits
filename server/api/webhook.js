import { readBody } from 'h3';
import fs from 'fs';
import path from 'path';

export default defineEventHandler(async (event) => {
  if (event.method !== 'POST' && event.method !== 'GET') {
    throw createError({
      statusCode: 405,
      statusMessage: 'HTTP method is not allowed.',
    });
  }
  try {
    let payload;
    if (event.method === 'POST') {
      payload = await readBody(event);
    } else {
      payload = getQuery(event);
    }

    // const token = event.node.req.headers['pulse-token'];
    const validToken = process.env.PULSE_CONNECTION_TOKEN;

    console.log('📦 Incoming Workato Webhook:', payload);

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const fileName = `pulseData${timestamp}.json`;
    const filePath = path.resolve(
      process.cwd(),
      "public/webhook-logs",
      fileName
    );

    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));

    // Forward to Workato Pulse webhook
    const forwardResponse = await fetch(
      "https://ohschz.buildship.run/pulse/api",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (!forwardResponse.ok) {
      const errorText = await forwardResponse.text();
      console.error("❌ Error forwarding to Workato:", errorText);
      return {
        success: false,
        message: "Failed to forward to Workato",
        error: errorText,
      };
    }

    return {
      success: true,
      message: "Webhook Received",
      receivedAt: new Date().toISOString(),
    };

  } catch (err) {
    console.error('❌ Failed to process webhook:', err);
    return {
      success: false,
      error: err.message,
    };
  }
});
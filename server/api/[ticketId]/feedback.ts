

import { readBody } from 'h3';

export default defineEventHandler(async (event) => {
  const { ticketId } = event.context.params;
  const payload = await readBody(event);

  console.log(`🧾 Feedback received for ticket ${ticketId}:`, payload);

  return {
    message: `Feedback received for ${ticketId}`,
    data: payload,
  };
});
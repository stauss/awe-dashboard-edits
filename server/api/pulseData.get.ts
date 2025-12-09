import { defineEventHandler } from "h3";
import { $fetch } from "ofetch";

export default defineEventHandler(async () => {
  const url =
    "https://storage.googleapis.com/buildship-ohschz-us-central1/https://files.buildship.com/PulseData/pulseData.json";
  try {
    const data = await $fetch(url);
    return data;
  } catch (error) {
    console.error(error);
    return { error: "Failed to fetch pulse data" };
  }
});
 
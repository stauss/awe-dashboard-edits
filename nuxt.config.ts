// https://nuxt.com/docs/api/configuration/nuxt-config
import { defineNuxtConfig } from "nuxt/config";

export default defineNuxtConfig({
  compatibilityDate: "2024-11-01",
  devtools: {
    enabled: true,

    timeline: {
      enabled: true,
    },
  },

  runtimeConfig: {
    jira: {
      domain: process.env.JIRA_DOMAIN || "",
      email: process.env.JIRA_EMAIL || "",
      token: process.env.JIRA_API_TOKEN || "",
    },
    asana: {
      workspaceId: process.env.ASANA_WORKSPACE_ID || "",
      token: process.env.ASANA_API_TOKEN || "",
    },
  },
  app: {
    head: {
      title: "Pulse Dashboard",
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        {
          hid: "description",
          name: "description",
          content: "Executive dashboard for org insights",
        },
      ],
      link: [
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        { rel: "apple-touch-icon", href: "images/webclip.png" },
      ],
    },
  },
  nitro: {
    routeRules: {
      "/api/**": { cors: true },
    },
  },
  vite: {
    server: {
      allowedHosts: [
        "localhost",
        "http://127.0.0.1:4040",
        ".ngrok-free.app",
        "http://localhost:3000",
      ],
    },
  },
});
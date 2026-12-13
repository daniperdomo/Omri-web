import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "omri-web",
    compatibilityDate: "2026-12-12",
    assets: {
      notFoundHandling: "single-page-application",
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});

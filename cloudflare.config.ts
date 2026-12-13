import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "omri-web",
    entrypoint: "./worker/index.js",
    compatibilityDate: "2026-12-12",
    env: {
      ASSETS: bindings.assets(),
    },
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: true,
    },
    domains: ["omrivzla.com", "www.omrivzla.com"],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});

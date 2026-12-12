// Config mínima: um browser, sem traços, o index.html abre por file:// (não há servidor).
const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "./e2e",
  timeout: 30000,
  retries: 0,
  reporter: [["list"]],
  use: {
    locale: "pt-PT",
    timezoneId: "Europe/Lisbon",
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
    trace: "off",
  },
});

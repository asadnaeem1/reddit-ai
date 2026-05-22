import cron from "node-cron";

import { config } from "../config.js";
import { runScannerOnce } from "./run.js";

export function startScannerCron(): void {
  if (!config.scannerCronEnabled) {
    console.log("scanner cron disabled; use Run once from the dashboard");
    return;
  }

  cron.schedule("* * * * *", () => {
    runScannerOnce().catch((error) => {
      console.error("scanner cron failed", error);
    });
  });
}

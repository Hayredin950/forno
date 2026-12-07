import cron from "node-cron";
import mongoose from "mongoose";
import { Ingredient } from "../models/Ingredient";
import { Admin } from "../models/Admin";
import { sendLowStockAlertEmail } from "./email.service";
import { logger } from "../lib/logger";

// Runs every 30 minutes on a long-lived server. On Vercel this is triggered by
// a daily Vercel Cron request to GET /api/cron/low-stock instead.
const LOW_STOCK_CRON = "*/30 * * * *";

/**
 * Check every ingredient whose stock has fallen below its configured
 * lowStockThreshold and email the admin(s). Returns the number of items
 * included in this alert.
 *
 * `lastAlertLevel` prevents email spam: an item only re-alerts once its stock
 * drops below the level recorded when we last emailed about it. A 0 is a real
 * alert level, so it must be compared explicitly against null.
 */
export const runLowStockCheck = async (): Promise<number> => {
  const allLow = await Ingredient.find({
    $expr: { $lt: ["$currentStock", "$lowStockThreshold"] },
  });

  const pending = allLow.filter(
    (i) => i.lastAlertLevel === null || i.currentStock < i.lastAlertLevel,
  );

  if (pending.length === 0) return 0;

  const admins = await Admin.find().select("email");
  if (admins.length === 0) {
    logger.warn("No admin emails configured — skipping low stock email");
    return 0;
  }

  const payload = pending.map((i) => ({
    name: i.name,
    currentStock: i.currentStock,
    unit: i.unit,
    lowStockThreshold: i.lowStockThreshold,
  }));

  for (const admin of admins) {
    try {
      await sendLowStockAlertEmail(admin.email, payload);
    } catch (err) {
      logger.error({ err, admin: admin.email }, "Failed to send low stock alert email");
    }
  }

  await Promise.all(
    pending.map((i) =>
      Ingredient.updateOne(
        { _id: i._id },
        { lastAlertSentAt: new Date(), lastAlertLevel: i.currentStock },
      ),
    ),
  );

  logger.info({ count: pending.length }, "Low stock alert emails sent");
  return pending.length;
};

/** Start the in-process cron scheduler for local development / self-hosting. */
export const startCronJobs = (): void => {
  if (mongoose.connection.readyState !== 1) {
    logger.warn("MongoDB not connected — cron jobs will not start");
    return;
  }

  const job = cron.schedule(LOW_STOCK_CRON, async () => {
    try {
      await runLowStockCheck();
    } catch (err) {
      logger.error({ err }, "Low stock cron job failed");
    }
  });

  logger.info({ schedule: LOW_STOCK_CRON }, "Low stock alert cron job started");
  job.start();
};

import { Router } from "express";
import { runLowStockCheck } from "../services/cron.service";
import { logger } from "../lib/logger";

const router = Router();

/**
 * GET /api/cron/low-stock
 *
 * Called once a day by Vercel Cron (see vercel.json). When CRON_SECRET is set,
 * Vercel sends `Authorization: Bearer <CRON_SECRET>` and anything else is
 * rejected, so the endpoint can't be triggered by random visitors.
 */
router.get("/cron/low-stock", async (req, res) => {
  const secret = process.env["CRON_SECRET"];
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }

  try {
    const alerted = await runLowStockCheck();
    res.json({ success: true, data: { alerted, ranAt: new Date().toISOString() } });
  } catch (err) {
    logger.error({ err }, "Low stock cron endpoint failed");
    res.status(500).json({ success: false, message: "Low stock check failed" });
  }
});

export default router;

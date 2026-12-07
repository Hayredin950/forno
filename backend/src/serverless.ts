import type { IncomingMessage, ServerResponse } from "node:http";
import app from "./app";
import { ensureDb, getDbState, isDbConnected } from "./config/db";
import { logger } from "./lib/logger";

/**
 * Vercel Function entrypoint.
 *
 * This file is bundled by `backend/build-serverless.mjs` into a single
 * self-contained ES module (api/handler.mjs). Keeping the Express app and its
 * dependencies in one bundle avoids Vercel's Node runtime trying to resolve
 * extensionless TypeScript imports at runtime.
 */
let seeded = false;

async function bootstrap(): Promise<void> {
  if (seeded) return;
  const { autoSeedIfEmpty } = await import("./services/auto-seed.service");
  await autoSeedIfEmpty();
  seeded = true;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const url = req.url ?? "/";
  const path = url.split("?")[0];

  if (path === "/api/healthz" || path === "/healthz") {
    // A fresh serverless instance has no Mongo connection yet, so try a short
    // best-effort connect before reporting; otherwise this would always say
    // "disconnected". The connection is cached, so this only costs time on the
    // first probe of an instance.
    if (!isDbConnected()) {
      try {
        await Promise.race([
          ensureDb(),
          new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 6000)),
        ]);
      } catch {
        /* reported below */
      }
    }
    const database = getDbState();
    sendJson(res, 200, {
      status: database === "connected" ? "ok" : "degraded",
      database,
      ready: database === "connected",
      seeded,
      path,
    });
    return;
  }

  if (!isDbConnected()) {
    try {
      await ensureDb();
      await bootstrap();
    } catch (err) {
      logger.error({ err }, "Database unavailable — refusing API request");
      sendJson(res, 503, {
        success: false,
        message:
          "Database is unavailable. The MongoDB connection could not be established — check MONGO_URI and Atlas network access.",
      });
      return;
    }
  } else if (!seeded) {
    try {
      await bootstrap();
    } catch (err) {
      logger.warn({ err }, "Auto-seed skipped");
      seeded = true;
    }
  }

  return (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}

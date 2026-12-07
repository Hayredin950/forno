import mongoose from "mongoose";
import { logger } from "../lib/logger";

const RETRY_DELAY_MS = 30_000;

// Fail fast instead of buffering queries for 10 seconds when the database is
// not reachable. The serverless entrypoint (api/index.ts) establishes the
// connection before handing a request to Express.
mongoose.set("bufferCommands", false);

const STATE_LABELS: Record<number, string> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

export const getDbState = (): string =>
  STATE_LABELS[mongoose.connection.readyState] ?? "unknown";

export const isDbConnected = (): boolean => mongoose.connection.readyState === 1;

let connectPromise: Promise<void> | null = null;

const connect = async (): Promise<void> => {
  const uri = process.env["MONGO_URI"];
  if (!uri) throw new Error("MONGO_URI is not set");
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 10,
    bufferCommands: false,
  });
};

/**
 * Connect if needed. Safe to call on every request: the in-flight promise is
 * shared so concurrent cold-start requests don't open duplicate connections,
 * and it is cleared on failure so the next request retries.
 */
export const ensureDb = async (): Promise<void> => {
  if (isDbConnected()) return;
  if (!connectPromise) {
    connectPromise = connect().catch((err: unknown) => {
      connectPromise = null;
      throw err;
    });
  }
  await connectPromise;
};

/**
 * Actively verify the database: connect if needed, then ping the server.
 * Used by the health endpoint so a cold instance doesn't report a stale state.
 */
export const probeDb = async (): Promise<{ ok: boolean; state: string; error?: string }> => {
  try {
    await ensureDb();
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB connection has no database handle");
    await db.admin().command({ ping: 1 });
    return { ok: true, state: getDbState() };
  } catch (err) {
    return { ok: false, state: getDbState(), error: (err as Error).message };
  }
};

/**
 * Local/self-hosted bootstrap: connect once, then keep retrying in the
 * background if the database is still provisioning. On Vercel, the function
 * entrypoint calls `ensureDb()` per request instead.
 */
export const connectDB = async (): Promise<void> => {
  if (!process.env["MONGO_URI"]) {
    logger.warn("MONGO_URI not set — no database connection");
    return;
  }

  mongoose.connection.on("connected", () => logger.info("MongoDB connected"));
  mongoose.connection.on("error", (err) => logger.error({ err }, "MongoDB error"));
  mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));

  try {
    await ensureDb();
    return;
  } catch (err) {
    logger.warn({ err }, "Failed to connect to MongoDB — retrying");
  }

  const timer = setInterval(async () => {
    try {
      await ensureDb();
      clearInterval(timer);
    } catch {
      // keep retrying
    }
  }, RETRY_DELAY_MS);
  timer.unref?.();
};

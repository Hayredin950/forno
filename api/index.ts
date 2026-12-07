// Vercel Function entrypoint.
//
// The real handler is bundled from backend/src/serverless.ts into
// api/handler.mjs by `node backend/build-serverless.mjs` during the build.
// Keeping this file as a thin wrapper lets Vercel package it as the `/api`
// function while the bundle stays self-contained.
export { default } from "./handler.mjs";

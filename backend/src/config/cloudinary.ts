import { v2 as cloudinary } from "cloudinary";

const cloudName = process.env["CLOUDINARY_CLOUD_NAME"];
const apiKey = process.env["CLOUDINARY_API_KEY"];
const apiSecret = process.env["CLOUDINARY_API_SECRET"];

/**
 * Cloudinary can be configured either with the three explicit variables or the
 * single `CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud_name>` variable.
 */
export const isCloudinaryConfigured = (): boolean =>
  Boolean(cloudName && apiKey && apiSecret) || Boolean(process.env["CLOUDINARY_URL"]);

if (cloudName && apiKey && apiSecret) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

export const getCloudinary = () => cloudinary;

/**
 * Parameters the browser needs to upload a file directly to Cloudinary.
 * The secret never leaves the server — the browser sends this signature.
 */
export const getUploadSignature = () => {
  const timestamp = Math.round(Date.now() / 1000);
  const folder = "forno";
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    apiSecret ?? process.env["CLOUDINARY_API_SECRET"] ?? "",
  );
  return { cloudName, apiKey, timestamp, folder, signature };
};

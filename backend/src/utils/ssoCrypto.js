import crypto from "crypto";
import { UnauthorizedError } from "../common/errors/appError.js";
import { env } from "../config/env.js";

const getSecretKey = () => {
  const key = env.SSO_SECRET_KEY || process.env.SSO_SECRET_KEY || "0123456789abcdef";
  if (!key || Buffer.from(key, "utf8").length !== 16) {
    throw new UnauthorizedError("SSO authentication failed: Invalid or missing SSO secret key configuration");
  }
  return key;
};

/**
 * Decrypts a Base64Url-encoded AES-128-ECB SSO token.
 * Java `Cipher.getInstance("AES")` without mode defaults to `AES/ECB/PKCS5Padding`;
 * Node.js uses `aes-128-ecb` with PKCS7 (compatible with PKCS5).
 *
 * @param {string} token - Base64Url-encoded encrypted SSO token.
 * @returns {string} Decrypted raw payload string (`username:expiry`).
 * @throws {UnauthorizedError} When the token is invalid, corrupted, or the key length is invalid.
 */
export const decryptToken = (token) => {
  try {
    const secretKey = getSecretKey();

    // Convert Base64Url to standard Base64
    let base64Token = token.replace(/-/g, "+").replace(/_/g, "/");

    // Pad the base64 string if necessary
    while (base64Token.length % 4) {
      base64Token += "=";
    }

    const decipher = crypto.createDecipheriv(
      "aes-128-ecb",
      Buffer.from(secretKey, "utf-8"),
      null // ECB mode does not use an IV
    );

    let decrypted = decipher.update(base64Token, "base64", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
  } catch (error) {
    throw new UnauthorizedError("Invalid or corrupted SSO token");
  }
};

/**
 * Encrypts a username into a Base64Url-encoded AES-128-ECB SSO token with a 5-minute expiry (for testing).
 *
 * @param {string} username - Username to encode in the token payload.
 * @returns {string} Base64Url-encoded encrypted SSO token.
 * @throws {UnauthorizedError} When the configured SSO secret key is missing or not 16 bytes.
 */
export const encryptToken = (username) => {
  const secretKey = getSecretKey();
  const expiry = Date.now() + 5 * 60 * 1000; // 5 min expiry as requested
  const raw = `${username}:${expiry}`;

  const cipher = crypto.createCipheriv(
    "aes-128-ecb",
    Buffer.from(secretKey, "utf-8"),
    null
  );

  let encrypted = cipher.update(raw, "utf8", "base64");
  encrypted += cipher.final("base64");

  // Convert standard Base64 to Base64Url
  return encrypted.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

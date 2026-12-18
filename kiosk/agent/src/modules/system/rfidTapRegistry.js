const TRUSTED_TAP_TTL_MS = 10 * 1000;
const trustedTaps = new Map();

export const recordTrustedRfidTap = (rfidUid) => {
  const now = Date.now();
  for (const [uid, expiry] of trustedTaps) {
    if (expiry <= now) trustedTaps.delete(uid);
  }
  trustedTaps.set(String(rfidUid).trim().toUpperCase(), now + TRUSTED_TAP_TTL_MS);
};

export const consumeTrustedRfidTap = (rfidUid) => {
  const uid = String(rfidUid || "").trim().toUpperCase();
  const expiry = trustedTaps.get(uid);
  trustedTaps.delete(uid);
  return Boolean(expiry && expiry > Date.now());
};

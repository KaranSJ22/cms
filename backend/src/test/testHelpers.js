import request from "supertest";
import app from "../app.js";
import { encryptToken } from "../utils/ssoCrypto.js";

/**
 * Standard seed users and default credentials.
 */
export const TEST_USERS = {
  ADMIN: { LOGINID: "admin", PASSWORD: "admin123", ROLE: "SYSADM" },
  MANAGER: { LOGINID: "mgr1", PASSWORD: "admin123", ROLE: "CNTMGR" },
  ASSISTANT: { LOGINID: "asst1", PASSWORD: "admin123", ROLE: "CTNAST" },
  STAFF: { LOGINID: "staff1", PASSWORD: "admin123", ROLE: "CNTSTF" },
  PERMANENT: { LOGINID: "P000001", ROLE: "PERM" },
  CONTRACT: { LOGINID: "C000001", PASSWORD: "admin123", ROLE: "CNT" },
  OCE: { LOGINID: "O000001", PASSWORD: "admin123", ROLE: "OCE" },
  VISITOR: { LOGINID: "vis1", PASSWORD: "admin123", ROLE: "VIS" },
};

const LEGACY_LOGIN_ALIASES = {
  perm1: "P000001",
  perm2: "P000002",
  perm3: "P000003",
  perm4: "P000004",
  perm5: "P000005",
  perm6: "P000006",
  perm7: "P000007",
  cont1: "C000001",
  cont2: "C000002",
  cont3: "C000003",
  cont4: "C000004",
  cont5: "C000005",
  oce1: "O000001",
  oce2: "O000002",
};

const isPermSsoUser = (loginId) => /^P\d{6}$/i.test(loginId);

// In-memory token cache to avoid redundant login HTTP calls in test suites
const tokenCache = new Map();

/**
 * Logs in via password (`/api/auth/login`) or SSO (`/api/auth/sso` for permanent `Pxxxxxx` employees)
 * and returns a valid JWT Bearer token string.
 * @param {string} loginId
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function getAuthToken(loginId = "P000001", password = "admin123") {
  const resolvedLoginId = LEGACY_LOGIN_ALIASES[loginId] || loginId;
  const useSso = isPermSsoUser(resolvedLoginId);
  const cacheKey = useSso ? `sso:${resolvedLoginId}` : `${resolvedLoginId}:${password}`;
  if (tokenCache.has(cacheKey)) {
    return tokenCache.get(cacheKey);
  }

  const res = useSso
    ? await request(app)
        .post("/api/auth/sso")
        .send({ token: encryptToken(resolvedLoginId) })
    : await request(app)
        .post("/api/auth/login")
        .send({ LOGINID: resolvedLoginId, PASSWORD: password });

  if (!res.body?.SUCCESS || !res.body?.DATA?.TOKEN) {
    throw new Error(
      `Failed to obtain test auth token for user '${resolvedLoginId}': ${res.body?.MESSAGE || res.status}`
    );
  }

  const token = res.body.DATA.TOKEN;
  tokenCache.set(cacheKey, token);
  return token;
}

/**
 * Returns an HTTP header object: { Authorization: "Bearer <token>" }
 * @param {string} loginId
 * @param {string} password
 * @returns {Promise<{ Authorization: string }>}
 */
export async function getAuthHeader(loginId = "P000001", password = "admin123") {
  const token = await getAuthToken(loginId, password);
  return { Authorization: `Bearer ${token}` };
}

/**
 * Calculates a future date formatted as 'YYYY-MM-DD' offset from current date.
 * @param {number} daysAhead
 * @returns {string}
 */
export function getFutureDate(daysAhead = 7) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Calculates a future ISO/MySQL datetime string offset from current date.
 * @param {number} daysAhead
 * @param {string} timeStr - default "23:59:59"
 * @returns {string}
 */
export function getFutureDateTime(daysAhead = 7, timeStr = "23:59:59") {
  const dStr = getFutureDate(daysAhead);
  return `${dStr}T${timeStr}`;
}

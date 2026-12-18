import axios from "axios";

const client = axios.create({
  baseURL: "/api/kiosk",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 12000,
});

// Counter operations include a staff bearer token. Device discovery and public logins do not.
client.interceptors.response.use(response => response, error => {
  const auth = error.config?.headers?.Authorization;
  const required = error.response?.data?.PASSWORD_CHANGE_REQUIRED === true;
  if (auth && (error.response?.status === 401 || required)) {
    window.dispatchEvent(new CustomEvent("counter:reauth", { detail: { auth, required } }));
  }
  return Promise.reject(error);
});

export const kioskApi = {
  changePassword: (token, current, next) => axios.post("/api/auth/change-password", {
    CURRENT_PASSWORD: current, NEW_PASSWORD: next,
  }, { headers: { Authorization: "Bearer " + token }, timeout: 10000 }),
  // ------------------------------------------------------------
  // 1. Self-Service Employee Operations
  // ------------------------------------------------------------
  scanSelfService: (rfidUid) => client.post("/self-service/scan", { RFIDUID: rfidUid }),
  passwordLoginSelfService: (data) => client.post("/self-service/password-login", data),
  logoutSelfService: (session) => client.post("/self-service/logout", {}, { headers: { "X-Kiosk-Customer-Session": session } }),
  getNextDayServices: (params) => client.get("/self-service/services", { params }),
  getNextDayMenu: (params, session) => client.get("/self-service/menu", { params, headers: { "X-Kiosk-Customer-Session": session } }),
  bookNextDay: (data, session) => client.post("/self-service/book", data, { headers: { "X-Kiosk-Customer-Session": session } }),
  cancelBooking: (data, session) => client.post("/self-service/cancel", data, { headers: { "X-Kiosk-Customer-Session": session } }),

  // ------------------------------------------------------------
  // 2. Staff Serving Counter Operations (/counter/*)
  // ------------------------------------------------------------
  counterLogin: (data) => client.post("/counter/login", data),
  counterResolve: (identifier, params, token) =>
    client.get(`/counter/resolve/${encodeURIComponent(identifier)}`, {
      params,
      headers: token ? { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` } : {},
    }),
  counterServe: (data, token) =>
    client.post("/counter/serve", data, {
      headers: token ? { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` } : {},
    }),
  counterCancel: (data, token) =>
    client.post("/counter/cancel", data, {
      headers: token ? { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` } : {},
    }),

  // On-Spot Surplus Food (Walk-In)
  counterWalkinCustomer: (params, token) =>
    client.get("/counter/walkin/customer", {
      params,
      headers: token ? { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` } : {},
    }),
  counterWalkinMenu: (params, token) =>
    client.get("/counter/walkin/menu", {
      params,
      headers: token ? { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` } : {},
    }),
  counterWalkinServe: (data, token) =>
    client.post("/counter/walkin/serve", data, {
      headers: token ? { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` } : {},
    }),

  // Canteen Facility Discovery
  counterGetCanteens: () => client.get("/counter/canteens"),
  counterGetTodaySlots: (params) => client.get("/counter/today-slots", { params }),

  // ------------------------------------------------------------
  // 3. Diagnostics & Heartbeat
  // ------------------------------------------------------------
  getHealth: () => client.get("/system/health"),
};

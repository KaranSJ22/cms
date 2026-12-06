import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../../app.js";
import { getAuthHeader } from "../../../test/testHelpers.js";

const CHART_ENDPOINTS = [
  {
    path: "/api/charts/booking-trend",
    numericFields: [
      "TOTAL_BOOKINGS",
      "CREATED_COUNT",
      "SERVED_COUNT",
      "NOSHOW_COUNT",
      "CANCELLED_COUNT",
      "RECOGNIZED_REVENUE",
    ],
  },
  {
    path: "/api/charts/channel-mix",
    numericFields: ["CANTEENID", "BOOKING_COUNT", "TOTAL_QTY", "TOTAL_AMOUNT"],
  },
  {
    path: "/api/charts/fulfillment-funnel",
    numericFields: ["BOOKING_COUNT", "TOTAL_ITEMS_QTY", "TOTAL_AMOUNT"],
  },
  {
    path: "/api/charts/customer-type-split",
    numericFields: ["UNIQUE_CUSTOMERS", "TOTAL_BOOKINGS", "TOTAL_QTY", "TOTAL_SPEND"],
  },
  {
    path: "/api/charts/wallet-flow",
    numericFields: ["TXN_COUNT", "TOTAL_AMOUNT"],
  },
  {
    path: "/api/charts/withdrawal-status",
    numericFields: ["REQUEST_COUNT", "TOTAL_AMOUNT"],
  },
  {
    path: "/api/charts/top-items",
    numericFields: ["MENUITEMID", "TOTAL_QTY_SOLD", "TOTAL_REVENUE"],
  },
  {
    path: "/api/charts/service-demand",
    numericFields: ["SERVICEID", "BOOKINGS", "PLATES_QTY", "REVENUE"],
  },
  {
    path: "/api/charts/peak-hours",
    numericFields: ["SERVE_HOUR", "ORDERS_SERVED", "ITEMS_SERVED"],
  },
  {
    path: "/api/charts/capacity-utilization",
    numericFields: ["DAYMENUID", "AVAILQTY", "BOOKED_QTY", "UTILIZATION_PCT"],
  },
  {
    path: "/api/charts/official-pipeline",
    numericFields: ["EVENT_COUNT", "TOTAL_ATTENDEES", "TOTAL_VALUE"],
  },
  {
    path: "/api/charts/kiosk-usage",
    numericFields: ["KIOSKID", "BOOKINGS_COUNT", "ITEMS_QTY", "TOTAL_AMOUNT"],
  },
];

describe("Charts Module: Authentication & Open Access", () => {
  it.each(CHART_ENDPOINTS)(
    "GET $path - should reject unauthenticated request with HTTP 401",
    async ({ path }) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(401);
      expect(res.body.SUCCESS).toBe(false);
    }
  );

  it.each(["admin", "mgr1", "asst1", "staff1", "perm1", "cont1", "vis1"])(
    "should allow authenticated user '%s' to query campus-wide and canteen-filtered charts",
    async (loginId) => {
      const authHeader = await getAuthHeader(loginId);

      const campusRes = await request(app)
        .get("/api/charts/booking-trend")
        .set(authHeader);

      expect(campusRes.status).toBe(200);
      expect(campusRes.body.SUCCESS).toBe(true);
      expect(Array.isArray(campusRes.body.DATA)).toBe(true);

      const canteenRes = await request(app)
        .get("/api/charts/booking-trend?canteenId=3")
        .set(authHeader);

      expect(canteenRes.status).toBe(200);
      expect(canteenRes.body.SUCCESS).toBe(true);
      expect(Array.isArray(canteenRes.body.DATA)).toBe(true);
    }
  );
});

describe("Charts Module: Query Validation", () => {
  it("should reject malformed startDate format with HTTP 400", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .get("/api/charts/booking-trend?startDate=2026/11/01")
      .set(authHeader);

    expect(res.status).toBe(400);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should reject impossible calendar date with HTTP 400", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .get("/api/charts/booking-trend?startDate=2026-02-30")
      .set(authHeader);

    expect(res.status).toBe(400);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should reject startDate later than endDate with HTTP 400", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .get("/api/charts/booking-trend?startDate=2026-11-15&endDate=2026-11-01")
      .set(authHeader);

    expect(res.status).toBe(400);
    expect(res.body.SUCCESS).toBe(false);
  });

  it("should reject negative or non-numeric canteenId with HTTP 400", async () => {
    const authHeader = await getAuthHeader("perm1");

    const negRes = await request(app)
      .get("/api/charts/channel-mix?canteenId=-1")
      .set(authHeader);
    expect(negRes.status).toBe(400);

    const textRes = await request(app)
      .get("/api/charts/channel-mix?canteenId=abc")
      .set(authHeader);
    expect(textRes.status).toBe(400);
  });

  it("should reject out-of-range limit on /api/charts/top-items with HTTP 400", async () => {
    const authHeader = await getAuthHeader("perm1");

    const zeroRes = await request(app)
      .get("/api/charts/top-items?limit=0")
      .set(authHeader);
    expect(zeroRes.status).toBe(400);

    const overRes = await request(app)
      .get("/api/charts/top-items?limit=101")
      .set(authHeader);
    expect(overRes.status).toBe(400);
  });
});

describe("Charts Module: All 12 Endpoints & Numeric Coercion", () => {
  it.each(CHART_ENDPOINTS)(
    "GET $path - should return 200 with array DATA and numeric aggregates",
    async ({ path, numericFields }) => {
      const authHeader = await getAuthHeader("perm1");

      const res = await request(app)
        .get(`${path}?startDate=2025-01-01&endDate=2026-12-31&canteenId=1`)
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(res.body.SUCCESS).toBe(true);
      expect(Array.isArray(res.body.DATA)).toBe(true);

      for (const row of res.body.DATA) {
        for (const field of numericFields) {
          if (row[field] !== undefined && row[field] !== null) {
            expect(typeof row[field]).toBe("number");
            expect(Number.isNaN(row[field])).toBe(false);
          }
        }
      }
    }
  );

  it("GET /api/charts/top-items - should respect limit parameter", async () => {
    const authHeader = await getAuthHeader("perm1");

    const res = await request(app)
      .get("/api/charts/top-items?startDate=2025-01-01&endDate=2026-12-31&limit=3")
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.SUCCESS).toBe(true);
    expect(Array.isArray(res.body.DATA)).toBe(true);
    expect(res.body.DATA.length).toBeLessThanOrEqual(3);
  });
});

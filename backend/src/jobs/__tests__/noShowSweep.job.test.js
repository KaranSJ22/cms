import { describe, it, expect, vi, beforeEach } from "vitest";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import jwt from "jsonwebtoken";
import request from "supertest";

dayjs.extend(utc);
dayjs.extend(timezone);

const mockRunNoShowBatch = vi.fn();

vi.mock("../../modules/booking/booking.repository.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    runNoShowBatch: (...args) => mockRunNoShowBatch(...args),
  };
});

import app from "../../app.js";
import { env } from "../../config/env.js";
import {
  getTodayIST,
  getYesterdayIST,
  getTomorrowIST,
  TIMEZONE_IST,
} from "../../utils/dateTime.js";
import { runEndOfDayNoShowSweep } from "../../modules/booking/booking.service.js";
import {
  parseSweepTimeIST,
  evaluateNoShowSchedule,
  executeNoShowSweep,
  resetNoShowSweepState,
} from "../noShowSweep.job.js";

const makeAuthHeader = (claims = {}) => {
  const token = jwt.sign(
    {
      USERID: 1,
      LOGINID: "testuser",
      SYSTEMROLES: [],
      CANTEENROLES: [],
      ...claims,
    },
    env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  return { Authorization: `Bearer ${token}` };
};

describe("End-of-Day No-Show Sweep Job & Endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetNoShowSweepState();
  });

  it("parses valid HH:MM IST schedule times and falls back to 00:15 for invalid values", () => {
    expect(parseSweepTimeIST("00:15")).toEqual({ hour: 0, minute: 15 });
    expect(parseSweepTimeIST("23:55")).toEqual({ hour: 23, minute: 55 });
    expect(parseSweepTimeIST("25:99")).toEqual({ hour: 0, minute: 15 });
    expect(parseSweepTimeIST("invalid")).toEqual({ hour: 0, minute: 15 });
  });

  it("evaluates post-midnight schedules (00:15 IST) against yesterday IST", () => {
    const beforeTrigger = dayjs.tz("2026-12-17 00:10:00", TIMEZONE_IST);
    expect(
      evaluateNoShowSchedule({ nowIst: beforeTrigger, scheduleTimeStr: "00:15", lastSweptDate: null })
    ).toEqual({ due: false, cutoffDate: "2026-12-16" });

    const atTrigger = dayjs.tz("2026-12-17 00:15:00", TIMEZONE_IST);
    expect(
      evaluateNoShowSchedule({ nowIst: atTrigger, scheduleTimeStr: "00:15", lastSweptDate: null })
    ).toEqual({ due: true, cutoffDate: "2026-12-16" });

    expect(
      evaluateNoShowSchedule({ nowIst: atTrigger, scheduleTimeStr: "00:15", lastSweptDate: "2026-12-16" })
    ).toEqual({ due: false, cutoffDate: "2026-12-16" });
  });

  it("evaluates late-night schedules (23:55 IST) against today IST", () => {
    const beforeTrigger = dayjs.tz("2026-12-17 23:50:00", TIMEZONE_IST);
    expect(
      evaluateNoShowSchedule({ nowIst: beforeTrigger, scheduleTimeStr: "23:55", lastSweptDate: null })
    ).toEqual({ due: false, cutoffDate: "2026-12-17" });

    const atTrigger = dayjs.tz("2026-12-17 23:55:00", TIMEZONE_IST);
    expect(
      evaluateNoShowSchedule({ nowIst: atTrigger, scheduleTimeStr: "23:55", lastSweptDate: null })
    ).toEqual({ due: true, cutoffDate: "2026-12-17" });
  });

  it("defaults runEndOfDayNoShowSweep to yesterday IST and rejects future dates", async () => {
    mockRunNoShowBatch.mockResolvedValueOnce({ PROCESSED_COUNT: 4 });
    const result = await runEndOfDayNoShowSweep();

    expect(result).toEqual({
      CUTOFF_DATE: getYesterdayIST(),
      PROCESSED_COUNT: 4,
    });
    expect(mockRunNoShowBatch).toHaveBeenCalledWith({
      PSERVICEDATE: getYesterdayIST(),
      PSERVICEID: null,
      PCHANGEDBY: env.NOSHOW_SWEEP_USER_ID,
    });

    await expect(
      runEndOfDayNoShowSweep({ cutoffDate: getTomorrowIST() })
    ).rejects.toThrow("Batch no-show sweep cannot run for a future date");
  });

  it("records lastSweptDate on successful executeNoShowSweep and suppresses duplicate tick", async () => {
    mockRunNoShowBatch.mockResolvedValueOnce({ PROCESSED_COUNT: 2 });
    const summary = await executeNoShowSweep({ cutoffDate: "2026-12-16", trigger: "scheduled" });
    expect(summary).toEqual({ CUTOFF_DATE: "2026-12-16", PROCESSED_COUNT: 2 });

    const nextEval = evaluateNoShowSchedule({
      nowIst: dayjs.tz("2026-12-17 00:20:00", TIMEZONE_IST),
      scheduleTimeStr: "00:15",
    });
    expect(nextEval.due).toBe(false);
  });

  it("enforces auth, SYSADM RBAC, and date validation on POST /api/bookings/no-show-sweep", async () => {
    const unauth = await request(app).post("/api/bookings/no-show-sweep").send({});
    expect(unauth.status).toBe(401);

    const mgrAuth = makeAuthHeader({
      USERID: 2,
      SYSTEMROLES: [],
      CANTEENROLES: [{ CANTEENID: 1, ROLECODE: "CNTMGR" }],
    });
    const forbidden = await request(app)
      .post("/api/bookings/no-show-sweep")
      .set(mgrAuth)
      .send({});
    expect(forbidden.status).toBe(403);

    const sysAuth = makeAuthHeader({
      USERID: 1,
      SYSTEMROLES: ["SYSADM"],
    });

    const futureRes = await request(app)
      .post("/api/bookings/no-show-sweep")
      .set(sysAuth)
      .send({ PSERVICEDATE: getTomorrowIST() });
    expect(futureRes.status).toBe(400);

    mockRunNoShowBatch.mockResolvedValueOnce({ PROCESSED_COUNT: 7 });
    const okRes = await request(app)
      .post("/api/bookings/no-show-sweep")
      .set(sysAuth)
      .send({ PSERVICEDATE: getTodayIST(), PSERVICEID: 2 });

    expect(okRes.status).toBe(200);
    expect(okRes.body.SUCCESS).toBe(true);
    expect(okRes.body.DATA).toEqual({
      CUTOFF_DATE: getTodayIST(),
      PROCESSED_COUNT: 7,
    });
    expect(mockRunNoShowBatch).toHaveBeenCalledWith({
      PSERVICEDATE: getTodayIST(),
      PSERVICEID: 2,
      PCHANGEDBY: 1,
    });
  });
});

import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { createMockPortal } from "./portal.js";
import authRoutes from "../src/modules/auth/auth.routes.js";
import { authenticate } from "../src/middlewares/auth.middleware.js";
import { errorHandler } from "../src/middlewares/error.middleware.js";
import * as auth from "../src/modules/auth/auth.repository.js";
import { getCanteens } from "../src/modules/canteen/canteen.repository.js";

vi.mock("../src/utils/logger.js", () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));
vi.mock("../src/modules/auth/auth.repository.js", () => ({
  checkEmployeeEligibility: vi.fn(),
  findLoginInfoByLoginId: vi.fn(),
  registerPermEmployee: vi.fn(),
}));
vi.mock("../src/modules/canteen/canteen.repository.js", () => ({ getCanteens: vi.fn() }));

const portal = createMockPortal();
const cms = express();
cms.use(express.json());
cms.use("/api/auth", authRoutes);
cms.get("/api/me", authenticate, (req, res) => res.json(req.user));
cms.use(errorHandler);

const signIn = (LOGINID, PASSWORD = "DemoOnly!") =>
  request(portal).post("/login")
    .set("Host", "localhost:5174")
    .set("Origin", "http://localhost:5174")
    .type("form").send({ LOGINID, PASSWORD });

async function exchange(id) {
  const redirect = await signIn(id).expect(303);
  const url = new URL(redirect.headers.location);
  expect(url.origin + url.pathname).toBe("http://localhost:5173/sso/callback");
  return request(cms).post("/api/auth/sso").send({ token: url.searchParams.get("token") });
}

function account(LOGINID) {
  return {
    USER: { LOGINID, USERID: 21, AUTHPROV: "SSO", CTYPECODE: "PRM", CUSTOMERID: 12, DEFAULTCANTEENID: 2 },
    CONSUMERROLES: [],
    CANTEENROLES: [],
  };
}

describe("Mock portal to CMS", () => {
  it("rejects a wrong demo password or a login outside the sample list", async () => {
    await signIn("P000001", "incorrect").expect(401);
    await signIn("P999999").expect(401);
  });

  it("rejects cross-origin form posts", async () => {
    await signIn("P000001").set("Origin", "http://localhost:9999").expect(403);
  });

  it("returns an existing employee's session", async () => {
    auth.checkEmployeeEligibility.mockResolvedValueOnce({ STATUS: "REGISTERED", EMPLOYEECODE: "P000001" });
    auth.findLoginInfoByLoginId.mockResolvedValueOnce(account("P000001"));
    const res = await exchange("P000001");
    expect(res.status).toBe(200);
    expect(res.body.DATA.USER.LOGINID).toBe("P000001");
    expect(res.body.DATA.TOKEN).toBeTruthy();
  });

  it("rejects employees outside the HR view", async () => {
    auth.checkEmployeeEligibility.mockResolvedValueOnce({ STATUS: "NOT_ELIGIBLE" });
    expect((await exchange("C000001")).status).toBe(401);
  });

  it("keeps the user unregistered if no active canteens exist, and rejects expired registration", async () => {
    auth.checkEmployeeEligibility.mockResolvedValueOnce({ STATUS: "UNREGISTERED", EMPLOYEECODE: "P000008" });
    getCanteens.mockResolvedValueOnce([{ STATUSID: 11, CANTEENID: 1 }]);
    const res = await exchange("P000008");
    expect(res.body.DATA.CANTEENS).toEqual([]);
    expect(res.body.DATA.TOKEN).toBeUndefined();
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 16 * 60 * 1000);
    try {
      await request(cms).post("/api/auth/register")
        .send({ REGISTRATION_TOKEN: res.body.DATA.REGISTRATION_TOKEN, DEFAULTCANTEENID: 1 }).expect(401);
      expect(auth.registerPermEmployee).not.toHaveBeenCalled();
    } finally {
      clock.mockRestore();
    }
  });

  it("provides only active choices, then exchanges a registration token for a session", async () => {
    auth.checkEmployeeEligibility.mockResolvedValueOnce({ STATUS: "UNREGISTERED", EMPLOYEECODE: "P000008" });
    getCanteens.mockResolvedValueOnce([
      { CANTEENID: 1, CANTEENNAME: "Closed", STATUSID: 20 },
      { CANTEENID: 2, CANTEENNAME: "Open", CENTERNAME: "HQ", STATUSID: 10 },
    ]);
    const res = await exchange("P000008");
    const data = res.body.DATA;
    expect(data.REGISTRATION_REQUIRED).toBe(true);
    expect(data.TOKEN).toBeUndefined();
    expect(data.CANTEENS).toEqual([{ CANTEENID: 2, CANTEENNAME: "Open", CENTERNAME: "HQ" }]);
    await request(cms).get("/api/me").auth(data.REGISTRATION_TOKEN, { type: "bearer" }).expect(401);

    auth.findLoginInfoByLoginId.mockResolvedValueOnce(account("P000008"));
    const registration = await request(cms).post("/api/auth/register")
      .send({ REGISTRATION_TOKEN: data.REGISTRATION_TOKEN, DEFAULTCANTEENID: 2 }).expect(201);
    expect(auth.registerPermEmployee).toHaveBeenCalledWith({ empCode: "P000008", defaultCanteenId: 2, createdBy: null });
    const session = registration.body.DATA;
    expect(session.USER.DEFAULTCANTEENID).toBe(2);
    await request(cms).get("/api/me").auth(session.TOKEN, { type: "bearer" }).expect(200);
    await request(cms).post("/api/auth/register")
      .send({ REGISTRATION_TOKEN: session.TOKEN, DEFAULTCANTEENID: 2 }).expect(401);
  });
});

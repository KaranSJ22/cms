import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import pino from "pino";
import { Writable } from "stream";
import { createRequestLogger } from "../requestLogger.middleware.js";

const createMemoryLogger = () => {
  const lines = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString("utf8").trim());
      callback();
    },
  });
  const testLogger = pino({ level: "info" }, stream);
  return { testLogger, lines };
};

const countOccurrences = (text, substring) =>
  text.split(substring).length - 1;

describe("requestLogger Middleware", () => {
  it("logs CLIENT_IP and context fields only once even when req.user, req.kiosk, and req.body are populated after middleware runs", async () => {
    const { testLogger, lines } = createMemoryLogger();
    const app = express();

    app.use(createRequestLogger(testLogger));
    app.use(express.json());
    app.use((req, _res, next) => {
      req.kiosk = { kioskId: 7, deviceCode: "KSK-01", canteenId: 2 };
      req.user = { USERID: 42, CUSTOMERID: 9, LOGINID: "mgr1" };
      next();
    });
    app.post("/test", (_req, res) => {
      res.status(200).json({ ok: true });
    });

    await request(app)
      .post("/test")
      .set("X-Forwarded-For", "10.20.30.40, 172.16.0.1")
      .send({ LOGINID: "mgr1" })
      .expect(200);

    expect(lines).toHaveLength(1);
    const rawLine = lines[0];

    expect(countOccurrences(rawLine, '"CLIENT_IP":')).toBe(1);
    expect(countOccurrences(rawLine, '"CORRELATION_ID":')).toBe(1);
    expect(countOccurrences(rawLine, '"USERID":')).toBe(1);
    expect(countOccurrences(rawLine, '"CUSTOMER_ID":')).toBe(1);
    expect(countOccurrences(rawLine, '"LOGINID":')).toBe(1);
    expect(countOccurrences(rawLine, '"KIOSK_ID":')).toBe(1);
    expect(countOccurrences(rawLine, '"DEVICE_CODE":')).toBe(1);
    expect(countOccurrences(rawLine, '"CANTEEN_ID":')).toBe(1);

    const parsed = JSON.parse(rawLine);
    expect(parsed.CLIENT_IP).toBe("10.20.30.40");
    expect(parsed.USERID).toBe(42);
    expect(parsed.CUSTOMER_ID).toBe(9);
    expect(parsed.LOGINID).toBe("mgr1");
    expect(parsed.KIOSK_ID).toBe(7);
    expect(parsed.DEVICE_CODE).toBe("KSK-01");
    expect(parsed.CANTEEN_ID).toBe(2);
  });

  it("logs CLIENT_IP only once on 500 error responses", async () => {
    const { testLogger, lines } = createMemoryLogger();
    const app = express();

    app.use(createRequestLogger(testLogger));
    app.use((req, _res, next) => {
      req.user = { USERID: 5, CUSTOMERID: null, LOGINID: "staff1" };
      next();
    });
    app.get("/boom", (_req, res) => {
      res.err = new Error("Boom");
      res.status(500).json({ error: "Boom" });
    });

    await request(app)
      .get("/boom")
      .set("X-Forwarded-For", "::ffff:192.168.1.55")
      .expect(500);

    expect(lines).toHaveLength(1);
    const rawLine = lines[0];

    expect(countOccurrences(rawLine, '"CLIENT_IP":')).toBe(1);
    expect(countOccurrences(rawLine, '"CORRELATION_ID":')).toBe(1);
    expect(countOccurrences(rawLine, '"USERID":')).toBe(1);

    const parsed = JSON.parse(rawLine);
    expect(parsed.CLIENT_IP).toBe("192.168.1.55");
    expect(parsed.USERID).toBe(5);
    expect(parsed.LOGINID).toBe("staff1");
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import * as mysqlAdapter from "../adapters/mysql.adapter.js";
import * as sybaseAdapter from "../adapters/sybase.adapter.js";
import { BadRequestError, DatabaseError } from "../../common/errors/appError.js";

describe("Centralized DB Gateway Adapters", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("MySQL Adapter", () => {
    it("unwraps result sets and strips trailing OkPacket", async () => {
      const mockExecutor = {
        query: vi.fn().mockResolvedValue([
          [
            [{ BOOKID: 10, BOOKNO: "PB-10" }],
            [{ BOOKITEMID: 1, QTY: 2 }],
            { affectedRows: 0 },
          ],
          undefined,
        ]),
      };

      const res = await mysqlAdapter.callSP("CMSGETBOOK", [10, undefined], mockExecutor);

      expect(mockExecutor.query).toHaveBeenCalledWith("CALL CMSGETBOOK(?, ?)", [10, null]);
      expect(res.firstRow).toEqual({ BOOKID: 10, BOOKNO: "PB-10" });
      expect(res.firstSet).toEqual([{ BOOKID: 10, BOOKNO: "PB-10" }]);
      expect(res.allSets).toEqual([
        [{ BOOKID: 10, BOOKNO: "PB-10" }],
        [{ BOOKITEMID: 1, QTY: 2 }],
      ]);
    });

    it("handles write procedures returning only an OkPacket", async () => {
      const mockExecutor = {
        query: vi.fn().mockResolvedValue([{ affectedRows: 1 }, undefined]),
      };

      const res = await mysqlAdapter.callSP("CMSAPPROVEDMENU", [5, 2, "OK"], mockExecutor);

      expect(res.firstRow).toBeNull();
      expect(res.firstSet).toEqual([]);
      expect(res.allSets).toEqual([]);
    });

    it("rejects invalid stored procedure names", async () => {
      await expect(mysqlAdapter.callSP("CMSGETBOOK; DROP TABLE X", [])).rejects.toThrow(
        DatabaseError
      );
    });

    it("reuses a single connection in withConnection and avoids extra checkout on nested call", async () => {
      const release = vi.fn();
      const query = vi.fn().mockResolvedValue([[[{ ID: 1 }]], undefined]);
      vi.spyOn(mysqlAdapter.pool, "getConnection").mockResolvedValue({ query, release });

      const result = await mysqlAdapter.withConnection(async (scope) => {
        const a = await scope.callSP("CMSPROC1", [1]);
        const b = await mysqlAdapter.withConnection(
          async (inner) => inner.callSP("CMSPROC2", [2]),
          scope
        );
        return { a: a.firstRow, b: b.firstRow };
      });

      expect(mysqlAdapter.pool.getConnection).toHaveBeenCalledTimes(1);
      expect(release).toHaveBeenCalledTimes(1);
      expect(query).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ a: { ID: 1 }, b: { ID: 1 } });
    });

    it("commits on success and rolls back on error in withTransaction", async () => {
      const release = vi.fn();
      const beginTransaction = vi.fn().mockResolvedValue(undefined);
      const commit = vi.fn().mockResolvedValue(undefined);
      const rollback = vi.fn().mockResolvedValue(undefined);
      const query = vi.fn().mockResolvedValue([[[{ OK: 1 }]], undefined]);

      vi.spyOn(mysqlAdapter.pool, "getConnection").mockResolvedValue({
        beginTransaction,
        commit,
        rollback,
        query,
        release,
      });

      await mysqlAdapter.withTransaction(async ({ callSP }) => {
        await callSP("CMSWRITE", [1]);
      });
      expect(commit).toHaveBeenCalledTimes(1);
      expect(rollback).not.toHaveBeenCalled();

      await expect(
        mysqlAdapter.withTransaction(async () => {
          throw new BadRequestError("Rule violation");
        })
      ).rejects.toThrow(BadRequestError);
      expect(rollback).toHaveBeenCalledTimes(1);
      expect(release).toHaveBeenCalledTimes(2);
    });
  });

  describe("Sybase Adapter", () => {
    it("executes parameterized {CALL dbo.<sp>(...)} for short params and normalizes shape", async () => {
      const mockConn = {
        query: vi.fn().mockResolvedValue([{ CANTEENID: 1, CANTEENNAME: "Canteen A" }]),
      };

      const res = await sybaseAdapter.callSP("CMSGETCANTEEN", [1, true, undefined], mockConn);

      expect(mockConn.query).toHaveBeenCalledWith("{CALL dbo.CMSGETCANTEEN(?, ?, ?)}", [
        1,
        1,
        null,
      ]);
      expect(res.firstRow).toEqual({ CANTEENID: 1, CANTEENNAME: "Canteen A" });
      expect(res.firstSet).toEqual([{ CANTEENID: 1, CANTEENNAME: "Canteen A" }]);
      expect(res.allSets).toEqual([[{ CANTEENID: 1, CANTEENNAME: "Canteen A" }]]);
    });

    it("uses escaped EXEC literal fallback when string parameter exceeds 255 bytes", async () => {
      const mockConn = {
        query: vi.fn().mockResolvedValue([{ BOOKID: 99 }]),
      };
      const bigJson = JSON.stringify(
        Array.from({ length: 15 }, (_, idx) => ({ DAYMENUID: idx + 1, QTY: 1, NOTE: "A's" }))
      );

      const res = await sybaseAdapter.callSP("CMSADDBOOK", ["PB", 1, 2, "2026-12-20", bigJson], mockConn);

      expect(mockConn.query).toHaveBeenCalledTimes(1);
      const [sqlArg] = mockConn.query.mock.calls[0];
      expect(sqlArg).toMatch(/^EXEC dbo\.CMSADDBOOK 'PB', 1, 2, '2026-12-20', '/);
      expect(sqlArg).toContain("A''s");
      expect(res.firstRow).toEqual({ BOOKID: 99 });
    });

    it("rejects NUL bytes in large literal parameters", async () => {
      const mockConn = { query: vi.fn() };
      const evilPayload = `${"x".repeat(260)}\0DROP`;

      await expect(
        sybaseAdapter.callSP("CMSADDBOOK", [evilPayload], mockConn)
      ).rejects.toThrow(BadRequestError);
      expect(mockConn.query).not.toHaveBeenCalled();
    });

    it("maps Sybase RAISERROR (native code >= 20000 or SQLSTATE 45000) to BadRequestError", async () => {
      const mockConn = {
        query: vi.fn().mockRejectedValue({
          message: "ODBC error",
          odbcErrors: [{ state: "ZZZZZ", code: 20523, message: "Booking cannot be served" }],
        }),
      };

      await expect(
        sybaseAdapter.callSP("CMSSERVEBOOK", [1, 2, null], mockConn)
      ).rejects.toThrow(BadRequestError);
    });

    it("reuses provided connection scope in withConnection", async () => {
      const mockConn = {
        query: vi.fn().mockResolvedValue([{ OK: 1 }]),
      };

      const res = await sybaseAdapter.withConnection(async ({ callSP }) => {
        const out = await callSP("CMSPING", []);
        return out.firstRow;
      }, mockConn);

      expect(res).toEqual({ OK: 1 });
      expect(mockConn.query).toHaveBeenCalledWith("{CALL dbo.CMSPING()}", []);
    });
  });
});

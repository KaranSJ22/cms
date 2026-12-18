import { describe, it, expect, vi, beforeEach } from "vitest";
import { WalkinService } from "../walkin.service.js";
import * as WalkinRepository from "../walkin.repository.js";
import { WalkinController } from "../walkin.controller.js";
import { counterWalkinCustomerController } from "../../kiosk/kiosk.controller.js";
import { BadRequestError } from "../../../common/errors/appError.js";

describe("Walkin employeeLookup status handling", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("throws BadRequestError when employee is unregistered in CMS_VEMP", async () => {
    vi.spyOn(WalkinRepository, "employeeLookup").mockResolvedValue({
      LOOKUP_STATUS: "NOT_REGISTERED",
    });

    await expect(WalkinService.employeeLookup("P000099")).rejects.toThrow(
      new BadRequestError("Not registered, log in to the portal once")
    );
  });

  it("throws BadRequestError when contract employee is expired", async () => {
    vi.spyOn(WalkinRepository, "employeeLookup").mockResolvedValue({
      LOOKUP_STATUS: "CONTRACT_EXPIRED",
    });

    await expect(WalkinService.employeeLookup("C000001")).rejects.toThrow(
      new BadRequestError("Contract expired")
    );
  });

  it("forwards BadRequestError from repository in WalkinController.employeeLookup", async () => {
    vi.spyOn(WalkinRepository, "employeeLookup").mockRejectedValue(
      new BadRequestError("Not registered, log in to the portal once")
    );

    const next = vi.fn();
    WalkinController.employeeLookup(
      { validated: { query: { query: "P000099" } } },
      { status: vi.fn().mockReturnThis(), json: vi.fn() },
      next
    );

    await vi.waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(next.mock.calls[0][0]).toBeInstanceOf(BadRequestError);
    expect(next.mock.calls[0][0].message).toBe("Not registered, log in to the portal once");
  });

  it("forwards BadRequestError in counterWalkinCustomerController without falling through to visitorLookup", async () => {
    vi.spyOn(WalkinRepository, "employeeLookup").mockRejectedValue(
      new BadRequestError("Contract expired")
    );
    const visitorSpy = vi.spyOn(WalkinService, "visitorLookup");

    const next = vi.fn();
    await counterWalkinCustomerController(
      { query: { query: "C000001" } },
      { status: vi.fn().mockReturnThis(), json: vi.fn() },
      next
    );

    expect(visitorSpy).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(BadRequestError);
    expect(next.mock.calls[0][0].message).toBe("Contract expired");
  });
});

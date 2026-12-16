import { mock, test } from "node:test";
import assert from "node:assert/strict";

const post = mock.fn();
const get = mock.fn();
const write = mock.fn();
const mockDependency = (path, {exports}) => mock.module(path, Number(process.versions.node.split(".")[0]) < 25 ? {namedExports:exports} : {exports});
mockDependency("../src/modules/sync/sync.client.js", { exports: { centralClient: { get, post } } });
mockDependency("../src/config/env.js", { exports: { env: { CANTEEN_ID: 1 } } });
mockDependency("../src/utils/logger.js", { exports: { logger: { warn() {} } } });
mockDependency("../src/modules/serving/serving.repository.js", { exports: {
  markBookingServedLocally: write, queueServingOutboxEvent: write,
  markBookingCancelledLocally: write, queueWalkinOutboxEvent: write,
} });
const service = await import("../src/modules/serving/serving.service.js");
const token = "Bearer sample-session";
const passwords = { CURRENT_PASSWORD: "sample", NEW_PASSWORD: "different" };

for (const status of [401, 403]) {
  test("central " + status + " cannot trigger a local transaction", async () => {
    const denied = async () => { throw { response: { status, data: { PASSWORD_CHANGE_REQUIRED: status === 403 } } }; };
    post.mock.mockImplementation(denied);
    get.mock.mockImplementation(denied);
    const expected = { statusCode: status, passwordChangeRequired: status === 403 };
    await assert.rejects(service.staffLogin("staff", "sample"), expected);
    await assert.rejects(service.changeStaffPassword(token, passwords), expected);
    await assert.rejects(service.resolveServingBooking("book", 1, 1, 1, token), expected);
    await assert.rejects(service.serveBooking(9, 1, token, 4), expected);
    await assert.rejects(service.cancelCounterBooking(9, "cancel", token, 4), expected);
    await assert.rejects(service.lookupWalkinCustomer("ABC", token), expected);
    await assert.rejects(service.getWalkinMenu(1, "CNT", token), expected);
    await assert.rejects(service.serveWalkinOrder({
      customerId: 2, serviceId: 1, items: [{ dayMenuId: 3 }],
    }, token, 4), expected);
    assert.equal(write.mock.callCount(), 0);
  });
}

test("password changes require the staff token and a live connection", async () => {
  await assert.rejects(service.changeStaffPassword(null, passwords), { statusCode: 401 });
  post.mock.mockImplementation(async () => { throw new Error("offline"); });
  await assert.rejects(service.changeStaffPassword(token, passwords), { statusCode: 503 });
  assert.equal(write.mock.callCount(), 0);
  post.mock.mockImplementation(async (url, body, config) => {
    assert.equal(url, "/auth/change-password");
    assert.deepEqual(body, passwords);
    assert.equal(config.headers.Authorization, token);
    return { data: { DATA: { TOKEN: "refreshed" } } };
  });
  assert.equal(await service.changeStaffPassword(token, passwords), undefined);
});

test("staff logins relay the restriction flag for password and badge", async () => {
  post.mock.mockImplementation(async () => ({ data: { DATA: { token, user: {}, mustChangePwd: true } } }));
  assert.equal((await service.staffLogin("staff", "sample")).mustChangePwd, true);
  assert.equal((await service.staffLogin(null, null, "badge")).mustChangePwd, true);
});

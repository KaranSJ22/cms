import { getDb } from "../../db/sqlite.js";
import { BadRequestError } from "../../common/errors/appError.js";

export function checkCachedEligibility(customerId, serviceDate, startTime) {
  const now = new Date(Date.now() + 330 * 60000).toISOString();
  const instant = now.slice(0, 10).replaceAll("-", "") + now.slice(11, 19);
  const service = serviceDate ? serviceDate.replaceAll("-", "") + (startTime.length === 5 ? startTime + ":00" : startTime.slice(0, 8)) : instant;
  const row = getDb().prepare("SELECT valid_from, valid_until FROM cached_eligibility WHERE customer_id=?").get(customerId);
  if (!row || instant < row.valid_from || instant > row.valid_until || service < row.valid_from || service > row.valid_until) {
    throw new BadRequestError("Connect to CMS to verify eligibility for this service.");
  }
}

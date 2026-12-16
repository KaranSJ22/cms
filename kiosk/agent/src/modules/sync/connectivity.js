import { AppError } from "../../common/errors/appError.js";

export function requireConnectivityFailure(err) {
  if (err instanceof AppError) throw err;
  const { status, data } = err.response || {};
  if (!status) {
    if (
      err.request ||
      err.code ||
      err.cause?.code ||
      err.name === "AbortError" ||
      err.name === "TimeoutError" ||
      /offline|timeout|fetch failed/i.test(err.message)
    ) {
      return;
    }
    throw err;
  }
  if ([502, 503, 504].includes(status)) return;
  const failure = new AppError(data?.MESSAGE || data?.message || "CMS rejected the request", status);
  failure.passwordChangeRequired = data?.PASSWORD_CHANGE_REQUIRED === true;
  throw failure;
}

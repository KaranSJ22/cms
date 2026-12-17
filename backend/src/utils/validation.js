import { z } from "zod";

export const DECIMAL_10_2_MAX = 99999999.99;
export const DECIMAL_12_2_MAX = 9999999999.99;

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/;
export const DATETIME_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export const isValidCalendarDate = (val) => {
  if (!DATE_REGEX.test(val)) return false;
  const parsed = new Date(`${val}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
};

export const isValidCalendarDateTime = (val) => {
  if (!DATETIME_REGEX.test(val)) return false;
  if (!isValidCalendarDate(val.slice(0, 10))) return false;
  const normalized = val.includes(" ") && !val.includes("T") ? val.replace(" ", "T") : val;
  return !Number.isNaN(Date.parse(normalized));
};

export const parseComparableTimestamp = (val) => {
  const normalized = val.includes(" ") && !val.includes("T") ? val.replace(" ", "T") : val;
  return Date.parse(normalized);
};

export const normalizeTimeHHMMSS = (val) => {
  if (typeof val !== "string") return "";
  const trimmed = val.trim();
  return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
};

export const isEndTimeAfterStartTime = (startTime, endTime) =>
  normalizeTimeHHMMSS(endTime) > normalizeTimeHHMMSS(startTime);

export const calendarDateSchema = (message = "Date must be in YYYY-MM-DD format") =>
  z
    .string()
    .trim()
    .regex(DATE_REGEX, message)
    .refine(isValidCalendarDate, "Invalid calendar date");

export const calendarDateTimeSchema = (message = "Invalid date/time format") =>
  z
    .string()
    .trim()
    .regex(DATETIME_REGEX, message)
    .refine(isValidCalendarDateTime, "Invalid calendar date or time");

export const timeStringSchema = (message = "Invalid time format (HH:MM or HH:MM:SS)") =>
  z.string().trim().regex(TIME_REGEX, message);

export const tinyintFlagSchema = z.coerce
  .number()
  .int()
  .refine((value) => value === 0 || value === 1, "Value must be 0 or 1");

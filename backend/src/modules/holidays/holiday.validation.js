import { z } from "zod";
import { calendarDateSchema, tinyintFlagSchema } from "../../utils/validation.js";

const holidayDateSchema = calendarDateSchema("Invalid date format (YYYY-MM-DD)");

export const addHolidaySchema = z.object({
  body: z.object({
    PHOLIDAYDATE: holidayDateSchema,
    PHOLIDAYNAME: z.string().trim().min(1).max(100),
    PHOLIDAYTYPE: z.string().trim().min(1).max(20).default("NATIONAL"),
    PISRECURRING: tinyintFlagSchema.default(0),
  }),
});

export const updateHolidaySchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Holiday ID must be a positive integer"),
  }),
  body: z.object({
    PHOLIDAYDATE: holidayDateSchema,
    PHOLIDAYNAME: z.string().trim().min(1).max(100),
    PHOLIDAYTYPE: z.string().trim().min(1).max(20).default("NATIONAL"),
    PISRECURRING: tinyintFlagSchema.default(0),
    PSTATUSCODE: z.enum(["ACT", "DIS"]).default("ACT"),
  }),
});

export const getHolidaySchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Holiday ID must be a positive integer"),
  }),
});

export const listHolidaysSchema = z.object({
  query: z.object({
    year: z.coerce.number().int().positive().optional(),
  }),
});

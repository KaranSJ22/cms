import { z } from "zod";
import { getTodayIST } from "../../utils/dateTime.js";
import {
  calendarDateSchema,
  calendarDateTimeSchema,
  isEndTimeAfterStartTime,
  parseComparableTimestamp,
  timeStringSchema,
  tinyintFlagSchema,
} from "../../utils/validation.js";

const dateTimeSchema = calendarDateTimeSchema("Invalid ISO datetime");
const dateSchema = calendarDateSchema("Invalid date format");
const booleanFlagSchema = tinyintFlagSchema;

export const daySlotParamSchema = z.object({
  params: z.object({
    daySlotId: z.coerce.number().int().positive("Day Slot ID must be a positive integer"),
  }),
});
export const dayMenuIdSchema = daySlotParamSchema;

export const replaceDayMenuSchema = z.object({
  params: z.object({
    daySlotId: z.coerce.number().int().positive("Day Slot ID must be a positive integer"),
  }),
  body: z.object({
    ITEMSJSON: z.array(
      z.object({
        MENUITEMID: z.coerce.number().int().positive(),
        ISBASE: booleanFlagSchema,
        ISSPECIAL: booleanFlagSchema,
        ISPREBOOK: booleanFlagSchema,
        ISKIOSK: booleanFlagSchema,
        AVAILQTY: z.coerce.number().int().min(0, "AVAILQTY cannot be negative").nullable().optional(),
        MAXQTY: z.coerce.number().int().min(1, "MAXQTY must be at least 1"),
        BOOKUNTIL: dateTimeSchema,
        CANCELUNTIL: dateTimeSchema,
        REMARKS: z.string().trim().max(255).nullable().optional(),
      }).refine(
        (item) => parseComparableTimestamp(item.CANCELUNTIL) <= parseComparableTimestamp(item.BOOKUNTIL),
        { message: "CANCELUNTIL cannot be after BOOKUNTIL", path: ["CANCELUNTIL"] }
      ).refine(
        (item) => item.ISSPECIAL !== 1 || item.AVAILQTY !== null && item.AVAILQTY !== undefined,
        { message: "AVAILQTY is required for special menu items", path: ["AVAILQTY"] }
      )
    ).min(1, "At least one item is required in the menu"),
  }),
});

export const approveDayMenuSchema = z.object({
  params: z.object({
    daySlotId: z.coerce.number().int().positive("Day Slot ID must be a positive integer"),
  }),
  body: z.object({
    REMARKS: z.string().trim().max(255).nullable().optional(),
  }),
});

export const publishedMenuSchema = z.object({
  query: z
    .object({
      canteenId: z.coerce.number().int().positive(),
      serviceDate: dateSchema,
    })
    ,
});

export const getDayMenusSchema = z.object({
  query: z
    .object({
      CANTEENID: z.coerce.number().int().positive().optional(),
      SERVICEID: z.coerce.number().int().positive().optional(),
      DAYSLOTID: z.coerce.number().int().positive().optional(),
      SERVICEDATE: dateSchema.optional(),
      SERVDATE: dateSchema.optional(),
      APPRSTATUS: z.string().trim().max(20).optional(),
    })
    ,
});

const timeSchema = timeStringSchema("Invalid time format (expected HH:MM or HH:MM:SS)");

const bulkMenuItemSchema = z.object({
  MENUITEMID: z.coerce.number().int().positive(),
  ISBASE: booleanFlagSchema,
  ISSPECIAL: booleanFlagSchema,
  ISPREBOOK: booleanFlagSchema,
  ISKIOSK: booleanFlagSchema,
  MAXQTY: z.coerce.number().int().min(1, "MAXQTY must be at least 1"),
  AVAILQTY: z.coerce.number().int().min(0, "AVAILQTY cannot be negative").nullable().optional(),
  BOOKUNTIL: dateTimeSchema,
  CANCELUNTIL: dateTimeSchema,
}).refine(
  (item) => parseComparableTimestamp(item.CANCELUNTIL) <= parseComparableTimestamp(item.BOOKUNTIL),
  { message: "CANCELUNTIL cannot be after BOOKUNTIL", path: ["CANCELUNTIL"] }
).refine(
  (item) => item.ISSPECIAL !== 1 || item.AVAILQTY !== null && item.AVAILQTY !== undefined,
  { message: "AVAILQTY is required for special menu items", path: ["AVAILQTY"] }
);

const bulkDaySchema = z.object({
  // dayIndex represents Day 0 to Day 4 (Monday to Friday, or up to 6)
  DAYINDEX: z.coerce.number().int().min(0).max(6),
  STARTTIME: timeSchema.optional(),
  ENDTIME: timeSchema.optional(),
  OVERRIDEHOLIDAY: z.boolean().optional(),
  ITEMS: z.array(bulkMenuItemSchema).min(0), // allow empty = skip that day
});

export const bulkCreateDayMenuSchema = z.object({
  body: z.object({
    CANTEENID:  z.coerce.number().int().positive(),
    SERVICEID:  z.coerce.number().int().positive(),
    STARTDATE:  dateSchema,
    STARTTIME:  timeSchema,
    ENDTIME:    timeSchema,
    ACTION:     z.enum(["DRAFT", "SUBMIT", "PUBLISH"]).default("PUBLISH"),
    // 5 to 7 day configs (Monday to Sunday). Days with empty ITEMS or holidays are skipped.
    DAYS: z.array(bulkDaySchema).min(1).max(7),
  }).refine((data) => {
    // Week end date (STARTDATE + 6 days) must be >= today in IST
    const [y, m, day] = data.STARTDATE.split("-").map(Number);
    const endStr = new Date(Date.UTC(y, m - 1, day + 6)).toISOString().slice(0, 10);
    return endStr >= getTodayIST();
  }, {
    message: "Cannot configure a bulk menu for a week that has already passed",
    path: ["STARTDATE"],
  }).refine((data) => isEndTimeAfterStartTime(data.STARTTIME, data.ENDTIME), {
    message: "ENDTIME must be after STARTTIME",
    path: ["ENDTIME"],
  }).refine((data) => data.DAYS.every((d) => isEndTimeAfterStartTime(d.STARTTIME || data.STARTTIME, d.ENDTIME || data.ENDTIME)), {
    message: "Each day's ENDTIME must be after STARTTIME",
    path: ["DAYS"],
  }),
});

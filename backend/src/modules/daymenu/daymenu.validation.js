import { z } from "zod";
import { getTodayIST } from "../../utils/dateTime.js";

const dateTimeSchema = z
  .string()
  .trim()
  .refine(
    (val) => /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/.test(val),
    { message: "Invalid ISO datetime" }
  );

const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format");

const booleanFlagSchema = z.coerce
  .number()
  .int()
  .refine((value) => value === 0 || value === 1, "Invalid boolean value");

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
        AVAILQTY: z.coerce.number().int().nullable().optional(),
        MAXQTY: z.coerce.number().int(),
        BOOKUNTIL: dateTimeSchema,
        CANCELUNTIL: dateTimeSchema,
        REMARKS: z.string().trim().max(255).nullable().optional(),
      })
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

const timeSchema = z
  .string()
  .trim()
  .regex(/^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/, "Invalid time format (expected HH:MM or HH:MM:SS)");

const bulkMenuItemSchema = z.object({
  MENUITEMID: z.coerce.number().int().positive(),
  ISBASE: booleanFlagSchema,
  ISSPECIAL: booleanFlagSchema,
  ISPREBOOK: booleanFlagSchema,
  ISKIOSK: booleanFlagSchema,
  MAXQTY: z.coerce.number().int().min(1, "MAXQTY must be at least 1"),
  AVAILQTY: z.coerce.number().int().nullable().optional(),
  BOOKUNTIL: dateTimeSchema,
  CANCELUNTIL: dateTimeSchema,
});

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
  }),
});

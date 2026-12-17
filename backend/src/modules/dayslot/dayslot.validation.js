import { z } from "zod";
import { calendarDateSchema, isEndTimeAfterStartTime, timeStringSchema } from "../../utils/validation.js";

const timeSchema = timeStringSchema("Invalid time format");
const dateSchema = calendarDateSchema("Invalid date format");

export const daySlotIdSchema = z.object({
  params: z
    .object({
      id: z.coerce.number().int().positive(),
    })
    ,
});

export const createDaySlotSchema = z.object({
  body: z
    .object({
      CANTEENID: z.coerce.number().int().positive(),
      SERVICEID: z.coerce.number().int().positive(),
      SERVICEDATE: dateSchema.optional(),
      SERVDATE: dateSchema.optional(),
      STARTTIME: timeSchema,
      ENDTIME: timeSchema,
    })
    .refine((data) => data.SERVICEDATE || data.SERVDATE, {
      message: "SERVICEDATE or SERVDATE is required",
      path: ["SERVICEDATE"],
    })
    .refine((data) => {
      const servDate = (data.SERVICEDATE || data.SERVDATE || "").slice(0, 10);
      const today = new Date().toISOString().slice(0, 10);
      return servDate >= today;
    }, {
      message: "Cannot create a day slot for a past date",
      path: ["SERVICEDATE"],
    })
    .refine((data) => isEndTimeAfterStartTime(data.STARTTIME, data.ENDTIME), {
      message: "ENDTIME must be after STARTTIME",
      path: ["ENDTIME"],
    }),
});

export const updateDaySlotSchema = z.object({
  params: z
    .object({
      id: z.coerce.number().int().positive(),
    })
    ,
  body: z
    .object({
      STARTTIME: timeSchema,
      ENDTIME: timeSchema,
      STATUS: z.string().trim().min(1).max(20),
      CHGREASON: z.string().trim().max(255).nullable().optional(),
    })
    .refine((data) => isEndTimeAfterStartTime(data.STARTTIME, data.ENDTIME), {
      message: "ENDTIME must be after STARTTIME",
      path: ["ENDTIME"],
    }),
});

export const listDaySlotsSchema = z.object({
  query: z.object({
    DAYSLOTID: z.coerce.number().int().positive().optional(),
    daySlotId: z.coerce.number().int().positive().optional(),
    CANTEENID: z.coerce.number().int().positive().optional(),
    canteenId: z.coerce.number().int().positive().optional(),
    SERVICEID: z.coerce.number().int().positive().optional(),
    serviceId: z.coerce.number().int().positive().optional(),
    DATEFROM: dateSchema.optional(),
    dateFrom: dateSchema.optional(),
    DATETO: dateSchema.optional(),
    dateTo: dateSchema.optional(),
    servingDate: dateSchema.optional(),
    PAGE: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    PAGESIZE: z.coerce.number().int().positive().optional(),
    pageSize: z.coerce.number().int().positive().optional(),
  }),
});


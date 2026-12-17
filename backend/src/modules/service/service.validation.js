import { z } from "zod";
import { isEndTimeAfterStartTime, timeStringSchema } from "../../utils/validation.js";

const timeSchema = timeStringSchema("Invalid time format");

export const serviceIdSchema = z.object({
  params: z
    .object({
      id: z.coerce.number().int().positive(),
    })
    ,
});

export const createServiceSchema = z.object({
  body: z
    .object({
      SERVCODE: z.string().trim().min(1, "Service Code is required").max(20),
      SERVNAME: z.string().trim().min(1).max(100),
      DEFSTART: timeSchema,
      DEFEND: timeSchema,
    })
    .refine((data) => isEndTimeAfterStartTime(data.DEFSTART, data.DEFEND), {
      message: "DEFEND must be after DEFSTART",
      path: ["DEFEND"],
    }),
});

export const updateServiceSchema = z.object({
  params: z
    .object({
      id: z.coerce.number().int().positive(),
    })
    ,
  body: z
    .object({
      SERVNAME: z.string().trim().min(1).max(100),
      DEFSTART: timeSchema,
      DEFEND: timeSchema,
      STATUS: z.enum(["ACT", "DIS", "INACT"]).default("ACT"),
      CHGREASON: z.string().trim().max(255).nullable().optional(),
    })
    .refine((data) => isEndTimeAfterStartTime(data.DEFSTART, data.DEFEND), {
      message: "DEFEND must be after DEFSTART",
      path: ["DEFEND"],
    }),
});

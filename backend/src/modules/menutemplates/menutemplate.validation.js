import { z } from "zod";
import { calendarDateSchema, tinyintFlagSchema } from "../../utils/validation.js";

const dateSchema = calendarDateSchema("Invalid date format (YYYY-MM-DD)");

export const addMenuTemplateSchema = z.object({
  body: z.object({
    PCANTEENID: z.number().int().positive(),
    PSERVICEID: z.number().int().positive(),
    PTPLNAME: z.string().trim().min(1).max(80),
    PWEEKDAY: z.number().int().min(1).max(7).nullable().optional(),
  }),
});

export const updateMenuTemplateSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Template ID must be a positive integer"),
  }),
  body: z.object({
    PTPLNAME: z.string().trim().min(1).max(80),
    PWEEKDAY: z.number().int().min(1).max(7).nullable().optional(),
    PSTATUSCODE: z.enum(["ACT", "DIS"]).default("ACT"),
  }),
});

export const getMenuTemplateSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Template ID must be a positive integer"),
  }),
});

export const listMenuTemplatesSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive().optional(),
    serviceId: z.coerce.number().int().positive().optional(),
  }),
});

export const addMenuTemplateDtSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Template ID must be a positive integer"),
  }),
  body: z.object({
    PMENUITEMID: z.number().int().positive(),
    PISSPECIAL: tinyintFlagSchema.default(0),
    PISPREBOOK: tinyintFlagSchema.default(0),
    PISKIOSK: tinyintFlagSchema.default(0),
    PMAXQTY: z.number().int().min(1, "MAXQTY must be at least 1").default(1),
    PDEFAVAILQTY: z.number().int().min(0, "DEFAVAILQTY cannot be negative").nullable().optional(),
  }),
});

export const removeMenuTemplateDtSchema = z.object({
  params: z.object({
    dtId: z.string().regex(/^\d+$/, "Template Detail ID must be a positive integer"),
  }),
});

export const bulkGenerateMenuSchema = z.object({
  body: z
    .object({
      PCANTEENID: z.number().int().positive(),
      PSERVICEID: z.number().int().positive(),
      PSTARTDATE: dateSchema,
      PENDDATE: dateSchema,
    })
    .refine((data) => data.PENDDATE >= data.PSTARTDATE, {
      message: "PENDDATE cannot be before PSTARTDATE",
      path: ["PENDDATE"],
    }),
});

export const generateDraftSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive().optional(),
    serviceId: z.coerce.number().int().positive(),
    count: z.coerce.number().int().min(1).max(30).optional(),
  }),
});

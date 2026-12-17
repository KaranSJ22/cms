import { z } from "zod";
import { DECIMAL_10_2_MAX, calendarDateSchema, tinyintFlagSchema } from "../../utils/validation.js";

const dateSchema = calendarDateSchema("Invalid date format");

export const menuIdSchema = z.object({
  params: z
    .object({
      id: z.coerce.number().int().positive(),
    })
    ,
});

export const priceReadinessSchema = z.object({
  params: z
    .object({
      id: z.coerce.number().int().positive(),
    })
    ,
  query: z
    .object({
      serviceDate: dateSchema.optional(),
    })
    ,
});

export const createMenuSchema = z.object({
  body: z
    .object({
      MENUCODE: z.string().trim().min(1).max(20).optional(),
      SHORTNAME: z.string().trim().min(1).max(30),
      ITEMNAME: z.string().trim().min(1).max(100),
      ITEMDESCR: z.string().trim().max(255).nullable().optional(),
      DESCR: z.string().trim().max(255).nullable().optional(),
      ISSPECIAL: tinyintFlagSchema.optional(),
      SERVICEID: z.coerce.number().int().positive().nullable().optional(),
      OFFSER: tinyintFlagSchema.default(0).optional(),
      ISOFFSER: tinyintFlagSchema.optional(),
      PRICING: z
        .object({
          EFFFROM: dateSchema.optional(),
          PRICES: z
            .array(
              z.object({
                CTYPECODE: z.enum(["PRM", "CNT", "VIS", "OCE", "OFF", "OFR"]),
                PRICE: z.coerce.number().positive("Price must be greater than 0").max(DECIMAL_10_2_MAX, "Price exceeds DECIMAL(10,2) limit"),
              })
            )
            .min(1),
        })
        .optional(),
    }),
});

export const updateMenuSchema = z.object({
  params: z
    .object({
      id: z.coerce.number().int().positive(),
    }),
  body: z
    .object({
      SHORTNAME: z.string().trim().min(1).max(30),
      ITEMNAME: z.string().trim().min(1).max(100),
      ITEMDESCR: z.string().trim().max(255).nullable().optional(),
      DESCR: z.string().trim().max(255).nullable().optional(),
      ISSPECIAL: tinyintFlagSchema.optional(),
      SERVICEID: z.coerce.number().int().positive().nullable().optional(),
      OFFSER: tinyintFlagSchema.optional(),
      ISOFFSER: tinyintFlagSchema.optional(),
      STATUS: z.enum(["ACT", "DIS"]).default("ACT"),
      CHGREASON: z.string().trim().max(255).nullable().optional(),
    }),
});

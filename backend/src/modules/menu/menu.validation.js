import { z } from "zod";
import { DECIMAL_10_2_MAX, calendarDateSchema, tinyintFlagSchema } from "../../utils/validation.js";

const dateSchema = calendarDateSchema("Invalid date format");
const REQUIRED_PRICE_CODES = ["PRM", "CNT", "OCE", "VIS", "OFF"];
const priceSchema = z.preprocess(
  (value) => (value === null || (typeof value === "string" && value.trim() === "") ? undefined : value),
  z.coerce.number().min(0, "Price cannot be negative").max(DECIMAL_10_2_MAX, "Price exceeds DECIMAL(10,2) limit")
);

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
                CTYPECODE: z.enum(REQUIRED_PRICE_CODES),
                PRICE: priceSchema,
              })
            )
            .length(5, "A price is required for each customer type")
            .refine(
              (prices) => new Set(prices.map((price) => price.CTYPECODE)).size === REQUIRED_PRICE_CODES.length,
              "Provide exactly one price for PRM, CNT, OCE, VIS and OFF"
            )
            .refine(
              (prices) => REQUIRED_PRICE_CODES.every((code) => prices.some((price) => price.CTYPECODE === code)),
              "Provide a price for PRM, CNT, OCE, VIS and OFF"
            ),
        }),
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

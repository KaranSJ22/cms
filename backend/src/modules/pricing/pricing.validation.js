import { z } from "zod";
import { DECIMAL_10_2_MAX, calendarDateSchema } from "../../utils/validation.js";

const dateSchema = calendarDateSchema("Invalid date");
const idSchema = z.coerce.number().int().positive();
const REQUIRED_PRICE_CODES = ['PRM', 'CNT', 'OCE', 'VIS', 'OFF'];
const priceSchema = z.preprocess(
  (value) => (value === null || (typeof value === "string" && value.trim() === "") ? undefined : value),
  z.coerce.number().min(0, "Price cannot be negative").max(DECIMAL_10_2_MAX, "Price exceeds DECIMAL(10,2) limit")
);

const menuItemParams = z.object({
  menuItemId: idSchema,
});

export const createItemPriceSchema = z.object({
  params: menuItemParams,
  body: z
    .object({
      EFFFROM: dateSchema,
      PRICES: z
        .array(
          z
            .object({
              CTYPECODE: z.enum(REQUIRED_PRICE_CODES),
              PRICE: priceSchema,
            })
            
        )
        .length(5, "A price is required for each customer type")
        .refine(
          (prices) => new Set(prices.map((price) => price.CTYPECODE)).size === prices.length,
          "Customer types must be unique"
        ),
    })
    ,
});

export const itemPriceHistorySchema = z.object({
  params: menuItemParams,
});

export const effectiveItemPricesSchema = z.object({
  params: menuItemParams,
  query: z.object({ serviceDate: dateSchema }),
});

export const effectiveItemPriceSchema = z.object({
  params: z.object({
    menuItemId: idSchema,
    customerTypeCode: z.enum(REQUIRED_PRICE_CODES),
  }),
  query: z.object({ serviceDate: dateSchema }),
});

export const itemPriceIdSchema = z.object({
  params: z.object({ itemPriceId: idSchema }),
});

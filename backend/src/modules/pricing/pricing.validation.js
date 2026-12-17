import { z } from "zod";
import { DECIMAL_10_2_MAX, calendarDateSchema } from "../../utils/validation.js";

const dateSchema = calendarDateSchema("Invalid date");
const idSchema = z.coerce.number().int().positive();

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
              CTYPECODE: z.enum(["PRM", "CNT", "VIS", "OCE", "OFF", "OFR"]),
              PRICE: z.coerce.number().positive("Price must be greater than 0").max(DECIMAL_10_2_MAX, "Price exceeds DECIMAL(10,2) limit"),
            })
            
        )
        .min(1)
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
    customerTypeCode: z.enum(["PRM", "CNT", "VIS", "OCE", "OFF", "OFR"]),
  }),
  query: z.object({ serviceDate: dateSchema }),
});

export const itemPriceIdSchema = z.object({
  params: z.object({ itemPriceId: idSchema }),
});

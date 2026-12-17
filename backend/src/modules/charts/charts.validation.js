import { z } from "zod";
import { calendarDateSchema } from "../../utils/validation.js";

const dateField = calendarDateSchema("Date must be in YYYY-MM-DD format").optional();

/**
 * Builds a Zod request schema for chart read endpoints with shared date/canteen validation.
 */
export const createChartQuerySchema = (extraFields = {}) =>
  z.object({
    query: z
      .object({
        startDate: dateField,
        endDate: dateField,
        canteenId: z.coerce
          .number()
          .int()
          .positive("Canteen ID must be a positive integer")
          .optional(),
        ...extraFields,
      })
      .refine((q) => !q.startDate || !q.endDate || q.startDate <= q.endDate, {
        message: "startDate cannot be later than endDate",
        path: ["startDate"],
      }),
  });

export const baseChartQuerySchema = createChartQuerySchema();

export const topItemsQuerySchema = createChartQuerySchema({
  limit: z.coerce
    .number()
    .int()
    .min(1, "Limit must be at least 1")
    .max(100, "Limit cannot exceed 100")
    .optional(),
});

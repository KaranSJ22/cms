import { z } from "zod";
import { getTodayIST } from "../../utils/dateTime.js";

export const getKitchenPrepSchema = z.object({
  query: z.object({
    daySlotId: z.coerce.number().int().positive("Day Slot ID must be a positive integer"),
  }),
});

export const getActiveBookingSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive("Canteen ID must be a positive integer"),
    serviceId: z.coerce.number().int().positive("Service ID must be a positive integer"),
    serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
    customerId: z.coerce.number().int().positive().optional(),
  }),
});

export const createBookingSchema = z.object({
  body: z.object({
    PBOOKTYPECODE: z.enum(["PB", "KS"]),
    PCUSTOMERID: z.number().int().positive(),
    PSERVICEID: z.number().int().positive(),
    PSERVICEDATE: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
    PITEMSJSON: z
      .array(
        z.object({
          DAYMENUID: z.number().int().positive(),
          QTY: z.number().int().positive(),
        })
      )
      .min(1, "At least one booking item is required"),
    PREMARKS: z.string().max(255).optional().nullable(),
  }),
}).superRefine((data, ctx) => {
  if (data.body.PBOOKTYPECODE === "KS") {
    const today = getTodayIST();
    if (data.body.PSERVICEDATE <= today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Kiosk bookings are only allowed for pre-booking next day or later.",
        path: ["body", "PSERVICEDATE"],
      });
    }
  }
});

export const addBookingItemSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Booking ID must be a positive integer"),
  }),
  body: z.object({
    DAYMENUID: z.number().int().positive("Day Menu ID must be a positive integer"),
    QTY: z.number().int().positive("Quantity must be a positive integer"),
  }),
});

export const updateBookingItemsBatchSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Booking ID must be a positive integer"),
  }),
  body: z.object({
    items: z.array(
      z
        .object({
          dayMenuId: z.number().int().positive("Day Menu ID must be a positive integer").optional(),
          DAYMENUID: z.number().int().positive("Day Menu ID must be a positive integer").optional(),
          qty: z.number().int().min(1, "Quantity must be at least 1").optional(),
          QTY: z.number().int().min(1, "Quantity must be at least 1").optional(),
        })
        .refine(
          (item) =>
            (item.dayMenuId !== undefined || item.DAYMENUID !== undefined) &&
            (item.qty !== undefined || item.QTY !== undefined),
          {
            message: "Each item must specify dayMenuId and qty",
          }
        )
    ),
  }),
});

export const updateBookingItemSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Booking ID must be a positive integer"),
    itemId: z.string().regex(/^\d+$/, "Booking Item ID must be a positive integer"),
  }),
  body: z.object({
    QTY: z.number().int().positive("Quantity must be a positive integer").optional(),
    PQTY: z.number().int().positive("Quantity must be a positive integer").optional(),
    PSTATUS: z.enum(["CRT", "SRV", "CAN", "NOS"]).optional(),
    PCHGREASON: z.string().max(255).optional().nullable(),
  }),
}).refine((data) => data.body.QTY !== undefined || data.body.PQTY !== undefined, {
  message: "Quantity (QTY or PQTY) is required",
  path: ["body", "QTY"],
});

export const cancelBookingItemSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Booking ID must be a positive integer"),
    itemId: z.string().regex(/^\d+$/, "Booking Item ID must be a positive integer"),
  }),
  body: z.object({
    PCANCELREASON: z.string().max(255).optional().nullable(),
  }).optional().default({}),
});

export const cancelBookingSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Booking ID must be a positive integer"),
  }),
  body: z.object({
    PCANCELREASON: z.string().max(255).optional().nullable(),
  }).optional().default({}),
});

export const serveBookingSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Booking ID must be a positive integer"),
  }),
  body: z.object({
    PSERVEREASON: z.string().max(255).optional().nullable(),
  }).optional().default({}),
});

export const serveBookingItemSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Booking ID must be a positive integer"),
    itemId: z.string().regex(/^\d+$/, "Booking Item ID must be a positive integer"),
  }),
  body: z.object({
    PSERVEREASON: z.string().max(255).optional().nullable(),
  }).optional().default({}),
});

export const noShowBookingSchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, "Booking ID must be a positive integer"),
  }),
  body: z.object({
    PCHGREASON: z.string().max(255).optional().nullable(),
  }).optional().default({}),
});

export const toggleKioskSchema = z.object({
  params: z.object({
    dayMenuId: z.string().regex(/^\d+$/, "Day Menu ID must be a positive integer"),
  }),
  body: z.object({
    PISKIOSK: z.number().int().min(0).max(1),
  }),
});

export const scanRfidSchema = z.object({
  body: z.object({
    PRFIDHASH: z.string().min(1, "RFID hash is required"),
    PSERVICEID: z.number().int().positive("Service ID must be positive"),
  }),
});

export const getWeeklyPublishedMenuSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive("Canteen ID must be a positive integer"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date (YYYY-MM-DD)"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid end date (YYYY-MM-DD)"),
  }),
});

export const createWeeklyBookingBatchSchema = z.object({
  body: z.object({
    PBOOKTYPECODE: z.enum(["PB", "KS"]).optional().default("PB"),
    PCUSTOMERID: z.number().int().positive().optional(),
    PBOOKINGSJSON: z
      .array(
        z.object({
          SERVICEDATE: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
          SERVICEID: z.number().int().positive(),
          ITEMS: z
            .array(
              z.object({
                DAYMENUID: z.number().int().positive(),
                QTY: z.number().int().positive(),
              })
            )
            .min(1, "At least one item is required for each active day"),
        })
      )
      .min(1, "At least one day must be included in weekly booking"),
    PREMARKS: z.string().max(255).optional().nullable(),
  }),
});

export const getBookingPrintReportSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive("Canteen ID must be a positive integer"),
    serviceId: z.coerce.number().int().positive().optional(),
    fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid fromDate (YYYY-MM-DD)").optional(),
    toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid toDate (YYYY-MM-DD)").optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date (YYYY-MM-DD)").optional(),
    statusCodes: z
      .string()
      .trim()
      .max(50)
      .regex(/^(CRT|SRV|NOS)(,(CRT|SRV|NOS))*$/, "Invalid booking status filter")
      .optional(),
  }),
});

export const getCounterSlotsSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive("Canteen ID must be a positive integer").optional(),
  }),
});

import net from "node:net";
import { z } from "zod";
import { DECIMAL_12_2_MAX, calendarDateSchema } from "../../utils/validation.js";

const serviceDateSchema = calendarDateSchema("Service date must be in YYYY-MM-DD format");

export const scanSelfServiceSchema = z.object({
  body: z.object({
    RFIDUID: z.string().trim().regex(/^(?:[0-9A-F]{8}|[0-9A-F]{2}(?::[0-9A-F]{2}){3})$/i, "A valid RFID UID is required"),
  }),
});

export const kioskPasswordLoginSchema = z.object({
  body: z.object({
    LOGINID: z.string().trim().min(3).max(50),
    PASSWORD: z.string().min(1).max(72),
  }),
});

export const kioskNextDayServicesSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive().optional(),
  }),
});

export const kioskNextDayMenuSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive().optional(),
    serviceId: z.coerce.number().int().positive().optional(),
  }),
});

export const kioskBookSchema = z.object({
  body: z.object({
    CUSTOMERID: z.coerce.number().int().positive().optional(),
    SERVICEID: z.coerce.number().int().positive("Service ID is required"),
    SERVICEDATE: serviceDateSchema,
    ITEMS: z.array(
      z.object({
        DAYMENUID: z.coerce.number().int().positive().optional(),
        dayMenuId: z.coerce.number().int().positive().optional(),
        MENUITEMID: z.coerce.number().int().positive().optional(),
        menuItemId: z.coerce.number().int().positive().optional(),
        QTY: z.coerce.number().int().min(1).max(10).optional(),
        qty: z.coerce.number().int().min(1).max(10).optional(),
      })
    ).min(1, "At least one menu item is required"),
    OFFLINEUUID: z.string().optional(),
    offlineUuid: z.string().optional(),
    KIOSKCODE: z.string().trim().max(30).optional(),
    kioskCode: z.string().trim().max(30).optional(),
    CANTEENID: z.coerce.number().int().positive().optional(),
    canteenId: z.coerce.number().int().positive().optional(),
  }),
});
export const kioskUpdateBookingSchema = z.object({
  body: z.object({
    BOOKINGID: z.coerce.number().int().positive("Booking ID is required"),
    CUSTOMERID: z.coerce.number().int().positive().optional(),
    ITEMS: z.array(
      z.object({
        DAYMENUID: z.coerce.number().int().positive().optional(),
        dayMenuId: z.coerce.number().int().positive().optional(),
        MENUITEMID: z.coerce.number().int().positive().optional(),
        menuItemId: z.coerce.number().int().positive().optional(),
        QTY: z.coerce.number().int().min(1).max(10).optional(),
        qty: z.coerce.number().int().min(1).max(10).optional(),
      })
    ).min(1, "At least one item is required"),
  }),
});
export const kioskCancelSchema = z.object({
  body: z.object({
    BOOKINGID: z.coerce.number().int().positive("Booking ID is required"),
    CUSTOMERID: z.coerce.number().int().positive().optional(),
    CANCELREASON: z.string().max(255).optional().default("Cancelled at Self-Service Kiosk"),
  }),
});

export const kioskBookingDetailsSchema = z.object({
  params: z.object({
    bookingId: z.coerce.number().int().positive("Booking ID is required"),
  }),
  query: z.object({
    customerId: z.coerce.number().int().positive().optional(),
  }),
});

export const counterServeSchema = z.object({
  body: z.object({
    bookingId: z.coerce.number().int().positive("Booking ID is required"),
    kioskId: z.coerce.number().int().positive().nullable().optional(),
  }),
});

export const counterCancelSchema = z.object({
  body: z.object({
    bookingId: z.coerce.number().int().positive("Booking ID is required"),
    cancelReason: z.string().trim().max(255).optional(),
  }),
});

export const counterWalkinServeSchema = z.object({
  body: z.object({
    offlineUuid: z.string().trim().min(8).max(64).optional(),
    customerId: z.coerce.number().int().positive("Customer ID is required"),
    canteenId: z.coerce.number().int().positive().optional(),
    serviceId: z.coerce.number().int().positive("Service ID is required"),
    items: z
      .array(
        z.object({
          dayMenuId: z.coerce.number().int().positive("Day Menu ID is required"),
          qty: z.coerce.number().int().min(1).max(20).optional().default(1),
        })
      )
      .min(1, "At least one walk-in item is required"),
  }),
});

export const syncOfflineSchema = z.object({
  body: z.object({
    kioskCode: z.string().trim().max(50).optional(),
    batchId: z.string().trim().max(100).optional(),
    items: z
      .array(
        z.object({
          offlineUuid: z.string().trim().min(8, "offlineUuid must be at least 8 characters").max(64),
          tokenNo: z.string().max(50).nullable().optional(),
          customerId: z.coerce.number().int().positive(),
          serviceId: z.coerce.number().int().positive(),
          servDate: z
            .string()
            .trim()
            .regex(/^\d{4}-\d{2}-\d{2}/, "Invalid servDate")
            .refine((v) => serviceDateSchema.safeParse(v.slice(0, 10)).success, "Invalid calendar servDate"),
          items: z
            .array(
              z.object({
                dayMenuId: z.coerce.number().int().positive().optional(),
                DAYMENUID: z.coerce.number().int().positive().optional(),
                menuItemId: z.coerce.number().int().positive().optional(),
                MENUITEMID: z.coerce.number().int().positive().optional(),
                qty: z.coerce.number().int().min(1).max(20).optional(),
                QTY: z.coerce.number().int().min(1).max(20).optional(),
                quantity: z.coerce.number().int().min(1).max(20).optional(),
              })
            )
            .min(1),
          totalAmount: z.coerce.number().min(0).max(DECIMAL_12_2_MAX).optional(),
          paymentMethod: z.string().max(20).optional(),
          createdAt: z.string().optional(),
        })
      )
      .max(100),
  }),
});

export const syncServingSchema = z.object({
  body: z.object({
    kioskCode: z.string().trim().max(50).optional(),
    batchId: z.string().trim().max(100).optional(),
    events: z
      .array(
        z.object({
          eventUuid: z.string().trim().min(8, "eventUuid must be at least 8 characters").max(64),
          eventType: z.enum(["SERVE", "WALKIN_SERVE", "CANCEL"]),
          payload: z.record(z.any()),
          createdAt: z.string().optional(),
        })
      )
      .max(100),
  }),
});

export const kioskHeartbeatSchema = z.object({
  body: z.object({
    KIOSKID: z.coerce.number().int().positive("Kiosk ID is required"),
  }),
});

// Hardware Kiosk Fleet Schemas (SYSADM)
export const listKioskDevicesSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().int().positive().optional(),
  }),
});

export const registerKioskDeviceSchema = z.object({
  body: z.object({
    DEVICECODE: z.string().trim().min(3).max(30),
    DEVICENAME: z.string().trim().min(2).max(100),
    IPADDRESS: z
      .string()
      .trim()
      .min(7)
      .max(45)
      .refine((ip) => net.isIP(ip) !== 0, "Invalid IPv4/IPv6 address"),
    MACADDRESS: z
      .string()
      .trim()
      .max(17)
      .regex(/^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/, "Invalid MAC address format")
      .or(z.literal(""))
      .nullable()
      .optional(),
    CANTEENID: z.coerce.number().int().positive(),
    KIOSKTYPE: z.enum(["STAFF_COUNTER", "EMP_SELF_SERVICE"], {
      errorMap: () => ({ message: "Invalid Kiosk Type. Must be STAFF_COUNTER or EMP_SELF_SERVICE" }),
    }),
  }),
});

export const kioskIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Invalid Kiosk ID"),
  }),
});

export const updateKioskStatusSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Invalid Kiosk ID"),
  }),
  body: z.object({
    STATUSID: z.coerce.number().int().refine((val) => [10, 11].includes(val), {
      message: "Status ID must be 10 (ACT) or 11 (DIS)",
    }),
  }),
});

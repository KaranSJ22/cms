import { z } from "zod";

export const scanSelfServiceSchema = z.object({
  body: z.object({
    RFIDUID: z.string().trim().regex(/^(?:[0-9A-F]{8}|[0-9A-F]{2}(?::[0-9A-F]{2}){3})$/i, "A valid RFID UID is required"),
  }),
});

export const passwordLoginSchema = z.object({
  body: z.object({
    LOGINID: z.string().trim().min(3).max(50),
    PASSWORD: z.string().min(1).max(72),
  }),
});

export const nextDayServicesSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().optional(),
  }),
});

export const nextDayMenuSchema = z.object({
  query: z.object({
    canteenId: z.coerce.number().optional(),
    serviceId: z.coerce.number().optional(),
    ctypeCode: z.string().trim().min(1).max(20).optional(),
    customerId: z.coerce.number().optional(),
  }),
});

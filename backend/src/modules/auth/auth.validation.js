import { z } from "zod";

export const loginSchema = z.object({
  body: z
    .object({
      LOGINID: z.string().trim().min(3).max(50),
      PASSWORD: z.string().min(1).max(72),
    })
    ,
});

export const ssoLoginSchema = z.object({
  body: z
    .object({
      token: z.string().trim().min(5).optional(),
      SSO_TOKEN: z.string().trim().min(5).optional(),
    })
    .refine((data) => data.token || data.SSO_TOKEN, {
      message: "SSO token is required",
    }),
});

export const rfidLoginSchema = z.object({
  body: z.object({
    rfidUid: z.string().trim().min(1).max(100),
  }),
});

export const updateDefaultCanteenSchema = z.object({
  body: z.object({
    CANTEENID: z.coerce.number().int().positive("Valid Canteen ID is required"),
  }),
});

export const completeSsoRegistrationSchema = z.object({
  body: z
    .object({
      REGISTRATION_TOKEN: z.string().trim().min(10).optional(),
      DEFAULTCANTEENID: z.coerce.number().int().positive("Valid Canteen ID is required").optional(),
      CANTEENID: z.coerce.number().int().positive("Valid Canteen ID is required").optional(),
    })
    .refine((data) => Boolean(data.DEFAULTCANTEENID || data.CANTEENID), {
      message: "DEFAULTCANTEENID or CANTEENID is required",
    }),
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      CURRENT_PASSWORD: z.string().min(1).max(72).optional(),
      OLD_PASSWORD: z.string().min(1).max(72).optional(),
      NEW_PASSWORD: z.string().min(6, "New password must be at least 6 characters").max(72),
    })
    .refine((data) => data.CURRENT_PASSWORD || data.OLD_PASSWORD, {
      message: "CURRENT_PASSWORD is required",
    }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    LOGINID: z.string().trim().min(3).max(50).optional(),
  }),
});

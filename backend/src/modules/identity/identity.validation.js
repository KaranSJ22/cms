import { z } from "zod";
import { calendarDateTimeSchema, parseComparableTimestamp, tinyintFlagSchema } from "../../utils/validation.js";

const keyTypeSchema = z
  .enum(["QR", "RFID", "EMPCARD", "VISPASS", "TEMPTOKEN"])
  .or(z.literal(""))
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

const dateOrDateTimeSchema = calendarDateTimeSchema("Invalid date/time format");

const mobileSchema = z
  .string()
  .trim()
  .regex(/^[6-9][0-9]{9}$/, "Invalid mobile number")
  .nullable()
  .optional();

export const createUserSchema = z.object({
  body: z
    .object({
      LOGINID: z
        .string()
        .trim()
        .min(3, "LOGINID must be at least 3 characters")
        .max(50, "LOGINID must be at most 50 characters")
        .regex(/^[A-Za-z0-9@._-]+$/, "LOGINID contains invalid characters"),

      FULLNAME: z.string().trim().min(2).max(120),

      EMAIL: z.string().trim().email().max(120).nullable().optional(),

      MOBILENO: z
        .string()
        .trim()
        .regex(/^[6-9][0-9]{9}$/, "Invalid mobile number")
        .nullable()
        .optional(),

      PASSWORD: z.string().min(8).max(72),

      AUTHPROV: z.enum(["LOCAL", "SSO"]).default("LOCAL"),

      AUTHID: z.string().trim().max(120).nullable().optional(),
    })
    ,
});

export const assignUserRoleSchema = z.object({
  body: z
    .object({
      USERID: z.coerce.number().int().positive(),
      ROLEID: z.coerce.number().int().positive(),
      VALIDFROM: dateOrDateTimeSchema.nullable().optional(),
      VALIDUNTIL: dateOrDateTimeSchema.nullable().optional(),
    })
    .refine(
      (data) =>
        !data.VALIDFROM ||
        !data.VALIDUNTIL ||
        parseComparableTimestamp(data.VALIDUNTIL) >= parseComparableTimestamp(data.VALIDFROM),
      {
        message: "VALIDUNTIL cannot be before VALIDFROM",
        path: ["VALIDUNTIL"],
      }
    ),
});


export const createCustomerSchema = z.object({
  body: z
    .object({
      USERID: z.coerce.number().int().positive().nullable().optional(),

      CTYPECODE: z.enum([
        "PRM",
        "CNT",
        "VIS",
        "OCE",
        "OFF",
        "OFR",
      ]),

      DISPNAME: z.string().trim().min(2).max(120),

      STATUS: z.enum(["ACT", "INACT", "DIS", "A", "I", "D", "B", "BLK", "S", "SUSP"]).default("ACT"),

      VALIDFROM: dateOrDateTimeSchema.nullable().optional(),

      VALIDUNTIL: dateOrDateTimeSchema.nullable().optional(),
    })
    .refine(
      (data) =>
        !data.VALIDFROM ||
        !data.VALIDUNTIL ||
        parseComparableTimestamp(data.VALIDUNTIL) >= parseComparableTimestamp(data.VALIDFROM),
      {
        message: "VALIDUNTIL cannot be before VALIDFROM",
        path: ["VALIDUNTIL"],
      }
    ),
});

export const preRegisterPermanentEmployeeSchema = z.object({
  body: z
    .object({
      EMPCODE: z
        .string()
        .trim()
        .length(7, "Employee code must be strictly 7 characters")
        .regex(/^[A-Za-z0-9_-]{7}$/, "Invalid employee code format"),
      DEFAULTCANTEENID: z.coerce.number().int().positive("Valid Default Canteen ID is required").optional(),
      CANTEENID: z.coerce.number().int().positive("Valid Default Canteen ID is required").optional(),
      KEYTYPE: keyTypeSchema,
      KEYVALUE: z.string().trim().max(255).nullable().optional(),
    })
    .refine((data) => Boolean(data.DEFAULTCANTEENID || data.CANTEENID), {
      message: "DEFAULTCANTEENID or CANTEENID is required",
      path: ["DEFAULTCANTEENID"],
    }),
});

export const searchEmployeesSchema = z.object({
  query: z.object({
    q: z.string().trim().max(100).optional(),
  }),
});

export const createContractEmployeeSchema = z.object({
  body: z
    .object({
      CONTCODE: z
        .string()
        .trim()
        .length(7, "Contract code must be strictly 7 characters")
        .regex(/^[A-Za-z0-9_-]{7}$/, "CONTCODE contains invalid characters"),
      FULLNAME: z.string().trim().min(2).max(120),
      EMAIL: z.string().trim().email().max(120).nullable().optional(),
      MOBILENO: mobileSchema,
      VENDORNAME: z.string().trim().max(150).nullable().optional(),
      CONTSTART: dateOrDateTimeSchema.nullable().optional(),
      CONTEND: dateOrDateTimeSchema.nullable().optional(),
      DEFAULTCANTEENID: z.coerce.number().int().positive().nullable().optional(),
      DISPNAME: z.string().trim().min(2).max(120).nullable().optional(),
      PASSWORD: z.string().min(6).max(72).optional(),
      KEYTYPE: keyTypeSchema,
      KEYVALUE: z.string().trim().max(255).nullable().optional(),
      EXPIRESAT: dateOrDateTimeSchema.nullable().optional(),
    })
    .refine(
      (data) =>
        !data.CONTSTART ||
        !data.CONTEND ||
        data.CONTEND.slice(0, 10) >= data.CONTSTART.slice(0, 10),
      {
        message: "CONTEND cannot be before CONTSTART",
        path: ["CONTEND"],
      }
    ),
});

export const updateContractEmployeeSchema = z.object({
  params: z.object({
    customerId: z.coerce.number().int().positive(),
  }),
  body: z
    .object({
      STATUSCODE: z.enum(["ACT", "INACT"]).optional(),
      VENDORNAME: z.string().trim().max(150).nullable().optional(),
      CONTSTART: dateOrDateTimeSchema.nullable().optional(),
      CONTEND: dateOrDateTimeSchema.nullable().optional(),
      DEFAULTCANTEENID: z.coerce.number().int().positive().nullable().optional(),
    })
    .refine(
      (data) =>
        !data.CONTSTART ||
        !data.CONTEND ||
        data.CONTEND.slice(0, 10) >= data.CONTSTART.slice(0, 10),
      {
        message: "CONTEND cannot be before CONTSTART",
        path: ["CONTEND"],
      }
    ),
});

export const listContractEmployeesSchema = z.object({
  query: z.object({
    status: z.string().trim().max(20).optional(),
    canteenId: z.coerce.number().int().positive().optional(),
  }),
});

export const createVisitorSchema = z.object({
  body: z
    .object({
      VISNAME: z.string().trim().min(2).max(120),
      VISMOBILE: mobileSchema,
      VISORG: z.string().trim().max(150).nullable().optional(),
      VISPURPOSE: z.string().trim().max(255).nullable().optional(),
      VISDATE: dateOrDateTimeSchema,
      VALIDUNTIL: dateOrDateTimeSchema,
      DEFAULTCANTEENID: z.coerce.number().int().positive().nullable().optional(),
      KEYTYPE: keyTypeSchema,
      KEYVALUE: z.string().trim().max(255).nullable().optional(),
    })
    .refine(
      (data) => parseComparableTimestamp(data.VALIDUNTIL) >= parseComparableTimestamp(data.VISDATE),
      {
        message: "VALIDUNTIL cannot be before VISDATE",
        path: ["VALIDUNTIL"],
      }
    ),
});

export const updateVisitorSchema = z.object({
  params: z.object({
    customerId: z.coerce.number().int().positive(),
  }),
  body: z.object({
    VISMOBILE: mobileSchema,
    VISORG: z.string().trim().max(150).nullable().optional(),
    VISPURPOSE: z.string().trim().max(255).nullable().optional(),
    VALIDUNTIL: dateOrDateTimeSchema.nullable().optional(),
    STATUSCODE: z.enum(["ACT", "INACT", "A", "I"]).nullable().optional(),
    DEFAULTCANTEENID: z.coerce.number().int().positive().nullable().optional(),
  }),
});

export const listVisitorsSchema = z.object({
  query: z.object({
    status: z.string().trim().max(20).optional(),
  }),
});

export const assignCanteenRoleSchema = z.object({
  body: z
    .object({
      USERID: z.coerce.number().int().positive("User ID must be a positive integer"),
      ROLEID: z.coerce.number().int().positive("Role ID must be a positive integer"),
      CANTEENID: z.coerce.number().int().positive("Canteen ID must be a positive integer").optional(),
      CANTEENIDS: z.array(z.coerce.number().int().positive()).min(1).optional(),
      DEFAULTCANTEENID: z.coerce.number().int().positive().optional().nullable(),
      ISDEFAULT: tinyintFlagSchema.default(0),
      VALIDFROM: dateOrDateTimeSchema.nullable().optional(),
      VALIDUNTIL: dateOrDateTimeSchema.nullable().optional(),
    })
    .refine(
      (data) => Boolean(data.CANTEENID) || (Array.isArray(data.CANTEENIDS) && data.CANTEENIDS.length > 0),
      {
        message: "At least one Canteen ID is required",
        path: ["CANTEENIDS"],
      }
    )
    .refine(
      (data) =>
        !data.VALIDFROM ||
        !data.VALIDUNTIL ||
        parseComparableTimestamp(data.VALIDUNTIL) >= parseComparableTimestamp(data.VALIDFROM),
      {
        message: "VALIDUNTIL cannot be before VALIDFROM",
        path: ["VALIDUNTIL"],
      }
    ),
});

export const removeCanteenRoleSchema = z.object({
  body: z.object({
    USERID: z.coerce.number().int().positive("User ID must be a positive integer"),
    ROLEID: z.coerce.number().int().positive("Role ID must be a positive integer"),
    CANTEENID: z.coerce.number().int().positive("Canteen ID must be a positive integer"),
  }),
});

export const removeUserRoleSchema = z.object({
  body: z.object({
    USERID: z.coerce.number().int().positive("User ID must be a positive integer"),
    ROLEID: z.coerce.number().int().positive("Role ID must be a positive integer"),
  }),
});
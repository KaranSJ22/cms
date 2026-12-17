import { z } from "zod";
import { DECIMAL_12_2_MAX, calendarDateSchema } from "../../utils/validation.js";

const walletDateSchema = calendarDateSchema("Invalid date format (YYYY-MM-DD)");

export const walletValidation = {
  createWallet: z.object({
    body: z.object({
      customerId: z.number().int().positive(),
      openAmount: z.coerce
        .number()
        .min(0, "Opening amount cannot be negative")
        .max(DECIMAL_12_2_MAX, "Amount exceeds DECIMAL(12,2) limit")
        .default(0)
        .refine((val) => val === 0 || val >= 100, {
          message: "Opening cash deposit must be 0 or at least 100",
        }),
      remarks: z.string().max(500).optional().nullable(),
    }),
  }),

  topupWallet: z.object({
    body: z.object({
      customerId: z.number().int().positive(),
      canteenId: z.coerce.number().int().positive().optional(),
      amount: z.coerce.number().positive("Top-up amount must be greater than zero").max(DECIMAL_12_2_MAX, "Amount exceeds DECIMAL(12,2) limit"),
      paymentMethod: z.literal("CASH").default("CASH"),
      refNo: z.string().max(80).optional().nullable(),
      remarks: z.string().max(500).optional().nullable(),
    }),
  }),

  customerLookup: z.object({
    params: z.object({
      identifier: z.string().trim().min(1, "Customer or Employee ID is required"),
    }),
  }),

  fetchWallet: z.object({
    params: z.object({
      customerId: z.coerce.number().int().positive(),
    }),
  }),


  fetchTransactions: z.object({
    params: z.object({
      customerId: z.coerce.number().int().positive(),
    }),
    query: z
      .object({
        fromDate: walletDateSchema.optional(),
        toDate: walletDateSchema.optional(),
        page: z.coerce.number().int().min(1).optional(),
        pageSize: z.coerce.number().int().min(1).max(100).optional(),
      })
      .refine((q) => !q.fromDate || !q.toDate || q.toDate >= q.fromDate, {
        message: "toDate cannot be before fromDate",
        path: ["toDate"],
      })
      .optional(),
  }),

  requestWithdrawal: z.object({
    body: z.object({
      customerId: z.number().int().positive().optional(),
      amount: z.number().positive().max(DECIMAL_12_2_MAX, "Amount exceeds DECIMAL(12,2) limit"),
      remarks: z.string().max(500).optional().nullable(),
    }),
  }),

  approveWithdrawal: z.object({
    params: z.object({
      walletWdId: z.coerce.number().int().positive(),
    }),
    body: z
      .object({
        paymentMethod: z.literal("CASH").optional().default("CASH"),
        refNo: z.string().max(80).optional().nullable(),
        remarks: z.string().max(500).optional().nullable(),
      })
      .optional()
      .default({ paymentMethod: "CASH" }),
  }),

  rejectWithdrawal: z.object({
    params: z.object({
      walletWdId: z.coerce.number().int().positive(),
    }),
    body: z.object({
      remarks: z.string().max(500).optional().nullable(),
    }),
  }),

  cancelWithdrawal: z.object({
    params: z.object({
      walletWdId: z.coerce.number().int().positive(),
    }),
    body: z
      .object({
        remarks: z.string().max(500).optional().nullable(),
      })
      .optional(),
  }),

  fetchWithdrawals: z.object({
    body: z.object({}).optional(),
    params: z.object({}).optional(),
    query: z
      .object({
        customerId: z.coerce.number().int().positive().optional(),
        status: z.enum(["REQ", "COM", "REJ", "CAN"]).optional(),
        canteenId: z.coerce.number().int().positive().optional(),
      })
      .optional(),
  }),
};

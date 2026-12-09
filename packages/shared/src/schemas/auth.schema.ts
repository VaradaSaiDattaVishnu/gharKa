import { z } from "zod";

export const sendOtpSchema = z.object({
  phone: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Invalid phone number format. Use E.164 format."),
});

export const verifyOtpSchema = z.object({
  firebaseToken: z.string().min(1),
});

export const onboardSchema = z.object({
  name: z.string().min(2).max(100),
  avatarUrl: z.string().url().optional(),
  role: z.enum(["BUYER", "SELLER"]),
});

// Local/demo-only login (no SMS). The API refuses it unless ENABLE_DEV_LOGIN
// is set and NODE_ENV is not "production".
export const devLoginSchema = z.object({
  phone: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Invalid phone number format. Use E.164 format."),
});

export type SendOtpInput = z.infer<typeof sendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type OnboardInput = z.infer<typeof onboardSchema>;
export type DevLoginInput = z.infer<typeof devLoginSchema>;

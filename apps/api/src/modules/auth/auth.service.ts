import { eq } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "../../db/index.js";
import { users, refreshTokens } from "../../db/schema.js";
import { getFirebaseAuth } from "../../config/firebase.js";
import { getEnv } from "../../config/env.js";
import { signAccessToken, signRefreshToken } from "../../utils/jwt.js";
import { AppError } from "../../plugins/error-handler.plugin.js";
import { invalidateUserStatus } from "../../middleware/authenticate.js";
import { serializeUser } from "../users/users.service.js";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function verifyFirebaseAndLogin(firebaseToken: string) {
  const auth = getFirebaseAuth();
  let phone: string | undefined;
  try {
    phone = (await auth.verifyIdToken(firebaseToken)).phone_number;
  } catch {
    throw new AppError(401, "INVALID_FIREBASE_TOKEN", "Phone verification failed. Please request a new code.");
  }
  if (!phone) {
    throw new AppError(400, "INVALID_TOKEN", "Firebase token must contain a phone number");
  }
  return loginWithPhone(phone);
}

// Local/demo login without SMS. Hard-disabled in production builds.
export function isDevLoginEnabled() {
  return process.env.ENABLE_DEV_LOGIN === "true" && process.env.NODE_ENV !== "production";
}

export async function devLogin(phone: string) {
  if (!isDevLoginEnabled()) {
    throw new AppError(404, "NOT_FOUND", "Not found");
  }
  return loginWithPhone(phone);
}

async function loginWithPhone(phone: string) {
  const db = getDb();
  let [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);

  const adminPhones = getEnv()
    .ADMIN_PHONE_NUMBERS.split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const isAdminPhone = adminPhones.includes(phone);

  const isNew = !user;
  if (!user) {
    [user] = await db
      .insert(users)
      .values({ phone, role: isAdminPhone ? "ADMIN" : "BUYER" })
      .returning();
  } else if (isAdminPhone && user.role !== "ADMIN") {
    // Numbers added to ADMIN_PHONE_NUMBERS after first sign-up get promoted.
    [user] = await db
      .update(users)
      .set({ role: "ADMIN", updatedAt: new Date() })
      .where(eq(users.id, user.id))
      .returning();
    invalidateUserStatus(user.id);
  }

  if (!user.isActive) {
    throw new AppError(403, "ACCOUNT_SUSPENDED", "Your account has been suspended. Contact support.");
  }

  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const refreshToken = signRefreshToken({ userId: user.id, role: user.role });

  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });

  return { user: serializeUser(user), accessToken, refreshToken, isNew };
}

export async function refreshAccessToken(token: string) {
  const db = getDb();
  const tokenHash = hashToken(token);

  const [stored] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, tokenHash))
    .limit(1);

  if (!stored || stored.expiresAt < new Date()) {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired");
  }

  const [user] = await db.select().from(users).where(eq(users.id, stored.userId)).limit(1);
  if (!user || !user.isActive) {
    throw new AppError(401, "USER_INACTIVE", "User account is deactivated");
  }

  await db.delete(refreshTokens).where(eq(refreshTokens.id, stored.id));

  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const newRefreshToken = signRefreshToken({ userId: user.id, role: user.role });

  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash: hashToken(newRefreshToken),
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });

  return { accessToken, refreshToken: newRefreshToken };
}

export async function logout(userId: string, token: string) {
  const db = getDb();
  const tokenHash = hashToken(token);
  await db.delete(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash));
}

export async function onboardUser(
  userId: string,
  data: { name: string; avatarUrl?: string; role: string }
) {
  const db = getDb();
  const [current] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!current) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }

  const [user] = await db
    .update(users)
    .set({
      name: data.name,
      avatarUrl: data.avatarUrl ?? current.avatarUrl,
      // Admins pick a buyer/seller "mode" during onboarding like everyone
      // else, but that must never strip their admin role.
      role: current.role === "ADMIN" ? "ADMIN" : (data.role as "BUYER" | "SELLER"),
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();
  invalidateUserStatus(userId);

  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  return { user: serializeUser(user), accessToken };
}

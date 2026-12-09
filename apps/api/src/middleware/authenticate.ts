import type { FastifyRequest, FastifyReply } from "fastify";
import { eq } from "drizzle-orm";
import { verifyAccessToken } from "../utils/jwt.js";
import { getDb } from "../db/index.js";
import { users } from "../db/schema.js";

declare module "fastify" {
  interface FastifyRequest {
    userId: string;
    userRole: string;
  }
}

// Access tokens live for 2 days, so the role/active flag baked into them goes
// stale (a suspended user keeps access; a buyer who becomes a seller gets 403s).
// Read the current values from the DB instead, cached briefly per process.
const STATUS_TTL_MS = 30_000;
const statusCache = new Map<string, { role: string; isActive: boolean; at: number }>();

export async function getUserStatus(userId: string) {
  const cached = statusCache.get(userId);
  if (cached && Date.now() - cached.at < STATUS_TTL_MS) return cached;

  const [row] = await getDb()
    .select({ role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) {
    statusCache.delete(userId);
    return null;
  }
  const status = { ...row, at: Date.now() };
  statusCache.set(userId, status);
  return status;
}

export function invalidateUserStatus(userId: string) {
  statusCache.delete(userId);
}

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    reply.code(401).send({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Missing or invalid authorization header" },
    });
    return;
  }

  const token = authHeader.slice(7);
  let userId: string;
  try {
    userId = verifyAccessToken(token).userId;
  } catch {
    reply.code(401).send({
      success: false,
      error: { code: "TOKEN_EXPIRED", message: "Access token is invalid or expired" },
    });
    return;
  }

  const status = await getUserStatus(userId);
  if (!status) {
    reply.code(401).send({
      success: false,
      error: { code: "USER_NOT_FOUND", message: "Account no longer exists" },
    });
    return;
  }
  if (!status.isActive) {
    reply.code(403).send({
      success: false,
      error: { code: "ACCOUNT_SUSPENDED", message: "Your account has been suspended" },
    });
    return;
  }

  request.userId = userId;
  request.userRole = status.role;
}

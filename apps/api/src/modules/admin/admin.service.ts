import { eq, sql, desc, count, or, ilike, and, gte } from "drizzle-orm";
import { getDb } from "../../db/index.js";
import { users, foodListings, orders } from "../../db/schema.js";
import { AppError } from "../../plugins/error-handler.plugin.js";
import { invalidateUserStatus } from "../../middleware/authenticate.js";
import { serializeUser } from "../users/users.service.js";
import { serializeListing, removeListing } from "../listings/listings.service.js";

export async function listUsers(search?: string) {
  const db = getDb();
  const term = search?.trim();
  const rows = await db
    .select()
    .from(users)
    .where(term ? or(ilike(users.name, `%${term}%`), ilike(users.phone, `%${term}%`)) : undefined)
    .orderBy(desc(users.createdAt));
  return rows.map(serializeUser);
}

export async function toggleUserStatus(userId: string, adminId: string) {
  if (userId === adminId) {
    throw new AppError(400, "CANNOT_SUSPEND_SELF", "You can't suspend your own account");
  }
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }

  const [updated] = await db
    .update(users)
    .set({ isActive: !user.isActive, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();
  // Takes effect on the user's very next request, not when their token expires.
  invalidateUserStatus(userId);
  return serializeUser(updated);
}

export async function listAllListings() {
  const db = getDb();
  const rows = await db
    .select({
      listing: foodListings,
      sellerName: users.name,
      sellerPhone: users.phone,
    })
    .from(foodListings)
    .leftJoin(users, eq(foodListings.sellerId, users.id))
    .orderBy(desc(foodListings.createdAt));
  return rows.map(({ listing, sellerName, sellerPhone }) => ({
    ...serializeListing(listing),
    sellerName,
    sellerPhone,
  }));
}

export async function deleteListing(id: string) {
  return removeListing(id);
}

export async function getStats() {
  const db = getDb();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [[userStats], [sellerStats], [activeListings], [orderStats], [todayOrders]] =
    await Promise.all([
      db.select({ total: count() }).from(users),
      db.select({ total: count() }).from(users).where(eq(users.role, "SELLER")),
      db
        .select({ total: count() })
        .from(foodListings)
        .where(
          and(
            eq(foodListings.isActive, true),
            sql`${foodListings.availableQuantity} > 0`
          )
        ),
      db.select({ total: count() }).from(orders),
      db.select({ total: count() }).from(orders).where(gte(orders.createdAt, startOfDay)),
    ]);

  return {
    totalUsers: userStats.total,
    totalSellers: sellerStats.total,
    activeListings: activeListings.total,
    totalOrders: orderStats.total,
    ordersToday: todayOrders.total,
  };
}

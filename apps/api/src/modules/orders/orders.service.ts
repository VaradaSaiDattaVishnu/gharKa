import { eq, and, or, desc, sql, gte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "../../db/index.js";
import { orders, foodListings, users } from "../../db/schema.js";
import { canTransition, canActorTransition, type OrderStatus } from "@gharka/shared";
import { AppError } from "../../plugins/error-handler.plugin.js";
import type { CreateOrderInput } from "@gharka/shared";

const buyers = alias(users, "buyer");
const sellers = alias(users, "seller");

// Orders are always returned with the dish and both parties attached so the
// clients can render cards, sheets and chat headers without extra lookups.
function selectOrderDetails() {
  return getDb()
    .select({
      order: orders,
      listing: {
        id: foodListings.id,
        title: foodListings.title,
        images: foodListings.images,
        price: foodListings.price,
      },
      buyer: { id: buyers.id, name: buyers.name, avatarUrl: buyers.avatarUrl },
      seller: { id: sellers.id, name: sellers.name, avatarUrl: sellers.avatarUrl },
    })
    .from(orders)
    .leftJoin(foodListings, eq(orders.listingId, foodListings.id))
    .innerJoin(buyers, eq(orders.buyerId, buyers.id))
    .innerJoin(sellers, eq(orders.sellerId, sellers.id));
}

type OrderDetailsRow = Awaited<ReturnType<ReturnType<typeof selectOrderDetails>["execute"]>>[number];

function toOrderDetails(row: OrderDetailsRow) {
  return {
    ...row.order,
    listing: row.listing ? { ...row.listing, price: Number(row.listing.price) } : null,
    buyer: row.buyer,
    seller: row.seller,
  };
}

export type OrderDetails = ReturnType<typeof toOrderDetails>;

export async function getDetails(id: string): Promise<OrderDetails> {
  const [row] = await selectOrderDetails().where(eq(orders.id, id)).limit(1);
  if (!row) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
  }
  return toOrderDetails(row);
}

export async function create(buyerId: string, data: CreateOrderInput) {
  const db = getDb();
  const [listing] = await db
    .select()
    .from(foodListings)
    .where(eq(foodListings.id, data.listingId))
    .limit(1);

  if (!listing || !listing.isActive) {
    throw new AppError(404, "LISTING_NOT_FOUND", "This dish is no longer available");
  }

  if (listing.sellerId === buyerId) {
    throw new AppError(400, "SELF_ORDER", "You can't order your own dish");
  }

  // Reserve the portions atomically: a read-then-write here lets two buyers
  // grab the last portion at the same time and oversell.
  const order = await db.transaction(async (tx) => {
    const [reserved] = await tx
      .update(foodListings)
      .set({
        availableQuantity: sql`${foodListings.availableQuantity} - ${data.quantity}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(foodListings.id, data.listingId),
          eq(foodListings.isActive, true),
          gte(foodListings.availableQuantity, data.quantity),
          sql`(${foodListings.expiresAt} IS NULL OR ${foodListings.expiresAt} > NOW())`
        )
      )
      .returning({ id: foodListings.id });

    if (!reserved) {
      throw new AppError(
        400,
        "INSUFFICIENT_QUANTITY",
        `Only ${listing.availableQuantity} portion(s) left`
      );
    }

    const [created] = await tx
      .insert(orders)
      .values({
        buyerId,
        listingId: data.listingId,
        sellerId: listing.sellerId,
        quantity: data.quantity,
      })
      .returning();
    return created;
  });

  return getDetails(order.id);
}

export async function listForUser(userId: string, view: "buyer" | "seller" | "all") {
  const condition =
    view === "buyer"
      ? eq(orders.buyerId, userId)
      : view === "seller"
        ? eq(orders.sellerId, userId)
        : or(eq(orders.buyerId, userId), eq(orders.sellerId, userId));

  const rows = await selectOrderDetails().where(condition).orderBy(desc(orders.createdAt));
  return rows.map(toOrderDetails);
}

export async function getById(id: string, userId: string, role: string) {
  const order = await getDetails(id);
  if (role !== "ADMIN" && order.buyerId !== userId && order.sellerId !== userId) {
    throw new AppError(403, "FORBIDDEN", "Access denied");
  }
  return order;
}

export async function updateStatus(
  id: string,
  userId: string,
  role: string,
  newStatus: string
) {
  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);

  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
  }

  const isSeller = order.sellerId === userId;
  const isBuyer = order.buyerId === userId;
  if (role !== "ADMIN" && !isSeller && !isBuyer) {
    throw new AppError(403, "FORBIDDEN", "Access denied");
  }

  const currentStatus = order.status as OrderStatus;
  const targetStatus = newStatus as OrderStatus;

  if (!canTransition(currentStatus, targetStatus)) {
    throw new AppError(
      400,
      "INVALID_TRANSITION",
      `Cannot move an order from ${currentStatus} to ${targetStatus}`
    );
  }

  // Admins can moderate any order; otherwise the cook drives preparation and
  // the buyer may only cancel early or confirm the handover.
  const allowed =
    role === "ADMIN" ||
    (isSeller && canActorTransition(currentStatus, targetStatus, "SELLER")) ||
    (isBuyer && canActorTransition(currentStatus, targetStatus, "BUYER"));
  if (!allowed) {
    throw new AppError(
      403,
      "FORBIDDEN_TRANSITION",
      isBuyer ? "Only the cook can do that" : "Only the buyer can do that"
    );
  }

  await db.transaction(async (tx) => {
    // Guard on the current status so two simultaneous updates can't both win
    // (e.g. a double-cancel restoring the portions twice).
    const [updated] = await tx
      .update(orders)
      .set({ status: targetStatus, updatedAt: new Date() })
      .where(and(eq(orders.id, id), eq(orders.status, currentStatus)))
      .returning({ id: orders.id });

    if (!updated) {
      throw new AppError(409, "ORDER_CHANGED", "This order was just updated. Please refresh.");
    }

    if (targetStatus === "CANCELLED") {
      await tx
        .update(foodListings)
        .set({
          availableQuantity: sql`${foodListings.availableQuantity} + ${order.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(foodListings.id, order.listingId));
    }
  });

  return getDetails(id);
}

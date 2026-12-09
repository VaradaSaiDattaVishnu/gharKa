import { eq, and, sql, desc, count } from "drizzle-orm";
import { getDb } from "../../db/index.js";
import { foodListings, orders, users } from "../../db/schema.js";
import { buildDistanceQuery, buildDistanceFilter } from "../../utils/geo-query.js";
import { AppError } from "../../plugins/error-handler.plugin.js";
import type { CreateListingInput, UpdateListingInput, ListingsQuery } from "@gharka/shared";

type ListingRow = typeof foodListings.$inferSelect;

// Drizzle returns DECIMAL columns as strings; the API contract (and both
// clients) treat price/coordinates as numbers.
export function serializeListing<T extends Pick<ListingRow, "price" | "latitude" | "longitude">>(
  row: T
) {
  return {
    ...row,
    price: Number(row.price),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
  };
}

const sellerColumns = {
  sellerName: users.name,
  sellerAvatar: users.avatarUrl,
};

function withSeller<T extends ListingRow & { sellerName: string | null; sellerAvatar: string | null }>(
  row: T
) {
  const { sellerName, sellerAvatar, ...listing } = row;
  return {
    ...serializeListing(listing),
    seller: { id: listing.sellerId, name: sellerName, avatarUrl: sellerAvatar },
  };
}

export async function listNearby(query: ListingsQuery) {
  const db = getDb();
  const { lat, lng, radius, category, cursor, limit } = query;
  const offset = Math.max(0, Number.parseInt(cursor ?? "0", 10) || 0);
  const distanceExpr = buildDistanceQuery(lat, lng);

  const conditions = [
    eq(foodListings.isActive, true),
    eq(users.isActive, true),
    buildDistanceFilter(lat, lng, radius),
    sql`(${foodListings.expiresAt} IS NULL OR ${foodListings.expiresAt} > NOW())`,
    sql`${foodListings.availableQuantity} > 0`,
  ];

  if (category) {
    conditions.push(eq(foodListings.category, category));
  }

  const rows = await db
    .select({
      listing: foodListings,
      distance: distanceExpr,
      ...sellerColumns,
    })
    .from(foodListings)
    .innerJoin(users, eq(foodListings.sellerId, users.id))
    .where(and(...conditions))
    .orderBy(distanceExpr, desc(foodListings.createdAt), foodListings.id)
    .limit(limit + 1)
    .offset(offset);

  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).map(({ listing, distance, sellerName, sellerAvatar }) => ({
    ...withSeller({ ...listing, sellerName, sellerAvatar }),
    distance: Number(distance),
  }));

  return {
    items,
    meta: { cursor: hasMore ? String(offset + limit) : null, hasMore },
  };
}

export async function listBySeller(sellerId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(foodListings)
    .where(eq(foodListings.sellerId, sellerId))
    .orderBy(desc(foodListings.createdAt));
  return { items: rows.map(serializeListing), meta: { hasMore: false, cursor: null } };
}

export async function getById(id: string) {
  const db = getDb();
  const [row] = await db
    .select({ listing: foodListings, ...sellerColumns })
    .from(foodListings)
    .innerJoin(users, eq(foodListings.sellerId, users.id))
    .where(eq(foodListings.id, id))
    .limit(1);
  if (!row) {
    throw new AppError(404, "LISTING_NOT_FOUND", "Listing not found");
  }
  return withSeller({ ...row.listing, sellerName: row.sellerName, sellerAvatar: row.sellerAvatar });
}

export async function create(sellerId: string, data: CreateListingInput) {
  const db = getDb();
  const [listing] = await db
    .insert(foodListings)
    .values({
      sellerId,
      title: data.title,
      description: data.description ?? null,
      images: data.images,
      price: data.price.toString(),
      quantity: data.quantity,
      availableQuantity: data.quantity,
      category: data.category,
      latitude: data.location.latitude.toString(),
      longitude: data.location.longitude.toString(),
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    })
    .returning();
  return serializeListing(listing);
}

export async function update(id: string, sellerId: string, data: UpdateListingInput) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(foodListings)
    .where(and(eq(foodListings.id, id), eq(foodListings.sellerId, sellerId)))
    .limit(1);

  if (!existing) {
    throw new AppError(404, "LISTING_NOT_FOUND", "Listing not found or access denied");
  }

  const updateData: Partial<typeof foodListings.$inferInsert> = { updatedAt: new Date() };
  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.images !== undefined) updateData.images = data.images;
  if (data.price !== undefined) updateData.price = data.price.toString();
  if (data.quantity !== undefined) {
    // `quantity` is the total cooked; keep what's already been ordered reserved.
    const reserved = existing.quantity - existing.availableQuantity;
    if (data.quantity < reserved) {
      throw new AppError(
        400,
        "QUANTITY_BELOW_ORDERED",
        `${reserved} portion(s) are already ordered; quantity can't go below that`
      );
    }
    updateData.quantity = data.quantity;
    updateData.availableQuantity = data.quantity - reserved;
  }
  if (data.category !== undefined) updateData.category = data.category;
  if (data.expiresAt !== undefined) updateData.expiresAt = new Date(data.expiresAt);

  const [listing] = await db
    .update(foodListings)
    .set(updateData)
    .where(eq(foodListings.id, id))
    .returning();
  return serializeListing(listing);
}

// Listings with order history are deactivated rather than deleted: deleting
// would cascade and wipe those orders and their chats for both parties.
export async function removeListing(id: string, sellerId?: string) {
  const db = getDb();
  const where = sellerId
    ? and(eq(foodListings.id, id), eq(foodListings.sellerId, sellerId))
    : eq(foodListings.id, id);

  const [existing] = await db.select().from(foodListings).where(where).limit(1);
  if (!existing) {
    throw new AppError(404, "LISTING_NOT_FOUND", "Listing not found or access denied");
  }

  const [{ total }] = await db
    .select({ total: count() })
    .from(orders)
    .where(eq(orders.listingId, id));

  if (total > 0) {
    await db
      .update(foodListings)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(foodListings.id, id));
    return { deleted: false, deactivated: true };
  }

  await db.delete(foodListings).where(eq(foodListings.id, id));
  return { deleted: true, deactivated: false };
}

export async function toggleActive(id: string, sellerId: string) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(foodListings)
    .where(and(eq(foodListings.id, id), eq(foodListings.sellerId, sellerId)))
    .limit(1);

  if (!existing) {
    throw new AppError(404, "LISTING_NOT_FOUND", "Listing not found or access denied");
  }

  const [listing] = await db
    .update(foodListings)
    .set({ isActive: !existing.isActive, updatedAt: new Date() })
    .where(eq(foodListings.id, id))
    .returning();
  return serializeListing(listing);
}

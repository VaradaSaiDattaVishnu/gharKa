import { sql } from "drizzle-orm";
import { foodListings } from "../db/schema.js";

// Column references are table-qualified: listing queries join `users`, which
// has its own latitude/longitude columns, so bare names are ambiguous and
// Postgres rejects the whole query.
export function buildDistanceQuery(lat: number, lng: number) {
  return sql<number>`(
    6371000 * acos(
      LEAST(1.0, GREATEST(-1.0,
        cos(radians(${lat})) * cos(radians(${foodListings.latitude})) *
        cos(radians(${foodListings.longitude}) - radians(${lng})) +
        sin(radians(${lat})) * sin(radians(${foodListings.latitude}))
      ))
    )
  )`;
}

export function buildDistanceFilter(lat: number, lng: number, radiusMeters: number) {
  return sql`${buildDistanceQuery(lat, lng)} <= ${radiusMeters}`;
}

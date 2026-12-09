// Seeds demo accounts + dishes for local presentations.
//
//   pnpm --filter @gharka/api run db:seed-demo
//
// Only touches the demo phone numbers below (their listings, orders and chats
// are reset); every other row is left alone. Refuses to run against a
// non-local database unless SEED_ALLOW_REMOTE=true.
import "dotenv/config";
import { inArray } from "drizzle-orm";
import { getDb, closeDb } from "../src/db/index.js";
import { users, foodListings } from "../src/db/schema.js";

const url = process.env.DATABASE_URL ?? "";
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
if (!["localhost", "127.0.0.1"].includes(host) && process.env.SEED_ALLOW_REMOTE !== "true") {
  console.error(
    `Refusing to seed ${host || "an unknown database"}. Point DATABASE_URL at a local database, ` +
      "or set SEED_ALLOW_REMOTE=true if you really mean it."
  );
  process.exit(1);
}

// Freely licensed photos from Wikimedia Commons (credits below), loaded
// directly by the browser.
//   Chicken Hyderabadi Biryani — CC BY-SA 4.0, commons.wikimedia.org/wiki/File:Chicken_Hyderabadi_Biryani.JPG
//   Gulab Jamun as a Diwali Sweet — CC BY-SA 4.0, commons.wikimedia.org/wiki/File:Gulab_Jamun_as_a_Diwali_Sweet.jpg
//   Kerala fish curry — CC BY-SA 2.0, commons.wikimedia.org/wiki/File:Kerala_fish_curry_(2303829166).jpg
//   Masala dosa 01 — CC BY-SA 4.0, commons.wikimedia.org/wiki/File:Masala_dosa_01.jpg
const IMG = (path: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}`;

// Gachibowli, Hyderabad — all within ~600 m of each other.
const DEMO_USERS = [
  { key: "admin", phone: "+919000000001", name: "Anita Rao", role: "ADMIN", lat: 17.4401, lng: 78.3489 },
  { key: "priya", phone: "+919000000002", name: "Priya Sharma", role: "SELLER", lat: 17.4415, lng: 78.3502 },
  { key: "lakshmi", phone: "+919000000003", name: "Lakshmi Iyer", role: "SELLER", lat: 17.4372, lng: 78.3455 },
  { key: "rahul", phone: "+919000000004", name: "Rahul Verma", role: "BUYER", lat: 17.4398, lng: 78.3481 },
  { key: "meera", phone: "+919000000005", name: "Meera Nair", role: "BUYER", lat: 17.442, lng: 78.347 },
] as const;

const DEMO_LISTINGS = [
  { seller: "priya", title: "Hyderabadi Chicken Biryani", description: "Dum-cooked with saffron, fried onions and raita on the side. Serves one.", price: 220, quantity: 8, category: "RICE_DISHES", image: "c/c0/Chicken_Hyderabadi_Biryani.JPG/960px-Chicken_Hyderabadi_Biryani.JPG" },
  { seller: "priya", title: "Gulab Jamun (6 pcs)", description: "Soft khoya jamuns soaked in cardamom syrup.", price: 120, quantity: 10, category: "SWEETS", image: "6/61/Gulab_Jamun_as_a_Diwali_Sweet.jpg/960px-Gulab_Jamun_as_a_Diwali_Sweet.jpg" },
  { seller: "lakshmi", title: "Kerala Fish Curry", description: "Coconut & kokum fish curry, mildly spicy. Pairs well with rice.", price: 260, quantity: 5, category: "CURRIES", image: "b/ba/Kerala_fish_curry_%282303829166%29.jpg/960px-Kerala_fish_curry_%282303829166%29.jpg" },
  { seller: "lakshmi", title: "Masala Dosa", description: "Crisp dosa with potato masala, coconut chutney and sambar. Breakfast till 11.", price: 90, quantity: 3, category: "TIFFIN", image: "4/43/Masala_dosa_01.jpg/960px-Masala_dosa_01.jpg" },
] as const;

async function main() {
  const db = getDb();
  const phones = DEMO_USERS.map((u) => u.phone);

  // Removing the demo users cascades to their listings, orders and messages.
  await db.delete(users).where(inArray(users.phone, phones));

  const ids: Record<string, string> = {};
  for (const u of DEMO_USERS) {
    const [row] = await db
      .insert(users)
      .values({
        phone: u.phone,
        name: u.name,
        role: u.role,
        latitude: String(u.lat),
        longitude: String(u.lng),
        location: "Gachibowli, Hyderabad",
      })
      .returning({ id: users.id });
    ids[u.key] = row.id;
  }

  for (const l of DEMO_LISTINGS) {
    const seller = DEMO_USERS.find((u) => u.key === l.seller)!;
    await db.insert(foodListings).values({
      sellerId: ids[l.seller],
      title: l.title,
      description: l.description,
      images: [IMG(l.image)],
      price: String(l.price),
      quantity: l.quantity,
      availableQuantity: l.quantity,
      category: l.category,
      latitude: String(seller.lat),
      longitude: String(seller.lng),
    });
  }

  console.log("Seeded demo accounts (log in with ENABLE_DEV_LOGIN=true):");
  for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(6)} ${u.name.padEnd(13)} ${u.phone}`);
  console.log(`  + ${DEMO_LISTINGS.length} dishes around Gachibowli, Hyderabad`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());

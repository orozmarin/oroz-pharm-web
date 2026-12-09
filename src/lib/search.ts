import { getPayload } from "payload";
import config from "@payload-config";
import type { Pool } from "pg";
import type { Product } from "@/types/views";
import { getCijeneZaKartice } from "@/lib/cjenik";
import { cleanText, displayName, getImageUrl } from "@/lib/utils";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=400&q=80";
const SIMILARITY_THRESHOLD = 0.3;

export interface SearchResult {
  products: Product[];
  total: number;
  /** ISO datum cjenika; null ako nijedan rezultat nema cijenu. */
  cijenaDatum?: string | null;
}

const MATCH_SQL = `
  SELECT p.id AS id
  FROM products p
  LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
  WHERE p.name ILIKE '%' || $1 || '%'
     OR m.name ILIKE '%' || $1 || '%'
     OR similarity(p.name, $1) > $2
     OR similarity(m.name, $1) > $2
  ORDER BY GREATEST(similarity(p.name, $1), COALESCE(similarity(m.name, $1), 0)) DESC, p.name ASC
  LIMIT $3 OFFSET $4
`;

const COUNT_SQL = `
  SELECT COUNT(*)::int AS total
  FROM products p
  LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
  WHERE p.name ILIKE '%' || $1 || '%'
     OR m.name ILIKE '%' || $1 || '%'
     OR similarity(p.name, $1) > $2
     OR similarity(m.name, $1) > $2
`;

export async function searchProducts(
  rawQuery: string,
  {
    limit = 8,
    offset = 0,
    countTotal = true,
    withPrices = false,
  }: { limit?: number; offset?: number; countTotal?: boolean; withPrices?: boolean } = {}
): Promise<SearchResult> {
  const q = rawQuery.trim();
  if (q.length < 2) return { products: [], total: 0 };

  const payload = await getPayload({ config });
  const pool = (payload.db as unknown as { pool: Pool }).pool;

  // WHERE uses bare similarity() (NULL is falsy, so unmatched manufacturers are excluded correctly);
  // ORDER BY coalesces NULL to 0 so unmatched manufacturers sort last rather than erroring.
  const matchRes = await pool.query<{ id: number }>(MATCH_SQL, [q, SIMILARITY_THRESHOLD, limit, offset]);

  let total = 0;
  if (countTotal) {
    const countRes = await pool.query<{ total: number }>(COUNT_SQL, [q, SIMILARITY_THRESHOLD]);
    total = countRes.rows[0]?.total ?? 0;
  }

  const ids = matchRes.rows.map((r) => r.id);
  if (!countTotal) total = ids.length;
  if (ids.length === 0) return { products: [], total };

  // Hidracija kroz Payload radi reuse-a media/URL logike (R2) i relacija.
  const { docs } = await payload.find({
    collection: "products",
    where: { id: { in: ids } },
    depth: 1,
    limit: ids.length,
  });

  // Sačuvaj SQL poredak (relevantnost).
  const byId = new Map(docs.map((d) => [Number(d.id), d]));
  const ordered = ids
    .map((id) => byId.get(id))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));
  const { datum: cijenaDatum, cijene } = withPrices
    ? await getCijeneZaKartice(ordered.map((d) => d.luceedArtikli))
    : { datum: null, cijene: [] as never[] };
  const products: Product[] = ordered.map((doc, i) => ({
      cijena: cijene[i] ?? undefined,
      id: String(doc.id),
      slug: doc.slug,
      categorySlug:
        typeof doc.category === "object" && doc.category !== null
          ? doc.category.slug
          : "",
      subcategoryId:
        typeof doc.subcategory === "object" && doc.subcategory !== null
          ? String(doc.subcategory.id)
          : String(doc.subcategory ?? ""),
      name: displayName(doc.name),
      manufacturer:
        typeof doc.manufacturer === "object" && doc.manufacturer !== null
          ? doc.manufacturer.name
          : "",
      description: cleanText(doc.description),
      instructions: doc.instructions,
      // Za perad se šalje prazan string kad fotke nema (dvije šifre trenutno
      // nemaju fotku), isti obrazac kao src/app/(site)/proizvodi/[category]/page.tsx:152.
      // Napomena: ProductCard.tsx (renderira /proizvodi/pretraga) ima svoj
      // `product.image || FALLBACK_IMAGE`, pa prazan string tu ipak završi
      // na istoj wheat-field slici - to je izvan opsega ovog fixa. Ostaje
      // ovako da podaci budu dosljedni s kategorijskom stranicom.
      image: getImageUrl(
        doc.image,
        (typeof doc.category === "object" && doc.category !== null
          ? doc.category.slug
          : "") === "perad"
          ? ""
          : FALLBACK_IMAGE
      ),
    }));

  return { products, total, cijenaDatum };
}

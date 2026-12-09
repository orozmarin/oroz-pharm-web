// Stvara tablicu za polje "Artikli u Luceedu" (Products.luceedArtikli) i upiše
// veze proizvod -> šifra iz luceed-sifre.json. Idempotentno: može se pokrenuti
// više puta, veze iz JSON-a se prepišu, ručno dodani proizvodi ostaju.
// Produkcija nema automatski push sheme, pa se pokreće jednom prije deploya.
//
//   node src/scripts/add-luceed-artikli.mjs
//
// DATABASE_URI se uzima iz okoline ili iz .env.local / .env / .env.production.
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";

const dir = path.dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  if (process.env.DATABASE_URI) return;
  for (const f of [".env.local", ".env", ".env.production"]) {
    const p = path.resolve(dir, "../..", f);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split("\n")) {
      const m = line.match(/^\s*DATABASE_URI\s*=\s*(.*)\s*$/);
      if (m) {
        process.env.DATABASE_URI = m[1].replace(/^["']|["']$/g, "");
        return;
      }
    }
  }
}
loadEnv();
if (!process.env.DATABASE_URI) {
  console.error("DATABASE_URI nije pronađen.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URI });

const ddl = [
  `CREATE TABLE IF NOT EXISTS products_luceed_artikli (
     _order integer NOT NULL,
     _parent_id integer NOT NULL,
     id varchar PRIMARY KEY NOT NULL,
     sifra varchar NOT NULL,
     oznaka varchar
   );`,
  `DO $$ BEGIN
     ALTER TABLE products_luceed_artikli
       ADD CONSTRAINT products_luceed_artikli_parent_id_fk
       FOREIGN KEY (_parent_id) REFERENCES products(id) ON DELETE CASCADE ON UPDATE NO ACTION;
   EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `CREATE INDEX IF NOT EXISTS products_luceed_artikli_order_idx ON products_luceed_artikli (_order);`,
  `CREATE INDEX IF NOT EXISTS products_luceed_artikli_parent_id_idx ON products_luceed_artikli (_parent_id);`,
];

async function main() {
  for (const sql of ddl) await pool.query(sql);
  console.log("✓ tablica products_luceed_artikli spremna");

  const veze = JSON.parse(fs.readFileSync(path.join(dir, "luceed-sifre.json"), "utf8"));
  const client = await pool.connect();
  let proizvoda = 0;
  let artikala = 0;
  const nepoznati = [];
  try {
    await client.query("BEGIN");
    // Veze koje su naknadno ocijenjene kao pogrešne i uklonjene iz JSON-a.
    await client.query(
      `DELETE FROM products_luceed_artikli WHERE _parent_id IN (SELECT id FROM products WHERE slug = ANY($1))`,
      [["hussar-od", "skare-za-zivicu"]]
    );
    for (const { slug, luceedArtikli } of veze) {
      const { rows } = await client.query("SELECT id FROM products WHERE slug = $1", [slug]);
      if (!rows[0]) {
        nepoznati.push(slug);
        continue;
      }
      const parent = rows[0].id;
      await client.query("DELETE FROM products_luceed_artikli WHERE _parent_id = $1", [parent]);
      let order = 1;
      for (const a of luceedArtikli) {
        await client.query(
          "INSERT INTO products_luceed_artikli (_order, _parent_id, id, sifra, oznaka) VALUES ($1,$2,$3,$4,$5)",
          [order++, parent, randomBytes(12).toString("hex"), a.sifra, a.oznaka || null]
        );
        artikala++;
      }
      proizvoda++;
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  console.log(`✓ povezano ${proizvoda} proizvoda (${artikala} artikala)`);
  if (nepoznati.length) console.log("! nema u bazi:", nepoznati.join(", "));
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

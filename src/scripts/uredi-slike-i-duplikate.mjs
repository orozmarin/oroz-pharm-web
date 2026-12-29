#!/usr/bin/env node
/**
 * Jednokratno: nova slika za Hussar Star + brisanje duplikata Sivanto Energy (slika 5 L).
 * Koristi Payload REST API (kao seed skripte).
 *
 * ADMIN_EMAIL=... ADMIN_PASSWORD=... node src/scripts/uredi-slike-i-duplikate.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.dirname(fileURLToPath(import.meta.url))
const API = process.env.API_BASE ?? 'https://www.orozpharm.hr'
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Postavi ADMIN_EMAIL i ADMIN_PASSWORD.')
  process.exit(1)
}

const j = async (res) => {
  if (!res.ok) throw new Error(`${res.url} → ${res.status}: ${await res.text()}`)
  return res.json()
}

const { token } = await j(
  await fetch(`${API}/api/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  })
)
const auth = { Authorization: `JWT ${token}` }
const find = async (slug) => {
  const r = await j(await fetch(`${API}/api/products?where[slug][equals]=${slug}&depth=0&limit=1`, { headers: auth }))
  return r.docs[0]
}

// 1) Hussar Star — nova slika
const star = await find('hussar-star')
if (!star) throw new Error('Nema proizvoda hussar-star')
const form = new FormData()
form.append('file', new Blob([fs.readFileSync(path.join(dir, 'slike/hussar-star.png'))], { type: 'image/png' }), 'hussar-star-logo.png')
form.append('_payload', JSON.stringify({ alt: 'Hussar Star' }))
const media = await j(await fetch(`${API}/api/media`, { method: 'POST', headers: auth, body: form }))
await j(
  await fetch(`${API}/api/products/${star.id}`, {
    method: 'PATCH',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: media.doc.id }),
  })
)
console.log('✅ Hussar Star: slika zamijenjena')

// 2) Sivanto Energy (5 L slika) — briši samo ako postoji verzija s 1 L
const dup = await find('sivanto-energy')
if (!dup) {
  console.log('ℹ️  sivanto-energy ne postoji (već obrisan)')
} else if (!(await find('sivanto-energy-1l'))) {
  console.log('⚠️  sivanto-energy-1l ne postoji — ne brišem ništa')
} else {
  await j(await fetch(`${API}/api/products/${dup.id}`, { method: 'DELETE', headers: auth }))
  console.log('✅ Obrisan duplikat sivanto-energy (5 L)')
}

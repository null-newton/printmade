// Lists the products on your Print API account, to fill in PRINTAPI_IDS in src/shop/catalog.ts.
//   PRINTAPI_CLIENT_ID=… PRINTAPI_CLIENT_SECRET=… node scripts/printapi-products.mjs [filter]
// PRINTAPI_BASE_URL defaults to the test environment.
const base = (process.env.PRINTAPI_BASE_URL ?? 'https://test.printapi.nl/v2').replace(/\/+$/, '')
const { PRINTAPI_CLIENT_ID: id, PRINTAPI_CLIENT_SECRET: secret } = process.env
if (!id || !secret) { console.error('Set PRINTAPI_CLIENT_ID and PRINTAPI_CLIENT_SECRET'); process.exit(1) }
const filter = (process.argv[2] ?? '').toLowerCase()

const auth = await fetch(`${base}/oauth`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
})
if (!auth.ok) { console.error('oauth failed', auth.status, await auth.text()); process.exit(1) }
const { access_token } = await auth.json()

for (let offset = 0; ; offset += 100) {
  const res = await fetch(`${base}/products?limit=100&offset=${offset}`, { headers: { Authorization: `Bearer ${access_token}`, Accept: 'application/json' } })
  if (!res.ok) { console.error('products failed', res.status, await res.text()); process.exit(1) }
  const page = await res.json()
  for (const p of page.results) if (!filter || `${p.id} ${p.name}`.toLowerCase().includes(filter)) console.log(`${p.id.padEnd(40)} ${p.name}`)
  if (page.results.length < 100) break
}

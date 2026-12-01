# Launching the print shop

Use this checklist to move the shop on the live site from **mock** (a fake payment page,
no real orders) to **real orders through Print API**. For the one-time Supabase and Print
API setup, see "Print shop setup" in the [README](README.md).

## Where things stand

| Piece | Now | Live |
| --- | --- | --- |
| Shop on printmade.zacsvae.com | `mock`: the `VITE_SHOP_BACKEND` repository variable is unset | `supabase` |
| Edge Functions `shop`, `printapi-webhook` | deployed, talking to Print API's **test** environment | talking to Print API's live environment |
| `SITE_ORIGINS` secret | `https://printmade.zacsvae.com,http://localhost:5174` | unchanged |
| Print file cleanup | see step 1 below | running nightly |

Keep the site on `mock` until steps 1–5 are done. If the site is built with `supabase`
while the functions still use Print API's test environment, real visitors can "pay" on a
test payment page for orders that are never charged or printed.

## 1. Set up the nightly print file cleanup

Print files are uploaded when a print goes into the cart and would otherwise stay
forever. `cleanup-print-files` deletes files older than 60 days, except files of orders
placed in the last 30 days. Print API downloads an order's files within minutes, so it
doesn't need them after that. A customer whose cart print has expired is told at checkout
to add it to the cart again.

1. Make a random secret, and store it for the function:

   ```sh
   openssl rand -hex 32
   supabase secrets set CLEANUP_SECRET=<that secret>
   ```

2. Deploy the function, then apply the migration. It enables `pg_cron` and `pg_net`, adds
   `print_files_to_clean`, and schedules the job for 03:17 UTC every night.

   ```sh
   supabase functions deploy cleanup-print-files
   supabase db push
   ```

3. In the SQL Editor, give the job the project URL and the same secret:

   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   select vault.create_secret('<that secret>', 'print_files_cleanup_secret');
   ```

4. Check it with a dry run, which only counts what would be deleted:

   ```sh
   curl -X POST https://<project-ref>.supabase.co/functions/v1/cleanup-print-files \
     -H 'x-cleanup-secret: <that secret>' -H 'Content-Type: application/json' \
     -d '{"dryRun": true}'
   ```

   After the first night, `select * from cron.job_run_details order by start_time desc limit 5;`
   shows the runs, and the function's logs say how many files were deleted.

## 2. Get a live Print API account

Ask Print API for a live account. The test keys only work against `test.printapi.nl`.

## 3. Set up the live Print API portal

Do this in the **live** portal, as you did in the test portal:

- **Applications → Configure:** turn on the payment screen (payment links).
- **Webhook URL:** `https://<project-ref>.supabase.co/functions/v1/printapi-webhook`
- **Product offers:** set sale prices so that each product plus its options adds up to the
  prices on the site (`SPECS` in `src/shop/catalog.ts`):

  | Size | Product + options | Customer pays |
  | --- | --- | --- |
  | A4 | `poster_a4_sta`, paper `uncoated_210` | €19.95 |
  | A3 | `poster_a3_sta`, paper `uncoated_210` | €24.95 |
  | A2 | `poster_a2_sta`, finish `laminate_gloss` | €34.95 |
  | 50 × 70 | `poster_50x70` | €39.95 |
  | Framed 30 × 40 | `foto_in_lijst_30x40` | €29.99 |
  | Framed 40 × 50 | `foto_in_lijst_40x50` | €39.99 |
  | Framed 50 × 70 | `foto_in_lijst_50x70` | €52.99 |
  | Textile 30 × 30 | `textielposter_30x30_vierkant` | €18.99 |
  | Textile 40 × 40 | `textielposter_40x40_vierkant` | €23.99 |
  | Textile 60 × 60 | `textielposter_60x60_vierkant` | €33.99 |

  If Print API charges a different amount, the `shop` function cancels the order and the
  customer sees "Our prices have just changed".

- Check that the live account offers the same products:

  ```sh
  PRINTAPI_BASE_URL=<live URL> PRINTAPI_CLIENT_ID=… PRINTAPI_CLIENT_SECRET=… node scripts/printapi-products.mjs poster
  ```

## 4. Point the functions at the live environment

```sh
supabase secrets set PRINTAPI_BASE_URL=<live URL from Print API> \
  PRINTAPI_CLIENT_ID=<live id> PRINTAPI_CLIENT_SECRET=<live secret>
```

Functions pick up new secrets without being redeployed. From this moment, orders placed
from a local dev server running with `VITE_SHOP_BACKEND=supabase` are **real orders**.

## 5. Place one real order

From a local dev server with `VITE_SHOP_BACKEND=supabase` in `.env`, order a cheap print
(A4 to your own address) and pay for it. Check that:

- you come back to `#/order/<id>` and it says **Paid**,
- the row in `public.shop_orders` has `checkout_status = 'Successful'`,
- the order shows in the Print API portal with the right file and price,
- later, the webhook moves the status to Processing and Shipped, with a tracking link.

## 6. Switch the live site over

```sh
gh variable set VITE_SHOP_BACKEND --body supabase
gh workflow run deploy.yml
```

When the deploy has finished, open printmade.zacsvae.com: checkout should no longer show
"Test mode".

## Going back to mock

```sh
gh variable delete VITE_SHOP_BACKEND
gh workflow run deploy.yml
```

Orders already placed keep working: the order pages and the webhook only need the
Supabase functions.

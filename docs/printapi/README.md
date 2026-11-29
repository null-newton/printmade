# Print API docs (offline copy)

Mirrored on 2026-11-29 from https://portal.printapi.nl/test/docs (the public version, so no account keys are included).

## Structure

- `nl/` and `en/`: the docs as Markdown, one folder per code language (`php/`, `csharp/`, `http/`). The prose is the same in each; only the code examples differ. For a JS/TS backend, **`http/`** is the most useful.
- `api-reference.md`: readable summary of all endpoints and schemas, generated from the OpenAPI spec.
- `openapi-v2.json`: full OpenAPI spec (https://test.printapi.nl/v2/openapi/v2.json).
- `html/`: the original HTML pages, kept as a fallback.

## Sections

| # | Section | NL (HTTP) | EN (HTTP) |
|---|---|---|---|
| 01 | General | [nl](nl/http/01-general.md) | [en](en/http/01-general.md) |
| 02 | Libraries | [nl](nl/http/02-libraries.md) | [en](en/http/02-libraries.md) |
| 03 | Authentication (OAuth client credentials) | [nl](nl/http/03-auth.md) | [en](en/http/03-auth.md) |
| 04 | Ordering | [nl](nl/http/04-order.md) | [en](en/http/04-order.md) |
| 05 | File transfer | [nl](nl/http/05-files.md) | [en](en/http/05-files.md) |
| 06 | Payment / checkout | [nl](nl/http/06-checkout.md) | [en](en/http/06-checkout.md) |
| 07 | Statuses (incl. callbacks) | [nl](nl/http/07-statuses.md) | [en](en/http/07-statuses.md) |
| 08 | Track & Trace | [nl](nl/http/08-tracktrace.md) | [en](en/http/08-tracktrace.md) |
| 09 | Shipping costs | [nl](nl/http/09-shipping.md) | [en](en/http/09-shipping.md) |
| 10 | Error handling | [nl](nl/http/10-errors.md) | [en](en/http/10-errors.md) |

Test base URL: `https://test.printapi.nl/v2`. You request a live account from the dashboard once the integration is finished; the docs don't give the live URL.

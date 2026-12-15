# Merchant operations

## First opening

- Use a unique owner account. Enable authenticator MFA in the profile, save the setup secret in a protected recovery vault and check another sign-in before ending the original session. No owner recovery codes are bundled.
- Have each staff member register with a verified business address. Owner controls role assignments and permissions. Manager, Operations and Editor are distinct from Owner. Check the actual grants before assignment. Revoke sessions and disable departed staff.
- Set brand, logo, contact, links, support channels, colours, homepage sections and their order. Replace illustrative photos, default copy and films with approved creative. Review English and Thai separately on mobile.
- Add images to Media and set descriptive alternative text. Add a product manually or use the CSV template. Enter UTF-8 text, unique IDs and SKUs, integer stock and THB prices. Import at most 200 new products per file with one starting variant and a public Media URL. Review hidden products, add options, descriptions, care, weight and gallery, then activate. Verify stock for each SKU. Keep historical SKU identifiers stable.
- Publish About, care, contact information and policy pages. Required policy identifiers are terms, privacy, shipping, returns and cookies. Supply both languages. Use one Group|Question|Answer per FAQ line and review the resulting groups. Preview scheduled articles against the intended timezone.
- Configure delivery zones, province aliases, fee thresholds, weight rates, tax treatment and coupons. A fresh store has zero default shipping and tax. Confirm those values before opening. Check both a Bangkok and a remote address. Validate postal suggestions with the carrier.
- Enable COD only for supported locations. For transfer, enter merchant-approved bank instructions. Treat a slip as evidence to check against the bank statement.

## Daily queue

1. Every new order starts Pending. Check payment, phone, delivery and stock. Approve or reject in Orders. A payment success alone does not approve fulfillment.
2. For Stripe wait for the signed webhook. Compare settlement with the provider. For transfers verify receipt independently. COD collection is a separate step.
3. Update fulfillment and tracking when the carrier accepts the parcel. Mark delivery after confirmation. Customers can check their account and invoice. Tracking updates are manual.
4. For returns inspect goods and check previous refunds. Record manual COD or transfer refunds only after sending funds through the bank. Check Stripe refund status before retrying. Reconcile provider records, gift credit, inventory and net amounts daily.
5. Moderate verified reviews, review contact submissions, monitor low stock and check the mail outbox. A worker retries failed deliveries with backoff, up to six attempts. Investigate persistent failures before manual resend.

## Data and recovery

app contains storefront, admin and API routes. lib contains commerce, access, email, TOTP, PDF, SEO and database logic. POST /api/shop dispatches named operations. /api/webhook handles Stripe. database/001.sql defines indexed projections for products, SKUs, orders and lines. The loom table stores canonical JSON records, including order snapshots. Use application writes to keep projections consistent.

Run npm run db:backup on a schedule. Protect backups as confidential customer and authentication data. The JSON digest detects accidental corruption. It does not encrypt the file. Encrypt offsite and retain native database snapshots as well. Back up deployment secrets separately.

For recovery stop writes and workers. Point a separate installation at a fresh empty database with SAMPLE_DATA=false and PAYMENT_MODE=test. Before admin creation run npm run db:restore -- backups/loom-REPLACE.json with the real filename. Check counts, invoices, inventory and sign-in. Do not send restored mail until reconciled. Test the switch and keep the original database for rollback.

For an older installation preserve the entire old folder and a consistent database snapshot. Test migration on a copy only. Legacy or sample databases without a clean origin are blocked in live mode. Move approved stock into a clean database and arrange a reviewed mapping for existing customers and orders. No automatic legacy cutover is included.

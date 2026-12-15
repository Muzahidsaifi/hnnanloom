# Launch checklist

This source has no live keys or deploy target. A successful preflight checks configuration presence only. Keep staging access restricted, with its own database, mail recipients and Stripe sandbox.

## Hosting

Use Node 24.24.x, a persistent PostgreSQL database and an HTTPS origin. render.yaml is a staging web service template. Plan availability and costs depend on the host. Provide DATABASE_URL and APP_URL without a trailing slash. Handle secrets in the host's settings. Use a private repository. Never publish SQLite data. Set SAMPLE_DATA=false before first database access. Use npm ci and npm run build, then npm run db:migrate and npm run admin:create once in a private terminal using the same database settings. Start the web service with npm start. Run npm run jobs:work in a separate process with the same environment or schedule npm run jobs:run every minute. The supplied web service alone does not provision the database or worker.

Configure TLS, trusted proxy IP handling, edge rate limits, private database connectivity, monitoring, log redaction and encrypted backups. Check uptime and webhook availability. Keep test orders separate from production. Review capacity under expected traffic before scaling. A single sleeping preview instance is unsuitable for continuous order processing.

## Credentials and acceptance

1. Set MAIL_FROM and one of SMTP_URL or RESEND_API_KEY. Set OTP_PREVIEW=false and ORDER_EMAILS=true. Verify sender configuration with the provider. Test registration, login, reset, status messages and resend against a real inbox.
2. Use PAYMENT_MODE=test, STRIPE_SECRET_KEY with sk_test_ prefix and STRIPE_WEBHOOK_SECRET for that endpoint. Point Stripe to https://YOUR-DOMAIN/api/webhook. Subscribe to checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, refund.updated and refund.failed. For a local sandbox with Stripe CLI use stripe listen --forward-to http://127.0.0.1:3000/api/webhook and its own whsec_ secret. Restart after changing settings.
3. Enable PROMPTPAY=true only after confirming eligibility with the Thailand merchant account. Verify THB amounts, paid, cancelled and expired checkouts, delayed status, duplicate event and refund reconciliation. Test with Stripe-hosted checkout. The built-in simulation never moves money.
4. Verify approved inventory, branding, all policy translations, tax and delivery settings, customer support contacts, consent, invoice wording and return handling with the merchant. Obtain approval. Configure staff MFA and confirm least privilege.
5. Use a separate clean production database. Replace sandbox keys with merchant live keys and the matching production endpoint secret. Set PAYMENT_MODE=live and MERCHANT_APPROVED=true only after approval. Run npm run preflight in a restricted environment. Exit code 2 indicates missing items. Rebuild and restart web and worker after configuration changes.
6. Before public opening obtain authorization for a controlled live order. Reconcile settlement, receipt, fulfillment and refund. Document the responsible person and results. If any check fails keep checkout restricted and reconcile pending payments before any rollback.

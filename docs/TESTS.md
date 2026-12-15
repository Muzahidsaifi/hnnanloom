# Verification record | 15 December 2026

Linux, Node 24.24.0, Chromium. A separate clean source copy installed from npm lockfiles using the local package cache. Production build, seven unit tests and all three integration suites passed. The default blank database correctly reported pending launch settings.

## Reproduce

In a disposable extracted folder before setup, with ports 3456 and 2526 free, run in CMD with the actual Chrome executable path.

```cmd
npm ci
npm ci --prefix qa
npm test
npm run build
set "CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe"
npm run test:integration
```

The runner uses temporary SQLite databases with randomly generated owner passwords. It blocks local environment files, uses a loopback SMTP receiver and seeds fixtures only for selected suites. Run only on a private test machine. Browser tests can leave screenshots and invoice files. Do not deploy the test directory.

## Results

- Unit tests passed for pricing, coupon rules, invalid quantity, provincial delivery, signed Stripe event fixtures, mismatched and repeated events, approval after payment, stock release and OTP expiry, session binding and reuse.
- Fresh merchant suite passed for empty state, CSV import, protected media, publishing, revisions, access checks, simultaneous last-unit checkout, gift credit, partial and remaining refund records, over-refund rejection, PDF, reports, staff controls, structured data and MFA.
- Local SMTP registration, profile, saved address, pending COD, rejection and restoration, fulfillment, purchase review, return, password reset, OTP login and transfer slip approval passed. The customer flow also passed on a temporary PostgreSQL instance before the final live-only verification guards.
- Chromium checked homepage widths 320, 360, 390, 412, 768, 1024, 1366 and 1920. Other checks included Thai rendering, footer overflow, order placement, invoice access control, cancellation, media upload and product update. These checks do not cover every page at every width.
- A separate backup and restore rehearsal loaded 40 records into a blank SQLite database. Migration and one worker cycle ran successfully.

## Scope and open acceptance

The implementation uses JavaScript, Next.js and a hybrid document/relational database instead of PHP/PDO. Some staff labels and validation text remain English. Category and navigation controls follow the implemented storefront structure. Unlimited nested category and menu editing, full campaign automation and live carrier synchronization are outside the delivered functionality. Testing does not establish full parity with every item in the original feature list.

No Windows-native execution, public domain deployment, external inbox delivery, Stripe network transaction, PromptPay scan, bank settlement, carrier pickup, independent security assessment or production load test was performed. The PDF is a store invoice template. Merchant review of tax, policy and invoice requirements remains open.

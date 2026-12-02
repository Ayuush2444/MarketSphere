# Known limitations

- Payment and carrier adapters are local simulations. Email uses a local customer inbox and image storage uses PostgreSQL. Provider-specific production adapters remain open.
- The recommendation route uses the viewed category and paid item popularity. Persistent behavioral signals and caching are pending.
- Catalog and variant management include seller controls and image uploads. Full moderation, feed ingestion, address editing, settlement exports and some role-specific controls require additional work.
- Demo pricing uses a fixed 7.5% tax and flat local shipping rates. Returns refund merchandise value after allocated coupon discounts.
- The browser checkout is a single Next.js route with client-side view state. Navigating directly to a product or dashboard permalink is pending.
- Test coverage is reported for the exercised API code. High-volume load, broader multi-seller and adversarial boundary cases, untested operational paths and full report coverage are pending.
- Only local runtime checks are attested. No deployment, Git commits, GitHub operations or external review took place.

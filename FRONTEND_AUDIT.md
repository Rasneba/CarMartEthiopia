# FRONTEND_AUDIT

## Scope
- Audited: `app/page.tsx`, `app/cars/page.tsx`, `app/cars/[id]/page.tsx`, `app/layout.tsx`, `app/globals.css`, `components/Header.tsx`, `components/BottomNav.tsx`, `components/QuickSearch.tsx`, `components/VehicleCard.tsx`, `components/InventoryView.tsx`, `components/VehicleGallery.tsx`, `components/ContactActions.tsx`, `components/Footer.tsx`, `lib/vehicles.ts`.
- Production recovery state preserved: no schema/data changes, no route/API/business-logic rewrites in this pass.

## Key Defects / AI-Slop Risks
- **Visual identity drift**: current theme is green/brass; not aligned to requested charcoal/black/warm white/champagne editorial direction. Needs token-level retheme, not page rewrites.
- **Homepage hero copy/layout**: strong but generic; CTA/search hierarchy can feel templated. Hero trust strip and category treatment need tighter editorial spacing.
- **Vehicle cards**: functional but still dense; repeated metadata and badge treatment can feel component-library generic. Needs cleaner image-led hierarchy and calmer metadata.
- **Inventory page**: sticky controls and filter chips are usable but visually utilitarian; result summary/demo notice needs more premium editorial treatment.
- **Vehicle detail**: information architecture exists, but page has many boxed sections and demo/contact notes compete with price/seller CTA; gallery/actions need refinement.
- **Mobile nav**: bottom nav includes generic labels/icons and competes with sticky contact bar on detail pages; needs tighter app-like behavior.
- **Typography/spacing**: many micro font sizes (8-11px) in dashboards/cards reduce premium feel; headings and metadata need consistent scale.
- **Components**: some naming differs from requested (`InventoryView` vs `VehicleSearch/Filters` split already partial). Avoid churn; refactor only where it improves clarity.
- **Motion/accessibility**: reduced-motion rule exists; hover/focus styles need consistency after retheme.
- **Content trust**: `DEMO_NOTICE`/demo wording still appears in public UI (`lib/vehicles.ts`, footer/detail/inventory). Must be replaced with neutral production-safe copy.

## Priority Order
1. Design tokens + typography + shared button/card/surface primitives (`globals.css`, layout fonts if needed).
2. Header/mobile nav/footer shell.
3. Homepage hero/search/featured/categories/dealers/CTA.
4. Vehicle card + inventory/search/filter experience.
5. Vehicle detail gallery/specs/seller/contact.
6. Auth/sell/dealer/admin polish and visual QA screenshots.

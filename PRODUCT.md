# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Ski-holiday guests, families and cabin owners (hytteeiere) planning mountain days at Bjorli. They arrive before a trip (planning) or on site (on a phone between runs), looking for lift passes, accommodation, food and practical information. Secondary audiences: companies planning meetings and families planning private celebrations (weddings, confirmations, anniversaries).

## Product Purpose
Bjorli.no gathers everything the destination offers and makes it easy to act on it: buy lift passes, find accommodation, eat, and plan the day. Success is a visitor moving from interest to action (a booking, a call, a visit) without hunting.

## Positioning
A genuine, snow-secure Norwegian mountain destination in Romsdalen/Lesja, with local produce and real places run by real people — not a generic resort.

## Operating Context
- Seasonal site: winter (default) and summer themes share one brand.
- Six languages: Norwegian (primary), English, Danish, Dutch, German, Swedish.
- Many visitors are on mobile, outdoors or at the cabin; phone numbers must be tappable.
- Static Vite/React build with prerendered HTML on Cloudflare Pages; changes ship via branch + PR, the owner merges, and merge to main publishes bjorli.no.

## Capabilities and Constraints
- Image bank lives in `src/assets/photos/bank/` with English/Norwegian SEO filenames prefixed `bjorli-`; new photos ship as WebP.
- Bjorli Fjellkafe (Kafeen, Loungen, Loftet): homemade Neapolitan-inspired pizza, Friday–Sunday from 12:00. Take-away, catering and private-venue enquiries go to 418 87 607 (owner, Nov 2026). Heiskroa is a warming hut (varmestue).
- Downloadable menus in public/meny are not indexed (`X-Robots-Tag` emitted by scripts/build-deploy-headers.ts); ordinary photos stay indexable.
- Published facts follow the Faktaregel in CLAUDE.md.

## Brand Commitments
- Existing Bjorli identity as defined by the tokens in src/index.css and tailwind.config.ts (winter and summer themes). Do not introduce new fonts, colours or global design rules without approval.
- Physical signage that appears naturally in photographs (e.g. the Bjorli Fjellkafe sign) stays.

## Evidence on Hand
- Real photography of Bjorli Fjellkafe (building, pizza, guests) in `src/assets/photos/bank/04-servering/`.
- Fjellkafe pizza menu PDF in `public/meny/`.
- No testimonials, ratings or awards exist; do not fabricate them.

## Product Principles
- Real places, real photos: imagery leads, decoration follows.
- Every interest has a next step within reach (call, menu, booking).
- Mobile is not a reduced version of desktop.
- Local produce and named suppliers are the proof of quality — state them, don't embellish them.

## Accessibility & Inclusion
WCAG 2.1 AA: contrast, keyboard navigation, visible focus, meaningful alt text in all six languages, translations that may run long (German/Dutch).

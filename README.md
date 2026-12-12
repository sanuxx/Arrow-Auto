# Arrow Auto Engineering – Workshop Management System (clickable prototype)

Static front-end prototype (plain HTML/CSS/JS, no build step). All data is stored in the visitor's own browser (`localStorage`), so every viewer gets their own private copy of the demo data.

## Publish on GitHub Pages
1. Create a repository and upload `index.html`, `css/`, `js/`, `assets/`, `.nojekyll`.
2. Settings → Pages → Deploy from branch → `main` / root.
3. Share `https://<user>.github.io/<repo>/`.

Run locally: open `index.html` (or `python -m http.server`).

## Demo accounts
| User | Password | Role |
|---|---|---|
| admin | admin123 | Administrator (everything) |
| prasad | advisor123 | Service Advisor |
| kamal | tech123 | Technician |
| nadeeka | cash123 | Cashier |
| store | store123 | Store Keeper |

Custom roles and users: **Users & Roles** (Administrator). "Reset demo data" is in the user menu (top right).

## Workflow covered
Job card (plate-first) → 7 mandatory photos → checklist → defects → advisor approval + WhatsApp/Email/SMS to client → Start maintenance → barcode part allocation / returns + labour → technician complete (all defects closed/deferred) → QC → bill / quotation / drafts (VAT, discount, margin) → payment or approve-without-payment → gate pass → Released.
Also: inventory (in / out / stock / expiry), tools & software (depreciation, renewal & service alerts), master data, alerts dashboard.

## Prototype limits
- Passwords are stored in plain text in the browser – demo only. A real build needs a server, hashed passwords and server-side permission checks.
- WhatsApp / email / SMS open prefilled links (no gateway); photos cannot be attached automatically.
- Camera barcode scanning loads `html5-qrcode` from a CDN (needs internet and HTTPS); typing/scanner-wedge input always works.
- Photos are downscaled and kept in browser storage (~5 MB limit).

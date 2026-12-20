# StockFlow — Multi-Store Inventory Management Dashboard

A production-ready **Next.js (App Router) + TypeScript + Tailwind CSS** template for managing multi-store retail inventory with industry-specific custom fields, expiry alerts, stock movements, CSV import/export, printable purchase orders, and a PIN-protected Owner Dashboard.

---

## Features

- **Multi-Store Architecture:** Switch between stores/branches from the top bar (`MedCare Pharmacy` and `UrbanTech Retail` pre-seeded out of the box) or create new branches anytime.
- **5 Industry Presets (`src/config/storeTypes.ts`):**
  - **Medical & Pharmacy** (Batch Number, Expiry Date, Salt Composition, Rack Location, Rx flag + expiry alerts)
  - **Grocery & Supermarket** (Expiry Date, Unit, Brand, Lot/Batch Number, Aisle/Shelf + expiry alerts)
  - **Electronics & Gadgets** (Brand, Warranty Months, Serial/IMEI, Color, Shelf/Bin Location)
  - **Apparel & Fashion** (Size, Color, Brand, Rack/Display Location)
  - **General Retail & Hardware** (Brand, Unit, Shelf/Location)
- **Staff Overview (`/`):** KPI summary cards, conditional expiry alert banner, category stock breakdown, quick `+10 Restock` list, and recent movement activity.
- **Dynamic Inventory Catalog (`/products`):** Search across standard & custom `meta` fields, filter by category/stock status/expiry, inline `- qty +` stock stepper, and an adaptive Add/Edit Product modal.
- **Stock Movements (`/movements`):** Quick Stock In (`IN`), Stock Out (`OUT` with over-deduction protection), and Manual Adjustment (`ADJUST`) logger with quick-fill reason chips and searchable history.
- **Reports & CSV (`/reports`):** Export active store inventory to `.csv`, bulk-import products from CSV with a store-matched sample template, and print supplier-grouped Restock Purchase Orders.
- **PIN-Protected Owner Dashboard (`/owner`):** Session-unlocked analytics for Capital Invested, Projected Revenue, Net Profit, At-Risk Value, Top 5 Margin Products, Store Setup, Expiry & Restock Radar (1-click expired write-offs), and Staff Security controls.
- **Light & Dark Mode:** Persisted theme toggle in the top header.

---

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Demo Owner PIN

- **Default Owner PIN:** `1234`
- Navigate to **Owner Dashboard** (`/owner`) in the sidebar and enter `1234` to unlock financial margins, store management, expiry write-offs, and staff permissions.
- You can update the PIN anytime under **Tab 4 — Staff Permissions & Security**, or click **Reset Demo** in the top bar (when Demo Mode is active) to restore the initial sample stores.

---

## Switching Store Types & Currencies

1. Unlock **Owner Dashboard** (`/owner`) with your PIN.
2. Open **Tab 2 — Store Type & Multi-Store Setup**.
3. Choose one of the 5 visual store presets (**Medical / Pharmacy**, **Grocery**, **Electronics**, **Apparel**, **General Retail**), optionally check **Load sample items**, and click **Save Store Settings**.
4. Use **Add New Store / Branch** to create additional branches under the same owner account.
5. Switch the global currency symbol (`$ USD`, `₹ INR`, `€ EUR`, `£ GBP`) from the **Global Currency Symbol** card—all prices and valuations update immediately across every page.

---

## Deploying Free on Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Go to [vercel.com/new](https://vercel.com/new) and import your repository.
3. Keep the default Next.js build settings (`npm run build`) and click **Deploy**.
4. No environment variables are required for the `localStorage`-backed template.

---

## How to Connect Supabase via `src/lib/inventoryStore.ts`

All persistence is isolated cleanly in [`src/lib/inventoryStore.ts`](src/lib/inventoryStore.ts) and consumed by [`src/context/InventoryContext.tsx`](src/context/InventoryContext.tsx):

1. Create Supabase tables matching the TypeScript interfaces in [`src/types/inventory.ts`](src/types/inventory.ts):
   - `stores` (`id`, `name`, `type`, `created_at`)
   - `products` (`id`, `store_id`, `name`, `sku`, `category`, `cost_price`, `selling_price`, `quantity`, `min_stock`, `supplier`, `updated_at`, `meta` as `jsonb`)
   - `stock_movements` (`id`, `store_id`, `product_id`, `product_name`, `type`, `quantity_change`, `reason`, `timestamp`)
   - `owner_settings` (`owner_pin`, `currency_symbol`, `hide_cost_from_staff`, `allow_staff_delete`, `is_demo_mode`)
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local` (already ignored by `.gitignore`).
3. Replace `loadAppState`, `saveAppState`, and `resetDemoState` in `src/lib/inventoryStore.ts` (marked with comments) with `@supabase/supabase-js` queries and targeted mutations inside `InventoryContext.tsx`.

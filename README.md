# SmartCart 🌿

> A modern, mobile-first **B2C e-commerce** web application built for the **Fundamentals of E-Commerce** academic submission.

SmartCart demonstrates real-world implementation of the core e-commerce concepts taught in class: digital storefronts, product catalogs, shopping carts, secure user authentication, digital payments (mocked), e-marketing, and e-security best practices.

---

## ✨ Features

### 🛍️ Storefront
- Hero banner with promotional code (e-marketing)
- Browse-by-category (Men, Women, Electronics, Home)
- Search + sort (newest / price / rating)
- Product detail page with image, description, ratings & reviews
- Featured products on home page

### 🛒 Cart & Checkout
- Add / update / remove items, live total
- Guest cart (localStorage) auto-merges into account on sign-in
- Coupon system (`WELCOME10` 10% off, `FLAT500` ₹500 off over ₹2000)
- Free shipping over ₹999
- Mock payment gateway with simulated transaction reference
- Order success page with order number

### 👤 Users
- Email + password sign-up / sign-in (JWT auth via Lovable Cloud)
- Role-based access: `customer` / `admin` (separate `user_roles` table for security)
- Profile page with shipping address
- Order history

### ❤️ Engagement
- Wishlist (per-user)
- Product ratings & reviews
- Email newsletter subscription

### 🛠️ Admin
- Add / edit / delete products
- Manage all orders (update status: pending → paid → shipped → delivered)
- View customer orders

---

## 🧠 E-Commerce Concepts Demonstrated

### Business Model
SmartCart is a **B2C (Business to Consumer)** store: the business sells directly to individual consumers. Other models for reference:
- **B2B**: business-to-business (wholesale platforms)
- **C2C**: consumer-to-consumer (eBay, OLX)
- **C2B**: consumer-to-business (freelance marketplaces, influencer platforms)

### E-Marketing Elements
- Promotional hero banner with discount messaging
- Coupon codes (percentage and fixed-amount)
- Newsletter capture for direct email marketing
- Featured-products section to drive impulse purchases
- "Save X" badges on discounted items
- Trust badges (free shipping, easy returns, secure checkout)

### Mobile Commerce (M-Commerce) Readiness
- Fully responsive layout (tested at 375px → desktop)
- Sticky mobile navbar with hamburger menu
- Touch-friendly buttons and quantity steppers
- Lazy-loaded images for slower connections

### E-Security Practices
- **Password hashing** — handled server-side by Supabase Auth (bcrypt)
- **JWT tokens** — sessions stored as JWTs, auto-refreshed
- **Row-Level Security (RLS)** — every table has policies; users can only read/write their own cart, orders, profile
- **Roles in a separate table** — `user_roles` is isolated from `profiles` to prevent privilege-escalation attacks
- **Security-definer function** — `has_role()` runs with elevated privileges to safely check admin status without recursive RLS issues
- **Input validation** — all user inputs validated client-side with `zod` (length, format, min/max)
- **Email regex check** at the database level for newsletter signups
- **HTTPS-only** in production (handled by hosting platform)
- **No secrets in client code** — only the public anon key reaches the browser

### Digital Payments
Demonstrated as a **mock checkout** that creates a payment reference in the format `MOCK-{timestamp}`. In a production deployment this would be swapped for Razorpay (India), Stripe (global), or another PCI-compliant gateway. Real integration steps:
1. Initiate order on the backend (server function)
2. Create payment intent with the gateway SDK
3. Open hosted checkout / payment widget on the client
4. Verify the webhook signature on the backend before marking the order paid

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | TanStack Start (React 19 + Vite 7, SSR-ready) |
| Styling | Tailwind CSS v4 + custom design system |
| UI primitives | shadcn/ui (Radix) |
| Backend | Lovable Cloud (managed Postgres + Auth + Storage) |
| Validation | Zod |
| Icons | lucide-react |
| Notifications | Sonner |

> **Note for the original brief**: The brief asked for a MERN stack (Node/Express + MongoDB). This project uses TanStack Start + Postgres because it's the supported runtime. The architectural concepts (REST queries, server functions, JWT auth, RBAC, validation) map 1:1 to a MERN equivalent.

---

## 📁 Folder Structure

```
src/
├── components/         # Reusable UI (Navbar, Footer, ProductCard)
│   └── ui/             # shadcn primitives
├── contexts/           # React contexts (Auth, Cart)
├── integrations/
│   └── supabase/       # Auto-generated client + types
├── lib/                # Helpers (formatPrice, cn)
├── routes/             # File-based routing
│   ├── __root.tsx      # App shell, providers
│   ├── index.tsx       # Home
│   ├── shop.tsx        # Product list + filters
│   ├── product.$slug.tsx
│   ├── cart.tsx
│   ├── checkout.tsx
│   ├── order-success.tsx
│   ├── orders.tsx
│   ├── account.tsx
│   ├── wishlist.tsx
│   ├── admin.tsx
│   ├── login.tsx
│   └── signup.tsx
└── styles.css          # Design tokens (oklch), fonts
```

---

## 🗄️ Database Schema

| Table | Purpose |
|---|---|
| `profiles` | Customer profile (linked to `auth.users`) |
| `user_roles` | Separate role table — `admin` or `customer` |
| `categories` | Product categories |
| `products` | Catalog items (price, stock, image, rating) |
| `cart_items` | Per-user shopping cart |
| `wishlist` | Per-user saved items |
| `orders` | Order header (totals, address, payment ref) |
| `order_items` | Snapshot line items per order |
| `reviews` | Product reviews (1–5 stars) |
| `coupons` | Discount codes (percent / fixed) |
| `email_subscribers` | Newsletter list |

All tables have **Row-Level Security enabled**.

---

## 🚀 How to Run

This project runs on Lovable. Open the live preview from the Lovable workspace — no local setup needed.

To run locally (optional):
```bash
bun install     # or npm install
bun run dev     # or npm run dev
```
The app will start on `http://localhost:5173`. Environment variables for the database connection are pre-configured.

---

## 🧪 Demo Walkthrough

### Demo accounts

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@smartcart.test` | `Admin123!` |
| Customer | _create your own via Sign up_ | — |

### Customer flow
1. **Browse** — open the home page, scroll through featured products and categories.
2. **Search** — type "headphones" in the navbar.
3. **Add to cart** — click any product card's quick-add button, or open a product and click "Add to cart".
4. **Sign up** — click "Sign in" → "Create an account". A profile + customer role are auto-created.
5. **Checkout** — fill the shipping form, try coupon `WELCOME10`, place the (mock) order.
6. **View orders** — go to "My orders" from the user menu.

### Admin flow
1. Sign in with the demo admin credentials above (the "Admin" link appears in the user menu).
2. Open **Admin** → see live stats: revenue, orders, products, customers + low/out-of-stock alerts.
3. **Products tab** — add a new product, **upload an image directly** (stored in Lovable Cloud Storage), edit, or delete.
4. **Orders tab** — change order status (pending → paid → shipped → delivered).

> **Promote a different user to admin:** run `INSERT INTO user_roles (user_id, role) VALUES ('<their-user-id>', 'admin');` in the backend SQL editor.

---

## 🔮 Future Enhancements

- Real payment gateway (Razorpay / Stripe) with webhook signature verification
- Email notifications via Lovable AI / Resend
- Wishlist sharing via shareable URLs
- Saved payment methods (PCI-compliant tokenization)
- Multi-image product galleries


---

## 📜 License

Academic project — free to use for educational purposes.

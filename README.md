# Params Shop

A full-stack e-commerce website for a shop in Bangladesh, with a storefront for customers and an admin panel
for running the shop. Built as a learning project.

## Features

**Customers**
- Browse by category, search, filter and sort products
- Choose product options such as size or colour
- Sign in with Google
- Cart and checkout with Cash on Delivery
- Delivery fee for inside or outside Dhaka
- Order history and tracking, with courier and tracking number
- Cancel an order while it is still waiting for the shop to confirm it
- Profile and saved addresses

**Admin**
- Dashboard with sales analytics and charts
- Manage categories, products, variants and pictures
- Inventory view with low stock, out of stock and unsold items
- Process orders from pending to delivered, one at a time or confirm in bulk
- Print invoices and packing slips
- Export orders, products and customers as CSV
- View and block customers
- Store settings: name, logo, contact details, delivery fees

## Built with

| Part | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS 4, daisyUI 5, Recharts |
| Backend | Node.js, Express 5, Zod 4 |
| Database | MongoDB with Mongoose |
| Sign-in | Google (customers), email and password (admin), JWT access and refresh tokens |
| Images | Cloudinary |
| Tests | Vitest, Supertest, in-memory MongoDB |

## How it works

- **Prices come from the database.** The server never trusts a price or a role sent by the browser.
- **Stock is protected.** It is reduced when an order is placed and returned when an order is cancelled or
  returned. A stock edit made from an out-of-date page is refused instead of overwriting a sale.
- **Admin login is rate limited** to slow down password guessing.
- **The browser talks to one domain.** Next.js forwards `/api` requests to the Express server, so the refresh
  token cookie stays first-party.

## Project structure

```
params-shop-client/   Next.js frontend
params-shop-server/   Express REST API (one folder per module in src/modules)
```

## Run it locally

You need Node.js 22 and a MongoDB database (a free MongoDB Atlas cluster works).

### 1. Server

```bash
cd params-shop-server
npm install
cp .env.example .env      # then fill in the values
npm run seed:admin        # creates the admin account from ADMIN_EMAIL and ADMIN_PASSWORD
npm run seed:catalog      # optional: sample categories and products
npm run dev               # http://localhost:5000
```

In `.env`, set at least `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` and the `ADMIN_*` values.
`GOOGLE_CLIENT_ID` is needed for customer sign-in, and the `CLOUDINARY_*` values for picture uploads.

### 2. Client

In a second terminal:

```bash
cd params-shop-client
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

`NEXT_PUBLIC_GOOGLE_CLIENT_ID` must be the same value as `GOOGLE_CLIENT_ID` on the server.
The admin panel is at `/admin/login`.

### Tests

```bash
cd params-shop-server
npm test
```

## Not built yet

- Online payment (orders are Cash on Delivery)
- Email notifications

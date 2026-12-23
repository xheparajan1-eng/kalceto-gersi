# Kalceto Gersi — Soccer Pitch Booking Website

A modern soccer pitch rental booking website with a live hourly calendar, match-day add-ons, confirmation codes, rescheduling/cancellation, and an admin operations console — backed by **Node.js, Express, and SQLite**.

## Features

- **Book a Pitch**
  - Responsive pitch catalog with format filters (`All`, `5v5`, `7v7`, `11v11`, `Covered`) and live open-slot counts.
  - Interactive hourly time-slot calendar (`08:00–23:00`) with consecutive multi-hour selection and automatic standard vs. peak evening (`18:00+`) pricing.
  - Match-day add-ons (`Match Bibs Set`, `Pro Match Balls`, `Goalkeeper Gloves`, per-hour `Certified Referee`, per-hour `Night Floodlight Boost`).
  - Instant booking confirmation with a unique `GL-XXXX` code, copy button, and downloadable `.ics` calendar invite.
- **My Bookings**
  - Look up reservations by confirmation code, email, organizer name, or team name.
  - Reschedule to another pitch, date, or open time slot with live price-difference calculation.
  - Cancel reservations to immediately release slots back onto the calendar.
- **Admin Console**
  - Live overview metrics (today's bookings, occupancy %, confirmed revenue, blocked slots).
  - Schedule matrix to block/unblock maintenance slots or inspect/update existing bookings.
  - Pitch & pricing management (edit names, base/peak rates, maintenance mode, add/remove pitches).
  - Searchable bookings ledger with payment status toggles and cancellation.
- **Backend & Database**
  - Node.js **22+** built-in `node:sqlite` (zero native C++ build dependencies).
  - Atomic double-booking prevention enforced via SQLite primary key constraints inside transactions.
  - Server-side price recalculation and input validation.
  - Quiet 15-second auto-sync so multiple phones stay up to date.

## Requirements

- **Node.js 22+** (required for built-in `node:sqlite`)

## Running Locally

```bash
npm install
npm start
```

The server listens on `0.0.0.0:3000` by default (override with `PORT` and `DB_PATH`).

- **On your computer:** open `http://localhost:3000`
- **From a phone on the same Wi‑Fi:** open the local network URL printed in the terminal (e.g. `http://192.168.1.25:3000`)

## Deploying Publicly

Deploy to any Node.js 22+ host (Render, Railway, Fly.io, or a VPS):

- **Build command:** `npm install`
- **Start command:** `npm start`
- **Environment variables:**
  - `PORT` — set automatically by most hosts (defaults to `3000`)
  - `DB_PATH` — point to a file on a persistent disk/volume (e.g. `/data/greenline.db`) so bookings persist across redeploys

> **Security note:** The Admin Console currently has no login gate for easy demo use. Add authentication before exposing the admin panel on a public production site.

## Project Structure

```text
├── assets/          # Hero & pitch photography
├── index.html       # App layout & views
├── styles.css       # Clean daylight editorial design system
├── store.js         # API client, pricing & date helpers
├── app.js           # Interactive calendar, modals & admin UI
├── db.js            # SQLite schema, seed data & atomic booking logic
├── server.js        # Express REST API & static file server
└── package.json     # Dependencies & start script
```

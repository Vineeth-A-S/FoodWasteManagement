# HarvestLoop — Food Waste Reduction & Surplus Redistribution Platform

Full-stack implementation of the hyper-local Food Waste Reduction & Food Donation Platform (**Surplus Marketplace & Household Waste**, **Yellow Tag Retailer Module**, and **Household Smart-Fridge**), built with **Django REST Framework** (`api/`) and **React.js + React Router DOM + Redux Toolkit** (`web/`).

## Project Structure

```text
FoodWasteManage/
├── api/                                  # Django REST Framework backend
│   ├── manage.py
│   ├── requirements.txt
│   ├── config/                           # Project settings, root URLs, WSGI/ASGI
│   └── apps/
│       ├── accounts/                     # Custom stakeholder User model, JWT auth, role permissions
│       ├── marketplace/                  # Surplus Marketplace, Yellow Tag bundles, Haversine geofencing, S_ij ranking, audit events
│       │   ├── management/commands/seed_demo_data.py
│       │   └── services/
│       │       ├── geofence.py           # Eq. (1) Haversine, Eq. (2) S_ij ranking, coordinate masking
│       │       └── lifecycle.py          # Auto-deadline closure, reservations, >15m pool return, alerts
│       └── smart_fridge/                 # Household Smart-Fridge, Pillow OCR preprocessing, 48h reminders
│           └── services/
│               ├── ocr_pipeline.py       # Capture -> EXIF orient -> crop -> contrast -> OCR -> normalize -> draft
│               └── shelf_life.py         # Shelf-life lookup table & 48h reminder calculation
└── web/                                  # React + React Router DOM + Redux Toolkit frontend
    ├── index.html
    ├── package.json
    ├── vite.config.js                    # Proxies /api and /media to Django (:8000)
    └── src/
        ├── app/                          # Redux store & UI accessibility/low-bandwidth slice
        ├── routes/                       # React Router DOM routes
        ├── services/                     # JWT-aware API client with refresh support
        ├── styles/                       # Editorial stylesheet, low-bandwidth & high-contrast modes
        ├── components/                   # Navbar, Layout, StatusBadge, CountdownTimer, EmptyState
        ├── pages/                        # HomePage overview & quick role switcher
        └── features/
            ├── auth/                     # authSlice + AuthPage
            ├── marketplace/              # marketplaceSlice + MarketplacePage + ImpactDashboard + ListingCard + ReservationModal
            ├── yellowTag/                # yellowTagSlice + YellowTagPage + BundleForm
            └── smartFridge/              # smartFridgeSlice + SmartFridgePage + ReceiptScannerModal + FridgeItemCard
```

## Running Locally

### 1. Backend (`api/`)
```bash
cd api
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_demo_data
.venv/bin/python manage.py runserver 8000
```

### 2. Frontend (`web/`)
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:5173`.

## Demo Accounts (Password: `demo1234`)
- **Retailer (Yellow Tag):** `bakery_yellowtag`
- **Household (Smart-Fridge):** `household_ananya`
- **Consumer:** `consumer_rohan`
- **NGO:** `ngo_annapurna`
- **Staff Ops:** `staff_admin`

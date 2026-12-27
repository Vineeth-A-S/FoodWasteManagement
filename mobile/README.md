# HarvestLoop Android App (Flutter)

Native Android Flutter client matching the UI, theme, and workflows of `web/`, connected directly to the existing Django REST API in `api/` without modifying `web/` or `api/`.

## Features (Mirroring `web/`)
- **Same Design System:** Warm cream `#F6F4EC`, forest green `#1B4332`, Yellow Tag `#F4C430`, urgent `#C84B31`, Fraunces / Plus Jakarta Sans / JetBrains Mono typography, **Lite (low-bandwidth)** mode, and **High-Contrast** accessibility mode.
- **Home:** Hero banner with live pilot metrics, 3 module overview cards, instant stakeholder demo switcher, and platform principles.
- **Auth:** JWT Login / Register (`POST /api/auth/login/`, `/api/auth/register/`, auto-refresh `/api/auth/refresh/`) + one-click Demo Stakeholder login (`GET/POST /api/auth/demo/`).
- **Surplus Marketplace:** Geofenced discovery (`GET /api/marketplace/listings/` with radius & α/β/γ ranking sliders), masked vs unlocked addresses, reservation bottom sheet, handover confirmation / flag damaged / cancel, and geofenced alert acknowledgement.
- **Yellow Tag Retailer Console:** Bundle publishing (`POST /api/marketplace/listings/` with donor location fields included automatically), incoming pickups confirmation, pause/resume safety review, and deadline lock test (`PATCH`).
- **Household Smart-Fridge:** 48-hour expiry alerts, manual add, camera/gallery/sample/text OCR scan (`POST /api/smart-fridge/ocr-drafts/scan/`), human review & confirmation, consume/monitor/offer-donation/discard actions, JSON export, purge records, and shelf-life reference table.
- **Pilot Impact Telemetry:** KPI cards (`GET /api/marketplace/impact/`), listing disposition breakdown, and immutable event audit stream.

## Connecting to Django REST API

1. Start the Django backend in `api/` listening on all interfaces if testing on a physical phone:
   ```bash
   cd api
   .venv/bin/python manage.py runserver 0.0.0.0:8000
   ```
2. Default server URL in the app:
   - **Android Emulator:** `http://10.0.2.2:8000` (configured by default)
   - **Physical Android Device:** tap the server icon (DNS icon) in the top app bar and set `http://<your-computer-lan-ip>:8000`.
   Cleartext HTTP is enabled in `android/app/src/main/res/xml/network_security_config.xml` for local development.

## Running on a Machine with Flutter & Android SDK

```bash
cd mobile
flutter pub get
flutter analyze
flutter test
flutter run          # or: flutter build apk --debug
```

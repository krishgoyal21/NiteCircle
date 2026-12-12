# NIGHT GO — AI-Powered Social Nightlife Discovery & Group Matching Platform

**"Find Your People. Find Your Place. Go Out."**

NIGHT GO is a social nightlife discovery, AI group-matching, and venue exploration platform built for college students, working professionals, and newcomers in **Delhi NCR** (covering Delhi, Dwarka, Connaught Place, Hauz Khas, Aerocity, Saket, Greater Kailash, Noida, Greater Noida, Gurugram, Cyber Hub, and Sector 29 — architected to scale to additional Indian cities).

**Positioning:** NIGHT GO is **NOT a dating app**. It is a verified social discovery, nightlife exploration, and group-matching platform.

---

## Tech Stack (Preserved & Upgraded)

- **Frontend (`frontend/`)**: React + Vite + TypeScript + Tailwind CSS + Framer Motion + Recharts + Lucide Icons + Socket.IO Client + QRCode.
- **Backend (`backend/`)**: Python Flask + Flask-SQLAlchemy + Flask-Migrate + Flask-SocketIO + PyJWT
  - `services/matching_service.py`: Configurable AI compatibility engine (`location` 20%, `availability` 20%, `budget` 15%, `music` 15%, `venue` 10%, `social` 10%, `group_size` 10%) supporting both **Group-to-Person** and **Person-to-Group** matching without overriding host approval.
  - `services/reward_service.py`: Idempotent 10-member milestone snapshot & atomic ₹29.70 Shared Group Wallet ledger (`UserRewardClaim` DB uniqueness + retry reconciliation).
  - `providers/`: Clean abstract interfaces (`OTPProvider`, `KYCProvider`, `PaymentProvider`) supporting real **SMTP email OTP**, **Razorpay** (`RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`), and clearly labeled sandbox adapters when credentials are not provided.
- **Deployment (`api/index.py`, `vercel.json`)**: Ready for Vercel serverless deployment + **TiDB Serverless / TiDB Cloud** (`mysql+pymysql://` with automatic TLS/SSL) or PostgreSQL (`DATABASE_URL`).

---

## Local Setup & Database Seeding

### 1. Backend
```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
copy .env.example .env
.venv\Scripts\python app.py
```
The server starts on `http://localhost:5000`, creates tables (`db.create_all()` + `_ensure_schema_columns()`), and seeds Delhi NCR data (`seed.py`) when the database is empty.

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Automated Backend Tests & Production Build
```powershell
cd backend
.venv\Scripts\python -m pytest -v

cd ..\frontend
npm run build
```

---

## Admin Panel Access

The database initializes cleanly with **zero demo/sample users, groups, or venues**.

- **Dedicated Admin Login Route**: `/admin-login`
- **Admin ID**: `nightgoadmin`
- **Password**: `Nightgo@admin2026@`
- Regular member logins (`Sign In` at `/login`) and venue partner onboarding (`/become-partner`) are strictly separated from `/admin-login`, and `/admin` routes enforce `role === "admin"` on both frontend and backend.

---

## Integrations Requiring Production Credentials

Without these environment variables set, NIGHT GO automatically runs honest, clearly labeled sandbox/dev adapters (never claiming real charges or external KYC verification):

1. **`DATABASE_URL` or TiDB Cloud Variables (`TIDB_HOST`, `TIDB_USER`, `TIDB_PASSWORD`, `TIDB_DB_NAME`)**:
   - **TiDB Serverless / TiDB Cloud (recommended)**: Set `DATABASE_URL=mysql+pymysql://<USER>:<PASSWORD>@<HOST>:4000/<DB>` (or set the individual `TIDB_*` variables). Automatic TLS/SSL (`certifi`) and `pool_recycle=280` are built into `backend/config.py`.
   - **PostgreSQL**: Set `DATABASE_URL=postgresql://...`.
2. **`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`**: Required to send real signup & password-reset OTP emails.
3. **`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`**: Required for live/test Razorpay checkout & HMAC signature verification on the ₹99 one-time participation fee.
4. **SMS OTP / Aadhaar KYC / Selfie Liveness Provider**: Swap in your production Indian SMS/KYC vendor inside `backend/providers/`.
5. **`GOOGLE_MAPS_API_KEY`** (optional): For embedded interactive maps (venue pages currently include exact coordinates & direct Google Maps links).

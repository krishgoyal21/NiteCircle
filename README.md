# NiteCircle — Verified Social Nightlife Platform (Delhi NCR Pilot)

**"Find People. Build Groups. Make Plans. Discover Places."**

NiteCircle is a full-stack verified social-discovery and nightlife ecosystem built for the Delhi NCR Pilot. It separates **Find Your People** (curated 2–9 person social plans and 10-member ₹29.70 reward milestones) from **Explore Places** (independent venue discovery, Verified Partner Offers vs. General Venue Information, QR/code attribution, and separate commission agreements).

---

## Architecture Overview

- **Backend (`backend/`)**: Python Flask + Flask-SQLAlchemy + Flask-Migrate + Flask-SocketIO + PyJWT
  - `config.py`: Environment-backed secrets & configurable policy knobs (`REGISTRATION_FEE_INR`, `CASHBACK_RATE_PCT`, `MILESTONE_MEMBER_COUNT`, `MINIMUM_AGE_POLICY`, `WALLET_REDEMPTION_MODES`, `DEFAULT_VENUE_COMMISSION_PCT`).
  - `models.py`: Relational schema with foreign keys, indexes, unique constraints, and DB-level one-time reward enforcement (`UserRewardClaim.user_id` unique + `RewardLedger.idempotency_key` unique + `MilestoneSnapshot.plan_id` unique).
  - `providers/`: Clean abstract interfaces (`OTPProvider`, `KYCProvider`, `PaymentProvider`) with clearly labeled Sandbox implementations (`SandboxOTPProvider`, `SandboxKYCProvider`, `SandboxPaymentProvider`).
  - `services/reward_service.py`: Idempotent 10-member milestone snapshot & atomic ₹29.70 credit reconciliation, failed credit retry, and partial-completion protection.
  - `routes/`: Role-protected REST + Socket.IO blueprints (`auth`, `plans`, `chat`, `wallet`, `venues`, `partner`, `safety`, `admin`, `demo`).
- **Frontend (`frontend/`)**: React + Vite + TypeScript + Tailwind CSS + Framer Motion + Recharts + Lucide Icons + Socket.IO Client + QRCode.

---

## Quick Start (Local Development & Sponsor Demo)

### 1. Backend Setup
```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
copy .env.example .env
.venv\Scripts\python app.py
```
The Flask + Socket.IO server runs on `http://localhost:5000` and automatically initializes & seeds clearly labeled Delhi NCR Pilot sample data (`is_demo_data=True`) when the database is empty.

### 2. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Running Automated Backend Tests
```powershell
backend\.venv\Scripts\pytest backend\tests -v
```

---

## Sample Role Credentials (`DEMONSTRATION ENVIRONMENT – SAMPLE DATA`)

Password for all sample accounts: `DemoUser@123`

- **Verified Member**: `aarav.sharma@demo.nitecircle.in`
- **Host / Event Creator**: `meera.kapoor@demo.nitecircle.in`
- **Venue Partner**: `partner.hauzkhas@demo.nitecircle.in`
- **Platform Admin**: `admin@demo.nitecircle.in`

Or open **`/sponsor-demo`** directly without logging in for the interactive Sponsor Demonstration Mode.

---

## Configurable / Pending Founder Decisions

Per the Delhi NCR Pilot Brief, the following parameters are intentionally configurable in `backend/config.py`, `backend/.env.example`, and the Admin `PlatformSetting` table rather than silently hardcoded as final commitments:
1. **₹99 Registration Fee & 18% GST presentation**: Requires CA & payment gateway confirmation.
2. **Minimum Age Policy (Proposed 18+)**: Configurable pending final legal review (note Delhi NCR legal drinking age context).
3. **Promotional Wallet Redemption Scope**: Configurable between `app_services`, `partner_bills`, or both; cash/bank withdrawals are disabled.
4. **Venue Commercial Terms**: Customer offer (proposed 15–20% or complimentary item) and venue commission (proposed 12% start, 12–15% range, ₹0 pilot onboarding, 3-group pilot) are stored as separate configurable agreement fields.
5. **External Providers**: `OTP_PROVIDER`, `KYC_PROVIDER`, and `PAYMENT_PROVIDER` default to labeled `sandbox` adapters and can be swapped via environment variables.

---

## Production Deployment Notes
1. Set `DATABASE_URL` to a managed PostgreSQL instance (`postgresql://...`) and run `flask db upgrade`.
2. Generate strong random `SECRET_KEY` and `JWT_SECRET_KEY` values in environment secret storage.
3. Configure `CORS_ORIGINS` to your HTTPS domain and serve the built `frontend/dist` bundle behind Nginx/CDN with TLS termination.
4. Implement production adapters for your chosen Indian KYC, OTP, and payment gateway vendors inside `backend/providers/`.

# MeetBuddy - Organization Management & Attendance System

A centralized platform for managing members, volunteers, dynamic events, and real-time QR-based attendance.

## Features

- **Multi-role access**: Admin, Board Director, Program Officer, Member, Volunteer
- **Registration & Approval**: Public sign-up with admin review/approval workflow
- **Event Management**: Create events with capacity limits, target audience filtering
- **RSVP & Waitlist**: Going/Not Going with automatic waitlist promotion
- **QR Attendance**: Unique QR per confirmed attendee, real-time scanning
- **Manual Attendance**: Search by name/NIC for fallback check-in
- **Excel Export**: Download attendance sheet as .xlsx
- **Analytics Dashboard**: Member stats, event metrics for Admin/Board Director
- **Email Notifications**: Welcome emails, reminders, waitlist promotions
- **PWA**: Mobile-responsive Progressive Web App

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python FastAPI + SQLAlchemy 2.0 (async) |
| Database | PostgreSQL 15 |
| Cache / Queue | Redis 7 |
| Background Tasks | Celery (with beat scheduler) |
| Frontend | React 18 + Vite + Tailwind CSS |
| Auth | JWT (python-jose + passlib) |
| Email | fastapi-mail (Gmail SMTP) |
| QR Codes | qrcode (backend) + qrcode.react (frontend) |
| Export | openpyxl |

## Quick Start

### Prerequisites
- Docker & Docker Compose

### Setup

1. Clone the repository
2. Copy environment file:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```
3. Start all services:
   ```bash
   docker-compose up --build
   ```
4. Apply database migrations:
   ```bash
   docker-compose exec backend alembic upgrade head
   ```
5. Create the first admin user:
   ```bash
   docker-compose exec backend python -c "
   import asyncio
   from app.database import async_session_factory
   from app.models import User, UserRole, MembershipStatus
   from app.utils.auth import get_password_hash

   async def create_admin():
       async with async_session_factory() as session:
           admin = User(
               name='Admin',
               nic='000000000V',
               phone='0700000000',
               email='admin@meetbuddy.lk',
               hashed_password=get_password_hash('admin123'),
               role=UserRole.admin,
               membership_status=MembershipStatus.approved
           )
           session.add(admin)
           await session.commit()
           print('Admin created: admin@meetbuddy.lk / admin123')

   asyncio.run(create_admin())
   "
   ```

### Access
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

## Development (without Docker)

### Backend
```bash
cd backend
pip install -r requirements.txt
# Set DATABASE_URL to your local PostgreSQL
alembic upgrade head
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## User Roles

| Role | Permissions |
|------|------------|
| Admin | Full system access, approve users, create events, assign POs |
| Board Director | Analytics, read-only access to all data |
| Program Officer | Assigned events: QR scan, manual attendance, Excel export |
| Member | View events (All + Members_Only), RSVP, display QR code |
| Volunteer | View events (All + Volunteers_Only), RSVP, display QR code |

## API Documentation

Interactive API docs available at http://localhost:8000/docs after starting the backend.

### Core Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Public registration |
| POST | /api/auth/login | Login (returns JWT) |
| GET | /api/auth/me | Current user profile |
| GET | /api/users/pending | Pending approvals (Admin) |
| PUT | /api/users/{id}/status | Approve/reject user (Admin) |
| GET | /api/events/ | List events (role-filtered) |
| POST | /api/events/ | Create event (Admin) |
| POST | /api/events/{id}/rsvp | Update RSVP |
| POST | /api/attendance/scan-qr | Scan QR for attendance |
| POST | /api/attendance/manual | Manual attendance check-in |
| GET | /api/events/{id}/export-attendance | Download Excel report |
| GET | /api/analytics/overview | System overview stats |

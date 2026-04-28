from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import RSVPAttendance, User, Event, EventOfficer, UserRole, RSVPStatus
from app.schemas import QRScanRequest, ManualAttendanceRequest, RSVPOut, AttendeeOut
from app.deps import get_current_user

router = APIRouter(prefix="/api/attendance", tags=["attendance"])


async def _assert_po_or_admin_for_event(
    db: AsyncSession, event_id: int, current_user: User
) -> None:
    if current_user.role == UserRole.admin:
        return
    if current_user.role == UserRole.program_officer:
        result = await db.execute(
            select(EventOfficer).where(
                EventOfficer.event_id == event_id,
                EventOfficer.user_id == current_user.id,
            )
        )
        if result.scalar_one_or_none():
            return
    raise HTTPException(status_code=403, detail="Access denied for this event")


@router.post("/scan-qr", response_model=RSVPOut)
async def scan_qr(
    payload: QRScanRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(RSVPAttendance)
        .where(RSVPAttendance.qr_code_string == payload.qr_code_string)
    )
    rsvp = result.scalar_one_or_none()
    if not rsvp:
        raise HTTPException(status_code=404, detail="QR code not found")

    if rsvp.rsvp_status != RSVPStatus.going:
        raise HTTPException(status_code=400, detail="RSVP is not in 'going' status")

    await _assert_po_or_admin_for_event(db, rsvp.event_id, current_user)

    if rsvp.is_attended:
        raise HTTPException(status_code=400, detail="Attendance already recorded")

    rsvp.is_attended = True
    rsvp.attended_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(rsvp)
    return rsvp


@router.post("/manual", response_model=list[AttendeeOut])
async def manual_attendance(
    payload: ManualAttendanceRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await _assert_po_or_admin_for_event(db, payload.event_id, current_user)

    result = await db.execute(
        select(User).where(
            or_(
                User.name.ilike(f"%{payload.search}%"),
                User.nic.ilike(f"%{payload.search}%"),
            )
        )
    )
    matched_users = result.scalars().all()
    if not matched_users:
        raise HTTPException(status_code=404, detail="No users found matching search")

    user_ids = [u.id for u in matched_users]
    result = await db.execute(
        select(RSVPAttendance)
        .where(
            RSVPAttendance.event_id == payload.event_id,
            RSVPAttendance.user_id.in_(user_ids),
            RSVPAttendance.rsvp_status == RSVPStatus.going,
        )
        .options(selectinload(RSVPAttendance.user))
    )
    rsvps = result.scalars().all()
    if not rsvps:
        raise HTTPException(
            status_code=404,
            detail="No going RSVPs found for matched users at this event",
        )

    now = datetime.now(timezone.utc)
    for rsvp in rsvps:
        if not rsvp.is_attended:
            rsvp.is_attended = True
            rsvp.attended_at = now

    await db.commit()

    return [
        AttendeeOut(
            rsvp_id=r.id,
            user_id=r.user_id,
            name=r.user.name,
            nic=r.user.nic,
            email=r.user.email,
            rsvp_status=r.rsvp_status,
            is_attended=r.is_attended,
            attended_at=r.attended_at,
        )
        for r in rsvps
    ]

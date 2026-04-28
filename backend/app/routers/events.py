import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import (
    Event, EventOfficer, RSVPAttendance, User,
    UserRole, RSVPStatus, TargetAudience,
)
from app.schemas import (
    EventCreate, EventUpdate, EventOut,
    AssignOfficerRequest, RSVPRequest, RSVPOut, AttendeeOut,
)
from app.deps import get_current_user, require_admin, require_admin_or_po
from app.utils.email import send_waitlist_promotion_email
from app.utils.excel import build_attendance_excel

router = APIRouter(prefix="/api/events", tags=["events"])

EVENT_DATE_FORMAT = "%B %d, %Y"


def _audience_filter_for_role(role: UserRole):
    if role == UserRole.volunteer:
        return [TargetAudience.all, TargetAudience.volunteers_only]
    if role == UserRole.member:
        return [TargetAudience.all, TargetAudience.members_only]
    return list(TargetAudience)


@router.post("/", response_model=EventOut, status_code=status.HTTP_201_CREATED)
async def create_event(
    payload: EventCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin()),
):
    event = Event(**payload.model_dump(), created_by=current_user.id)
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return event


@router.get("/", response_model=list[EventOut])
async def list_events(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    allowed = _audience_filter_for_role(current_user.role)
    result = await db.execute(
        select(Event)
        .where(Event.target_audience.in_(allowed))
        .order_by(Event.date.asc(), Event.time.asc())
    )
    return result.scalars().all()


@router.get("/{event_id}", response_model=EventOut)
async def get_event(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    allowed = _audience_filter_for_role(current_user.role)
    if event.target_audience not in allowed:
        raise HTTPException(status_code=403, detail="Access denied for this event")
    return event


@router.put("/{event_id}", response_model=EventOut)
async def update_event(
    event_id: int,
    payload: EventUpdate,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_admin()),
):
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(event, field, value)

    await db.commit()
    await db.refresh(event)
    return event


@router.post("/{event_id}/assign-officer", status_code=status.HTTP_200_OK)
async def assign_officer(
    event_id: int,
    payload: AssignOfficerRequest,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_admin()),
):
    result = await db.execute(select(Event).where(Event.id == event_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Event not found")

    result = await db.execute(
        select(User).where(User.id == payload.user_id, User.role == UserRole.program_officer)
    )
    officer = result.scalar_one_or_none()
    if not officer:
        raise HTTPException(status_code=404, detail="Program Officer not found")

    result = await db.execute(
        select(EventOfficer).where(
            EventOfficer.event_id == event_id,
            EventOfficer.user_id == payload.user_id,
        )
    )
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Officer already assigned to this event")

    assignment = EventOfficer(event_id=event_id, user_id=payload.user_id)
    db.add(assignment)
    await db.commit()
    return {"detail": "Officer assigned successfully"}


@router.post("/{event_id}/rsvp", response_model=RSVPOut)
async def upsert_rsvp(
    event_id: int,
    payload: RSVPRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    allowed = _audience_filter_for_role(current_user.role)
    if event.target_audience not in allowed:
        raise HTTPException(status_code=403, detail="Access denied for this event")

    result = await db.execute(
        select(RSVPAttendance).where(
            RSVPAttendance.user_id == current_user.id,
            RSVPAttendance.event_id == event_id,
        )
    )
    existing = result.scalar_one_or_none()

    if existing:
        old_status = existing.rsvp_status
        new_status = payload.rsvp_status

        if old_status == new_status:
            return existing

        if new_status == RSVPStatus.going:
            going_count = await _count_going(db, event_id)
            if event.max_capacity and going_count >= event.max_capacity:
                existing.rsvp_status = RSVPStatus.waitlist
                existing.qr_code_string = None
                await db.commit()
                await db.refresh(existing)
                return existing
            existing.qr_code_string = str(uuid.uuid4())

        elif new_status == RSVPStatus.not_going:
            existing.qr_code_string = None
            existing.rsvp_status = new_status
            await db.commit()
            await db.refresh(existing)
            await _promote_first_waitlist(db, event)
            return existing

        elif new_status == RSVPStatus.waitlist:
            existing.qr_code_string = None

        existing.rsvp_status = new_status
        await db.commit()
        await db.refresh(existing)
        return existing

    # New RSVP
    qr_string = None
    final_status = payload.rsvp_status

    if payload.rsvp_status == RSVPStatus.going:
        going_count = await _count_going(db, event_id)
        if event.max_capacity and going_count >= event.max_capacity:
            final_status = RSVPStatus.waitlist
        else:
            qr_string = str(uuid.uuid4())

    rsvp = RSVPAttendance(
        user_id=current_user.id,
        event_id=event_id,
        rsvp_status=final_status,
        qr_code_string=qr_string,
    )
    db.add(rsvp)
    await db.commit()
    await db.refresh(rsvp)
    return rsvp


@router.get("/{event_id}/rsvp", response_model=RSVPOut)
async def get_my_rsvp(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(RSVPAttendance).where(
            RSVPAttendance.user_id == current_user.id,
            RSVPAttendance.event_id == event_id,
        )
    )
    rsvp = result.scalar_one_or_none()
    if not rsvp:
        raise HTTPException(status_code=404, detail="No RSVP found")
    return rsvp


@router.get("/{event_id}/attendees", response_model=list[AttendeeOut])
async def list_attendees(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await _assert_event_access(db, event_id, current_user)

    result = await db.execute(
        select(RSVPAttendance)
        .where(RSVPAttendance.event_id == event_id)
        .options(selectinload(RSVPAttendance.user))
    )
    rsvps = result.scalars().all()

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


@router.get("/{event_id}/export-attendance")
async def export_attendance(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = await _assert_event_access(db, event_id, current_user)

    result = await db.execute(
        select(RSVPAttendance)
        .where(RSVPAttendance.event_id == event_id)
        .options(selectinload(RSVPAttendance.user))
    )
    rsvps = result.scalars().all()

    rows = [
        {
            "name": r.user.name,
            "nic": r.user.nic,
            "email": r.user.email,
            "rsvp_status": r.rsvp_status.value,
            "is_attended": r.is_attended,
            "attended_at": r.attended_at,
        }
        for r in rsvps
    ]
    return build_attendance_excel(event.title, rows)


# ─── Helpers ─────────────────────────────────────────────────────────────────

async def _count_going(db: AsyncSession, event_id: int) -> int:
    result = await db.execute(
        select(func.count()).where(
            RSVPAttendance.event_id == event_id,
            RSVPAttendance.rsvp_status == RSVPStatus.going,
        )
    )
    return result.scalar_one()


async def _promote_first_waitlist(db: AsyncSession, event: Event) -> None:
    result = await db.execute(
        select(RSVPAttendance)
        .where(
            RSVPAttendance.event_id == event.id,
            RSVPAttendance.rsvp_status == RSVPStatus.waitlist,
        )
        .order_by(RSVPAttendance.created_at.asc())
        .limit(1)
        .options(selectinload(RSVPAttendance.user))
    )
    first = result.scalar_one_or_none()
    if not first:
        return

    first.rsvp_status = RSVPStatus.going
    first.qr_code_string = str(uuid.uuid4())
    await db.commit()
    await db.refresh(first)

    event_date_str = event.date.strftime(EVENT_DATE_FORMAT)
    await send_waitlist_promotion_email(
        first.user.name, first.user.email, event.title, event_date_str
    )


async def _assert_event_access(db: AsyncSession, event_id: int, current_user: User) -> Event:
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if current_user.role in (UserRole.admin, UserRole.board_director):
        return event

    if current_user.role == UserRole.program_officer:
        result = await db.execute(
            select(EventOfficer).where(
                EventOfficer.event_id == event_id,
                EventOfficer.user_id == current_user.id,
            )
        )
        if result.scalar_one_or_none():
            return event

    raise HTTPException(status_code=403, detail="Access denied")

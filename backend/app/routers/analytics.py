from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models import User, Event, RSVPAttendance, UserRole, MembershipStatus
from app.schemas import OverviewStats
from app.deps import require_admin_or_board

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview", response_model=OverviewStats)
async def overview(
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_admin_or_board()),
):
    today = date.today()

    total_members = await _count_where(
        db, User, User.role == UserRole.member, User.membership_status == MembershipStatus.approved
    )
    total_volunteers = await _count_where(
        db, User, User.role == UserRole.volunteer, User.membership_status == MembershipStatus.approved
    )
    pending_approvals = await _count_where(
        db, User, User.membership_status == MembershipStatus.pending
    )
    total_events = await _count_where(db, Event)
    upcoming_events = await _count_where(db, Event, Event.date >= today)
    total_rsvps = await _count_where(db, RSVPAttendance)
    total_attended = await _count_where(db, RSVPAttendance, RSVPAttendance.is_attended == True)

    return OverviewStats(
        total_members=total_members,
        total_volunteers=total_volunteers,
        pending_approvals=pending_approvals,
        total_events=total_events,
        upcoming_events=upcoming_events,
        total_rsvps=total_rsvps,
        total_attended=total_attended,
    )


async def _count_where(db: AsyncSession, model, *conditions) -> int:
    query = select(func.count()).select_from(model)
    for condition in conditions:
        query = query.where(condition)
    result = await db.execute(query)
    return result.scalar_one()

import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models import User, MembershipStatus, UserRole
from app.schemas import UserOut, UserStatusUpdate
from app.deps import get_current_user, require_admin, require_admin_or_board
from app.utils.auth import hash_password
from app.utils.email import send_welcome_email, send_rejection_email

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/", response_model=list[UserOut])
async def list_users(
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_admin_or_board()),
):
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()


@router.get("/pending", response_model=list[UserOut])
async def list_pending_users(
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_admin()),
):
    result = await db.execute(
        select(User)
        .where(User.membership_status == MembershipStatus.pending)
        .order_by(User.created_at.asc())
    )
    return result.scalars().all()


@router.put("/{user_id}/status", response_model=UserOut)
async def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_admin()),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    previous_status = user.membership_status
    user.membership_status = payload.membership_status

    if payload.membership_status == MembershipStatus.approved and previous_status != MembershipStatus.approved:
        raw_password = secrets.token_urlsafe(16)
        user.hashed_password = hash_password(raw_password)
        await db.commit()
        await db.refresh(user)
        await send_welcome_email(user.name, user.email, raw_password)
    elif payload.membership_status == MembershipStatus.rejected:
        await db.commit()
        await db.refresh(user)
        await send_rejection_email(user.name, user.email)
    else:
        await db.commit()
        await db.refresh(user)

    return user

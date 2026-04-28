import enum
import uuid
from datetime import datetime, date, time

from sqlalchemy import (
    String, Integer, Boolean, DateTime, Date, Time,
    Enum as SAEnum, ForeignKey, Text, func, UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class UserRole(str, enum.Enum):
    admin = "admin"
    board_director = "board_director"
    program_officer = "program_officer"
    member = "member"
    volunteer = "volunteer"


class MembershipStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class TargetAudience(str, enum.Enum):
    all = "all"
    members_only = "members_only"
    volunteers_only = "volunteers_only"


class RSVPStatus(str, enum.Enum):
    going = "going"
    not_going = "not_going"
    waitlist = "waitlist"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    nic: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="userrole"), nullable=False, default=UserRole.member
    )
    membership_status: Mapped[MembershipStatus] = mapped_column(
        SAEnum(MembershipStatus, name="membershipstatus"),
        nullable=False,
        default=MembershipStatus.pending,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    events_created: Mapped[list["Event"]] = relationship("Event", back_populates="creator")
    rsvps: Mapped[list["RSVPAttendance"]] = relationship("RSVPAttendance", back_populates="user")
    event_officer_assignments: Mapped[list["EventOfficer"]] = relationship(
        "EventOfficer", back_populates="officer"
    )


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    time: Mapped[time] = mapped_column(Time, nullable=False)
    location: Mapped[str | None] = mapped_column(String(500), nullable=True)
    target_audience: Mapped[TargetAudience] = mapped_column(
        SAEnum(TargetAudience, name="targetaudience"),
        nullable=False,
        default=TargetAudience.all,
    )
    max_capacity: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    creator: Mapped["User"] = relationship("User", back_populates="events_created")
    rsvps: Mapped[list["RSVPAttendance"]] = relationship("RSVPAttendance", back_populates="event")
    officer_assignments: Mapped[list["EventOfficer"]] = relationship(
        "EventOfficer", back_populates="event"
    )


class EventOfficer(Base):
    __tablename__ = "event_officers"
    __table_args__ = (UniqueConstraint("event_id", "user_id", name="uq_event_officer"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    event: Mapped["Event"] = relationship("Event", back_populates="officer_assignments")
    officer: Mapped["User"] = relationship("User", back_populates="event_officer_assignments")


class RSVPAttendance(Base):
    __tablename__ = "rsvp_attendance"
    __table_args__ = (UniqueConstraint("user_id", "event_id", name="uq_user_event_rsvp"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    rsvp_status: Mapped[RSVPStatus] = mapped_column(
        SAEnum(RSVPStatus, name="rsvpstatus"), nullable=False, default=RSVPStatus.going
    )
    qr_code_string: Mapped[str | None] = mapped_column(
        String(36), unique=True, nullable=True, index=True
    )
    is_attended: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    attended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    user: Mapped["User"] = relationship("User", back_populates="rsvps")
    event: Mapped["Event"] = relationship("Event", back_populates="rsvps")

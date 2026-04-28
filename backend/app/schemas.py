from datetime import datetime, date, time
from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator, model_validator
from app.models import UserRole, MembershipStatus, TargetAudience, RSVPStatus


# ─── Auth ────────────────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    name: str
    nic: str
    phone: str
    email: EmailStr
    password: str
    role: UserRole = UserRole.member

    @field_validator("role")
    @classmethod
    def role_must_be_member_or_volunteer(cls, v: UserRole) -> UserRole:
        if v not in (UserRole.member, UserRole.volunteer):
            raise ValueError("Public registration only allows member or volunteer role")
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ─── Users ───────────────────────────────────────────────────────────────────

class UserOut(BaseModel):
    id: int
    name: str
    nic: str
    phone: str
    email: EmailStr
    role: UserRole
    membership_status: MembershipStatus
    created_at: datetime

    model_config = {"from_attributes": True}


class UserStatusUpdate(BaseModel):
    membership_status: MembershipStatus

    @field_validator("membership_status")
    @classmethod
    def only_approve_or_reject(cls, v: MembershipStatus) -> MembershipStatus:
        if v not in (MembershipStatus.approved, MembershipStatus.rejected):
            raise ValueError("Status must be approved or rejected")
        return v


# ─── Events ──────────────────────────────────────────────────────────────────

class EventCreate(BaseModel):
    title: str
    description: Optional[str] = None
    date: date
    time: time
    location: Optional[str] = None
    target_audience: TargetAudience = TargetAudience.all
    max_capacity: Optional[int] = None


class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    date: Optional[date] = None
    time: Optional[time] = None
    location: Optional[str] = None
    target_audience: Optional[TargetAudience] = None
    max_capacity: Optional[int] = None


class EventOut(BaseModel):
    id: int
    title: str
    description: Optional[str]
    date: date
    time: time
    location: Optional[str]
    target_audience: TargetAudience
    max_capacity: Optional[int]
    created_by: int
    created_at: datetime

    model_config = {"from_attributes": True}


class AssignOfficerRequest(BaseModel):
    user_id: int


# ─── RSVP & Attendance ───────────────────────────────────────────────────────

class RSVPRequest(BaseModel):
    rsvp_status: RSVPStatus


class RSVPOut(BaseModel):
    id: int
    user_id: int
    event_id: int
    rsvp_status: RSVPStatus
    qr_code_string: Optional[str]
    is_attended: bool
    attended_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class QRScanRequest(BaseModel):
    qr_code_string: str


class ManualAttendanceRequest(BaseModel):
    event_id: int
    search: str  # name or NIC


class AttendeeOut(BaseModel):
    rsvp_id: int
    user_id: int
    name: str
    nic: str
    email: str
    rsvp_status: RSVPStatus
    is_attended: bool
    attended_at: Optional[datetime]

    model_config = {"from_attributes": True}


# ─── Analytics ───────────────────────────────────────────────────────────────

class OverviewStats(BaseModel):
    total_members: int
    total_volunteers: int
    pending_approvals: int
    total_events: int
    upcoming_events: int
    total_rsvps: int
    total_attended: int

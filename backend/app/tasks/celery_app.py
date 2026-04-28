import asyncio
from datetime import date, timedelta

from celery import Celery
from celery.schedules import crontab
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.config import settings

EVENT_DATE_FORMAT = "%B %d, %Y"

celery_app = Celery(
    "meetbuddy",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    beat_schedule={
        "send-event-reminders": {
            "task": "app.tasks.celery_app.send_event_reminders",
            "schedule": crontab(hour=9, minute=0),
        },
    },
)


def _run_async(coro):
    """Run an async coroutine from a sync Celery task."""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
    return loop.run_until_complete(coro)


@celery_app.task(name="app.tasks.celery_app.send_event_reminders")
def send_event_reminders():
    _run_async(_async_send_event_reminders())


async def _async_send_event_reminders():
    from app.database import AsyncSessionLocal
    from app.models import Event, RSVPAttendance, RSVPStatus
    from app.utils.email import send_event_reminder_email

    today = date.today()
    reminder_start = today + timedelta(days=2)
    reminder_end = today + timedelta(days=3)

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Event).where(
                Event.date >= reminder_start,
                Event.date <= reminder_end,
            )
        )
        events = result.scalars().all()

        for event in events:
            result = await db.execute(
                select(RSVPAttendance)
                .where(
                    RSVPAttendance.event_id == event.id,
                    RSVPAttendance.rsvp_status == RSVPStatus.going,
                )
                .options(selectinload(RSVPAttendance.user))
            )
            rsvps = result.scalars().all()

            event_date_str = event.date.strftime(EVENT_DATE_FORMAT)
            for rsvp in rsvps:
                await send_event_reminder_email(
                    rsvp.user.name,
                    rsvp.user.email,
                    event.title,
                    event_date_str,
                )

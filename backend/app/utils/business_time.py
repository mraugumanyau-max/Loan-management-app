import calendar
from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

# The business's local time zone. Days and months start at midnight HERE.
BUSINESS_TIMEZONE = ZoneInfo("Africa/Harare")


def today_local() -> date:
    """Today's date in business time."""
    return datetime.now(BUSINESS_TIMEZONE).date()


def to_local_date(moment: datetime) -> date:
    """The business-time date of a moment stored in the database.

    SQLite gives back times without a time zone, but they are UTC, so we say so first.
    """
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment.astimezone(BUSINESS_TIMEZONE).date()


def add_months(start: date, months: int) -> date:
    """The same day, `months` months later.

    If that day doesn't exist (e.g. 31 Jan + 1 month), use the last day of the month (28 Feb).
    """
    month_index = start.month - 1 + months
    year = start.year + month_index // 12
    month = month_index % 12 + 1
    last_day_of_month = calendar.monthrange(year, month)[1]
    return date(year, month, min(start.day, last_day_of_month))


def month_range_utc(year: int, month: int) -> tuple[datetime, datetime]:
    """Start and end of a month in business time, converted to UTC."""
    start_local = datetime(year, month, 1, tzinfo=BUSINESS_TIMEZONE)
    if month == 12:
        end_local = datetime(year + 1, 1, 1, tzinfo=BUSINESS_TIMEZONE)
    else:
        end_local = datetime(year, month + 1, 1, tzinfo=BUSINESS_TIMEZONE)
    return start_local.astimezone(UTC), end_local.astimezone(UTC)
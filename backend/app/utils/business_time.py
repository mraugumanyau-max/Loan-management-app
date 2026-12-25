from datetime import UTC, datetime
from zoneinfo import ZoneInfo

# The business's local time zone. Months and days start at midnight HERE.
BUSINESS_TIMEZONE = ZoneInfo("Africa/Harare")


def month_range_utc(year: int, month: int) -> tuple[datetime, datetime]:
    """Start and end of a month in business time, converted to UTC.

    e.g. December 2026 → (30 Nov 22:00 UTC, 31 Dec 22:00 UTC)
    The database stores UTC, so we compare against UTC times.
    """
    start_local = datetime(year, month, 1, tzinfo=BUSINESS_TIMEZONE)

    # The 1st of the NEXT month (December → January of the next year)
    if month == 12:
        end_local = datetime(year + 1, 1, 1, tzinfo=BUSINESS_TIMEZONE)
    else:
        end_local = datetime(year, month + 1, 1, tzinfo=BUSINESS_TIMEZONE)

    return start_local.astimezone(UTC), end_local.astimezone(UTC)
def mask_national_id(value: str) -> str:
    """Hide the middle of a national ID: "63-123456A78" → "63••••••••78".

    The first 2 and last 2 characters stay visible, so staff can tell people apart.
    """
    if len(value) <= 4:
        return "•" * len(value)
    return value[:2] + "•" * (len(value) - 4) + value[-2:]
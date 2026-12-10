from django.db import transaction
from django.utils import timezone

from .models import SequenceCounter


def next_reference_number(scope: str, department_code: str, pattern: str = "{dept}/{year}/{seq:06d}") -> str:
    """
    Returns the next reference number in a series, e.g. next_reference_number
    ("FILE", "REG") -> "REG/2026/000001", then "REG/2026/000002", etc.

    This is only ever called when a File/Correspondence is created WITHOUT
    an explicit reference already supplied — per the "auto-generate but
    editable" decision, a user can always type their own value instead,
    and it's saved as-is.
    """
    year = timezone.now().year
    with transaction.atomic():
        counter, _ = SequenceCounter.objects.select_for_update().get_or_create(
            scope=scope, department_code=department_code, year=year, defaults={"last_value": 0}
        )
        counter.last_value += 1
        counter.save(update_fields=["last_value"])
        value = counter.last_value
    return pattern.format(dept=department_code, year=year, seq=value)


def add_working_days(start_date, working_days: int):
    """Add N working days (Mon-Fri) to a date. Ghanaian public holidays are
    NOT accounted for yet — flagged as a Phase 2+ enhancement if you want a
    holiday calendar wired in."""
    import datetime

    current = start_date
    added = 0
    while added < working_days:
        current += datetime.timedelta(days=1)
        if current.weekday() < 5:  # Mon-Fri
            added += 1
    return current

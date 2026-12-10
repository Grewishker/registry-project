from django.core.management.base import BaseCommand
from django.db import transaction

from apps.departments.models import Cabinet, Category, Department

# ── Starter Cabinet/Category set, approved in the design doc (§13.1) ────
# Super Admin can rename/delete any of these freely from the UI — the
# `is_starter` flag is purely informational, never a lock.
STARTER_STRUCTURE = [
    (
        "General Correspondence",
        "GEN-CORR",
        ["Incoming Mail", "Outgoing Mail", "Circulars & Notices"],
    ),
    (
        "Personnel / HR",
        "HR",
        ["Staff Files", "Appointments", "Queries & Discipline", "Leave"],
    ),
    (
        "Finance",
        "FIN",
        ["Payroll", "Requisitions", "Invoices & Receipts"],
    ),
    (
        "Academic / Programs",
        "ACAD",
        [],  # rename or delete if not relevant to this office
    ),
    (
        "Administration",
        "ADMIN",
        ["Minutes & Reports", "Policy Documents", "Internal Memos"],
    ),
]


def apply_starter_structure(department):
    """Reusable helper: give a department the standard starter Cabinet/
    Category set. Called by this command for the demo department, and can
    be re-used later (e.g. an admin action) when onboarding a new one."""
    created_cabinets = 0
    created_categories = 0
    for cab_name, cab_code, categories in STARTER_STRUCTURE:
        cabinet, cab_created = Cabinet.objects.get_or_create(
            department=department,
            code=cab_code,
            defaults={"name": cab_name, "is_starter": True},
        )
        created_cabinets += int(cab_created)
        for cat_name in categories:
            cat_code = cat_name.lower().replace(" ", "-").replace("&", "and").replace("/", "-")[:30]
            _, cat_created = Category.objects.get_or_create(
                cabinet=cabinet,
                parent_category=None,
                code=cat_code,
                defaults={"name": cat_name, "is_starter": True},
            )
            created_categories += int(cat_created)
    return created_cabinets, created_categories


class Command(BaseCommand):
    help = "Create a demo department and apply the approved starter Cabinet/Category structure to it."

    def add_arguments(self, parser):
        parser.add_argument("--code", default="REG", help="Department short code, e.g. REG")
        parser.add_argument("--name", default="Registry Office", help="Department display name")

    @transaction.atomic
    def handle(self, *args, **options):
        code = options["code"]
        name = options["name"]

        department, created = Department.objects.get_or_create(code=code, defaults={"name": name})
        if created:
            self.stdout.write(self.style.SUCCESS(f"Created department: {department.name} ({department.code})"))
        else:
            self.stdout.write(f"Department already exists: {department.name} ({department.code})")

        cabinets_made, categories_made = apply_starter_structure(department)
        self.stdout.write(
            self.style.SUCCESS(
                f"Starter structure applied: {cabinets_made} cabinet(s), {categories_made} categor(y/ies) created."
            )
        )
        self.stdout.write(
            self.style.WARNING(
                "Reminder: this structure is fully editable/deletable by a Super Admin from the UI — "
                "it's a starting point, not a fixed system requirement."
            )
        )

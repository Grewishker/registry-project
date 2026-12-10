from django.core.management import call_command
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Run every seed command in the correct order: RBAC -> demo department -> demo templates."

    def add_arguments(self, parser):
        parser.add_argument("--dept-code", default="REG")
        parser.add_argument("--dept-name", default="Registry Office")

    def handle(self, *args, **options):
        self.stdout.write("Seeding RBAC (roles + permissions)...")
        call_command("seed_rbac")

        self.stdout.write("Seeding demo department + starter cabinets/categories...")
        call_command("seed_departments", code=options["dept_code"], name=options["dept_name"])

        self.stdout.write("Seeding demo letter templates...")
        call_command("seed_templates")

        self.stdout.write(self.style.SUCCESS("All seed data applied. Now run: python manage.py createsuperuser"))

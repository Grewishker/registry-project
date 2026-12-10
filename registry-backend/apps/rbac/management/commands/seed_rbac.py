from django.core.management.base import BaseCommand
from django.db import transaction

from apps.rbac.models import Permission, Role, RolePermission

# ── Permission catalog ──────────────────────────────────────────────────
# Kept centralised here (not scattered across apps) so the full capability
# list is reviewable in one place, matching §4 of the design doc.
PERMISSIONS = [
    ("department.manage", "Create/edit/delete departments"),
    ("cabinet.manage", "Create/edit/delete cabinets"),
    ("category.manage", "Create/edit/delete categories"),
    ("file.create", "Open a new File Record (folder/dossier)"),
    ("correspondence.create_incoming", "Log an incoming letter via the wizard"),
    ("correspondence.create_outgoing", "Compose/send an outgoing letter"),
    ("template.manage", "Create/edit/delete letter templates"),
    ("template.use", "Use an existing letter template to compose outgoing mail"),
    ("correspondence.change_status", "Update the status/comment of a correspondence"),
    ("file.view_all_department", "View all file records within their department"),
    ("file.view_assigned_only", "View only file records/correspondence assigned to them"),
    ("file.view_confidential", "View file records flagged confidential"),
    ("filemovement.create", "Log a physical file movement (send/receive)"),
    ("user.manage", "Manage user accounts and department-role assignments"),
    ("auditlog.view", "View the audit log"),
    ("report.view_cross_department", "View reports spanning multiple departments"),
]

# ── Role -> permission codes ─────────────────────────────────────────────
# Super Admin is NOT listed here — it's User.is_superuser, a full bypass.
ROLE_PERMISSIONS = {
    "DEPT_HEAD": [
        "department.manage",
        "cabinet.manage",
        "category.manage",
        "file.create",
        "correspondence.create_incoming",
        "correspondence.create_outgoing",
        "template.manage",
        "template.use",
        "correspondence.change_status",
        "file.view_all_department",
        "file.view_confidential",
        "filemovement.create",
        "user.manage",
        "auditlog.view",
    ],
    "SECRETARY": [
        "file.create",
        "correspondence.create_incoming",
        "correspondence.create_outgoing",
        "template.use",
        "correspondence.change_status",
        "file.view_all_department",
        "filemovement.create",
    ],
    "STAFF": [
        "correspondence.change_status",
        "file.view_assigned_only",
        "filemovement.create",
    ],
}

ROLES = {
    "DEPT_HEAD": ("Department Head", "Oversees a department's registry, staff, and reporting."),
    "SECRETARY": ("Secretary", "Logs incoming/outgoing correspondence and manages day-to-day filing."),
    "STAFF": ("Staff", "Actions correspondence assigned to them; limited visibility."),
}


class Command(BaseCommand):
    help = "Seed the launch Roles, Permission catalog, and Role-Permission matrix."

    @transaction.atomic
    def handle(self, *args, **options):
        for code, description in PERMISSIONS:
            perm, created = Permission.objects.get_or_create(code=code, defaults={"description": description})
            if not created and perm.description != description:
                perm.description = description
                perm.save(update_fields=["description"])
        self.stdout.write(self.style.SUCCESS(f"Permissions ensured: {len(PERMISSIONS)}"))

        role_objs = {}
        for code, (name, description) in ROLES.items():
            role, _ = Role.objects.get_or_create(
                code=code, defaults={"name": name, "description": description, "is_system": True}
            )
            role_objs[code] = role
        self.stdout.write(self.style.SUCCESS(f"Roles ensured: {', '.join(ROLES.keys())}"))

        for role_code, perm_codes in ROLE_PERMISSIONS.items():
            role = role_objs[role_code]
            for perm_code in perm_codes:
                permission = Permission.objects.get(code=perm_code)
                RolePermission.objects.get_or_create(role=role, permission=permission)
        self.stdout.write(self.style.SUCCESS("Role-permission matrix applied."))

        self.stdout.write(self.style.SUCCESS("RBAC seed complete."))

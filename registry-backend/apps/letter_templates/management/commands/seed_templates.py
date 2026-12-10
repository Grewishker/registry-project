from django.core.management.base import BaseCommand
from django.db import transaction

from apps.letter_templates.models import LetterTemplate

# ── Demo templates (approved §13.2) ─────────────────────────────────────
# Global (department=None) so they're usable everywhere immediately.
# Marked is_demo=True purely so the UI can show a "replace with your real
# template" hint — delete or edit these anytime once you have your actual
# letter formats.
DEMO_TEMPLATES = [
    {
        "name": "General Memo",
        "category": LetterTemplate.CATEGORY_MEMO,
        "body_html": (
            "TO: {{recipient_name}}\n"
            "FROM: {{sender_name}}\n"
            "DATE: {{date}}\n"
            "SUBJECT: {{subject}}\n\n"
            "{{body}}\n\n"
            "CC: {{cc}}"
        ),
    },
    {
        "name": "Introduction Letter",
        "category": LetterTemplate.CATEGORY_INTRODUCTION,
        "body_html": (
            "Date: {{date}}\n\n"
            "To Whom It May Concern,\n\n"
            "This letter introduces {{bearer_name}}, who is {{bearer_role}} with our office. "
            "{{bearer_name}} is visiting {{organization_name}} for the purpose of {{purpose}}. "
            "Kindly accord {{bearer_name}} the necessary assistance.\n\n"
            "Yours faithfully,\n"
            "{{signatory_name}}\n"
            "{{signatory_title}}"
        ),
    },
    {
        "name": "Query Letter",
        "category": LetterTemplate.CATEGORY_QUERY,
        "body_html": (
            "Date: {{date}}\n\n"
            "To: {{staff_name}}\n"
            "Subject: Query — {{subject}}\n\n"
            "It has come to the attention of management that {{incident_description}}. "
            "You are hereby requested to provide a written explanation for this matter "
            "on or before {{response_deadline}}.\n\n"
            "Failure to respond by the stated date may result in further action.\n\n"
            "{{signatory_name}}\n"
            "{{signatory_title}}"
        ),
    },
    {
        "name": "Invitation Letter",
        "category": LetterTemplate.CATEGORY_INVITATION,
        "body_html": (
            "Date: {{date}}\n\n"
            "Dear {{recipient_name}},\n\n"
            "You are cordially invited to {{event_name}}, taking place on {{event_date}} "
            "at {{event_venue}}.\n\n"
            "Kindly confirm your attendance by {{rsvp_date}}.\n\n"
            "We look forward to your presence.\n\n"
            "{{signatory_name}}\n"
            "{{signatory_title}}"
        ),
    },
]


class Command(BaseCommand):
    help = "Seed 4 demo letter templates (Memo, Introduction, Query, Invitation)."

    @transaction.atomic
    def handle(self, *args, **options):
        created_count = 0
        for template_data in DEMO_TEMPLATES:
            _, created = LetterTemplate.objects.get_or_create(
                name=template_data["name"],
                defaults={
                    "category": template_data["category"],
                    "body_html": template_data["body_html"],
                    "is_demo": True,
                    "is_active": True,
                },
            )
            created_count += int(created)
        self.stdout.write(self.style.SUCCESS(f"Demo templates ensured: {len(DEMO_TEMPLATES)} ({created_count} newly created)."))
        self.stdout.write(
            self.style.WARNING("These are placeholders — replace with your office's real letter formats anytime.")
        )

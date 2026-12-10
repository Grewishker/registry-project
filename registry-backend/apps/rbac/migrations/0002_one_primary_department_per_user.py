from django.db import migrations, models
from django.db.models import Q


class Migration(migrations.Migration):

    dependencies = [
        ("rbac", "0001_initial"),
    ]

    operations = [
        migrations.AddConstraint(
            model_name="userdepartmentrole",
            constraint=models.UniqueConstraint(
                condition=Q(is_primary=True),
                fields=("user",),
                name="one_primary_department_per_user",
            ),
        ),
    ]

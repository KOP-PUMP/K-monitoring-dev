from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("engineer", "0012_engineerreportcheckresult_summary"),
    ]

    operations = [
        migrations.AddField(
            model_name="engineerreportcheckcal",
            name="npsha_unit",
            field=models.TextField(blank=True, max_length=10, null=True),
        ),
    ]

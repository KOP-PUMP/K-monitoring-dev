from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("engineer", "0011_engineerreportcheckvibration_sensor_placement"),
    ]

    operations = [
        migrations.AddField(
            model_name="engineerreportcheckresult",
            name="overall_assessment",
            field=models.CharField(blank=True, max_length=10, null=True),
        ),
        migrations.AddField(
            model_name="engineerreportcheckresult",
            name="summary_text",
            field=models.TextField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="engineerreportcheckresult",
            name="recommendations",
            field=models.TextField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="engineerreportcheckresult",
            name="next_inspection",
            field=models.CharField(blank=True, max_length=100, null=True),
        ),
        migrations.AddField(
            model_name="engineerreportcheckresult",
            name="inspector_position",
            field=models.CharField(blank=True, max_length=100, null=True),
        ),
    ]

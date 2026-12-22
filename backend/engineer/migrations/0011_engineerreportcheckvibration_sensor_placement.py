# Generated for K-Monitoring: store vibration sensor placement per measurement point.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('engineer', '0010_remove_engineerreportcheckvibration_env_vibration_unit_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='engineerreportcheckvibration',
            name='pump_nde_axial_axis',
            field=models.CharField(blank=True, max_length=1, null=True),
        ),
        migrations.AddField(
            model_name='engineerreportcheckvibration',
            name='pump_nde_sensor_angle',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='engineerreportcheckvibration',
            name='pump_de_axial_axis',
            field=models.CharField(blank=True, max_length=1, null=True),
        ),
        migrations.AddField(
            model_name='engineerreportcheckvibration',
            name='pump_de_sensor_angle',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='engineerreportcheckvibration',
            name='motor_nde_axial_axis',
            field=models.CharField(blank=True, max_length=1, null=True),
        ),
        migrations.AddField(
            model_name='engineerreportcheckvibration',
            name='motor_nde_sensor_angle',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='engineerreportcheckvibration',
            name='motor_de_axial_axis',
            field=models.CharField(blank=True, max_length=1, null=True),
        ),
        migrations.AddField(
            model_name='engineerreportcheckvibration',
            name='motor_de_sensor_angle',
            field=models.IntegerField(blank=True, null=True),
        ),
    ]

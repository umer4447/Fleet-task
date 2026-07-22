"""Small deterministic helpers for building fixtures in tests.

Kept intentionally simple (no Faker) so assertions stay predictable.
"""
from datetime import date
from decimal import Decimal

from fleet import models


def make_office(name="HQ", city="Metropolis"):
    return models.Office.objects.create(name=name, city=city)


def make_mechanic(name="Alex", certification_number="CERT-1", active=True):
    return models.Mechanic.objects.create(
        name=name, certification_number=certification_number, active=active
    )


_vin_counter = {"n": 0}


def _next_vin():
    _vin_counter["n"] += 1
    return f"VIN{_vin_counter['n']:014d}"  # 17 chars


def make_vehicle(office, vin=None, license_plate="PLATE-1", make="Toyota",
                 model="Corolla", year=2020, active=True):
    return models.Vehicle.objects.create(
        vin=vin or _next_vin(),
        license_plate=license_plate,
        make=make,
        model=model,
        year=year,
        office=office,
        active=active,
    )


def make_record(vehicle, mechanic, maintenance_date=date(2024, 1, 1),
                maintenance_type=models.MaintenanceRecord.MaintenanceType.ROUTINE,
                cost="100.00", notes=""):
    return models.MaintenanceRecord.objects.create(
        vehicle=vehicle,
        mechanic=mechanic,
        maintenance_date=maintenance_date,
        maintenance_type=maintenance_type,
        cost=Decimal(cost),
        notes=notes,
    )

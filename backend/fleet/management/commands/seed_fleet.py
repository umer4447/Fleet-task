import random
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone
from faker import Faker

from fleet import models

# Deterministic seed so repeated runs (and demos) produce the same dataset.
SEED = 12345

VIN_ALPHABET = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789"  # excludes I, O, Q per VIN convention

DEMO_USERNAME = "demo"
DEMO_PASSWORD = "demo12345"


class Command(BaseCommand):
    help = "Seed the database with realistic fleet data for manual testing."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Clear existing fleet data before seeding.",
        )

    def handle(self, *args, **options):
        if models.Vehicle.objects.exists() or models.Office.objects.exists():
            if not options["force"]:
                self.stdout.write(
                    self.style.WARNING(
                        "Fleet data already exists; rerun with --force to rebuild seed data."
                    )
                )
                return
            self.stdout.write("Clearing existing fleet data...")
            models.MaintenanceRecord.objects.all().delete()
            models.Vehicle.objects.all().delete()
            models.Mechanic.objects.all().delete()
            models.Office.objects.all().delete()

        fake = Faker()
        Faker.seed(SEED)
        random.seed(SEED)
        today = timezone.localdate()

        # --- Offices ---
        offices = [
            models.Office.objects.create(name=fake.city(), city=fake.city())
            for _ in range(8)
        ]

        # --- Mechanics (~20% inactive, unique certification numbers) ---
        mechanics = [
            models.Mechanic.objects.create(
                name=fake.name(),
                certification_number=fake.unique.bothify("CERT-#####"),
                active=random.random() > 0.2,
            )
            for _ in range(15)
        ]

        # --- Vehicles (~85% active, unique VINs, plates unique among active) ---
        makes = {
            "Toyota": ["Corolla", "Camry", "Hilux", "RAV4"],
            "Ford": ["Focus", "Transit", "Ranger", "Escape"],
            "Volkswagen": ["Golf", "Passat", "Caddy", "Tiguan"],
            "Nissan": ["Sentra", "Navara", "Qashqai", "Leaf"],
        }
        vehicles = []
        used_active_plates = set()
        for _ in range(200):
            active = random.random() > 0.15
            make = random.choice(list(makes))
            model = random.choice(makes[make])
            plate = fake.unique.bothify("???-####").upper()
            if active:
                used_active_plates.add(plate)
            vehicles.append(
                models.Vehicle(
                    vin="".join(random.choices(VIN_ALPHABET, k=17)),
                    license_plate=plate,
                    make=make,
                    model=model,
                    year=random.randint(2005, today.year),
                    office=random.choice(offices),
                    active=active,
                )
            )
        vehicles = models.Vehicle.objects.bulk_create(vehicles)

        # --- Maintenance records ---
        # A few "heavy" vehicles get hundreds of records to exercise the detail
        # endpoint's no-N+1 requirement. Some active vehicles are deliberately left
        # with zero records or only stale (>365-day-old) records so the
        # "needing maintenance" report returns rows.
        active_vehicles = [v for v in vehicles if v.active]
        heavy_vehicles = random.sample(active_vehicles, k=4)
        heavy_ids = {v.id for v in heavy_vehicles}
        # never_serviced / stale_only are drawn from the remaining active vehicles so
        # they never collide with the heavy vehicles (which must keep their records).
        remaining = [v for v in active_vehicles if v.id not in heavy_ids]
        special = random.sample(remaining, k=24)
        never_serviced = {v.id for v in special[:12]}
        stale_only = {v.id for v in special[12:]}

        records = []
        for vehicle in vehicles:
            if vehicle.id in never_serviced:
                continue
            if vehicle.id in heavy_ids:
                count = random.randint(300, 500)
            else:
                count = random.randint(0, 20)

            for _ in range(count):
                if vehicle.id in stale_only:
                    # Only old records (1.1 - 3 years ago).
                    days_ago = random.randint(400, 1095)
                else:
                    days_ago = random.randint(0, 1095)
                records.append(
                    models.MaintenanceRecord(
                        vehicle=vehicle,
                        mechanic=random.choice(mechanics),
                        maintenance_date=today - timedelta(days=days_ago),
                        maintenance_type=random.choice(
                            models.MaintenanceRecord.MaintenanceType.values
                        ),
                        cost=Decimal(random.uniform(50, 3000)).quantize(Decimal("0.01")),
                        notes=fake.sentence() if random.random() > 0.5 else "",
                    )
                )
        models.MaintenanceRecord.objects.bulk_create(records, batch_size=1000)

        # --- Demo user for obtaining JWT tokens ---
        User = get_user_model()
        user, _ = User.objects.get_or_create(
            username=DEMO_USERNAME, defaults={"is_staff": True, "is_superuser": True}
        )
        user.is_staff = True
        user.is_superuser = True
        user.set_password(DEMO_PASSWORD)
        user.save()

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed data created: {len(offices)} offices, {len(mechanics)} mechanics, "
                f"{len(vehicles)} vehicles, {len(records)} maintenance records."
            )
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Demo login for JWT / admin: username='{DEMO_USERNAME}' password='{DEMO_PASSWORD}'"
            )
        )

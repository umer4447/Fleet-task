from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from fleet import models
from fleet.tests import factories


class CrudPermissionTests(APITestCase):
    """Reads are open; writes require authentication (IsAuthenticatedOrReadOnly)."""

    def setUp(self):
        self.user = get_user_model().objects.create_user("tester", password="pw")
        self.office = factories.make_office()

    def test_list_is_open_to_anonymous(self):
        resp = self.client.get("/api/offices/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_create_requires_authentication(self):
        resp = self.client.post("/api/offices/", {"name": "New", "city": "Town"})
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_authenticated_create_succeeds(self):
        self.client.force_authenticate(self.user)
        resp = self.client.post("/api/offices/", {"name": "New", "city": "Town"})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)


class OfficeCrudTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user("tester", password="pw")
        self.client.force_authenticate(self.user)

    def test_full_lifecycle(self):
        create = self.client.post("/api/offices/", {"name": "Depot", "city": "Riverside"})
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        office_id = create.data["id"]

        retrieve = self.client.get(f"/api/offices/{office_id}/")
        self.assertEqual(retrieve.status_code, status.HTTP_200_OK)
        self.assertEqual(retrieve.data["name"], "Depot")

        update = self.client.patch(f"/api/offices/{office_id}/", {"city": "Lakeside"})
        self.assertEqual(update.status_code, status.HTTP_200_OK)
        self.assertEqual(update.data["city"], "Lakeside")

        delete = self.client.delete(f"/api/offices/{office_id}/")
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(models.Office.objects.filter(pk=office_id).exists())


class VehicleValidationTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user("tester", password="pw")
        self.client.force_authenticate(self.user)
        self.office = factories.make_office()

    def _payload(self, **overrides):
        payload = {
            "vin": "1HGCM82633A004352",
            "license_plate": "NEW-1",
            "make": "Honda",
            "model": "Accord",
            "year": 2021,
            "office": self.office.id,
            "active": True,
        }
        payload.update(overrides)
        return payload

    def test_create_normalizes_vin(self):
        resp = self.client.post("/api/vehicles/", self._payload(vin="  abc12345678901234 "))
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["vin"], "ABC12345678901234")

    def test_duplicate_vin_returns_400(self):
        factories.make_vehicle(self.office, vin="1HGCM82633A004352", license_plate="X-1")
        resp = self.client.post("/api/vehicles/", self._payload())
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("vin", resp.data)

    def test_active_plate_conflict_returns_400(self):
        factories.make_vehicle(self.office, license_plate="TAKEN-1", active=True)
        resp = self.client.post("/api/vehicles/", self._payload(license_plate="TAKEN-1"))
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("license_plate", resp.data)

    def test_plate_reuse_allowed_when_existing_is_inactive(self):
        factories.make_vehicle(self.office, license_plate="REUSE-1", active=False)
        resp = self.client.post("/api/vehicles/", self._payload(license_plate="REUSE-1"))
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

    def test_delete_office_with_vehicles_returns_409(self):
        # PROTECT should surface as a clean 409, not an unhandled 500.
        office = factories.make_office(name="Busy", city="Town")
        factories.make_vehicle(office, license_plate="PROT-1")
        resp = self.client.delete(f"/api/offices/{office.id}/")
        self.assertEqual(resp.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(models.Office.objects.filter(pk=office.id).exists())

    def test_delete_mechanic_with_records_returns_409(self):
        office = factories.make_office(name="Garage", city="Town")
        vehicle = factories.make_vehicle(office, license_plate="PROT-2")
        mechanic = factories.make_mechanic(certification_number="CERT-PROT")
        factories.make_record(vehicle, mechanic)
        resp = self.client.delete(f"/api/mechanics/{mechanic.id}/")
        self.assertEqual(resp.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(models.Mechanic.objects.filter(pk=mechanic.id).exists())

    def test_negative_cost_maintenance_returns_400(self):
        vehicle = factories.make_vehicle(self.office, license_plate="MR-1")
        mechanic = factories.make_mechanic()
        resp = self.client.post(
            "/api/maintenance-records/",
            {
                "vehicle": vehicle.id,
                "mechanic": mechanic.id,
                "maintenance_date": "2024-05-01",
                "maintenance_type": "routine",
                "cost": "-1.00",
            },
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("cost", resp.data)

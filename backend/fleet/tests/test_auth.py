from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from fleet.tests import factories


class JwtAuthTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user("driver", password="secret123")
        self.office = factories.make_office()

    def test_token_obtain_returns_access_and_refresh(self):
        resp = self.client.post(
            "/api/auth/token/", {"username": "driver", "password": "secret123"}
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn("access", resp.data)
        self.assertIn("refresh", resp.data)

    def test_token_refresh(self):
        obtain = self.client.post(
            "/api/auth/token/", {"username": "driver", "password": "secret123"}
        )
        refresh = self.client.post(
            "/api/auth/token/refresh/", {"refresh": obtain.data["refresh"]}
        )
        self.assertEqual(refresh.status_code, status.HTTP_200_OK)
        self.assertIn("access", refresh.data)

    def test_bad_credentials_rejected(self):
        resp = self.client.post(
            "/api/auth/token/", {"username": "driver", "password": "wrong"}
        )
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_bearer_token_authorizes_writes(self):
        token = self.client.post(
            "/api/auth/token/", {"username": "driver", "password": "secret123"}
        ).data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        resp = self.client.post("/api/offices/", {"name": "Auth", "city": "Ville"})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

    def test_reads_do_not_require_token(self):
        resp = self.client.get("/api/vehicles/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

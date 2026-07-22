# Fleet Maintenance API

> **Solution notes (candidate submission).** The implemented solution is documented
> here; the original challenge brief follows under [Original challenge brief](#original-challenge-brief).

📹 **[Watch the demo (Loom)](https://www.loom.com/share/df538ee2ba5240468807cdd1dd8d3459)** — frontend working end-to-end against the backend (search → detail → login → create/edit).

**Demo login:** `demo` / `demo12345` (seeded superuser — works for the frontend login, JWT, and Django admin at `/admin`; created by `python manage.py seed_fleet`).

## Stack

- **Backend** — Django 5.2 + Django REST Framework, SQLite, `django-filter`, `djangorestframework-simplejwt`. App code lives in `backend/fleet/`.
- **Frontend** — Next.js 16 (App Router) + React 19 + Material UI 7 + TanStack Query + axios, in `frontend/`.

## Run the backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_fleet        # dummy data via Faker; add --force to rebuild
python manage.py runserver 0.0.0.0:8000
```

The API is served under `http://localhost:8000/api`. Django admin is at `/admin`
(log in with the seeded demo account). The seed command is deterministic and creates
8 offices, 15 mechanics, 200 vehicles and ~3,000 maintenance records — including a few
vehicles with hundreds of records to exercise the detail endpoint.

## Run the frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```

`NEXT_PUBLIC_API_BASE_URL` defaults to `http://localhost:8000/api`.

## Run the tests

```bash
cd backend
python manage.py test fleet        # 39 tests
```

Tests cover the model constraints, every endpoint, the search filters, JWT auth, and
assert query counts on the aggregation and detail endpoints (`assertNumQueries`) to
lock in the performance characteristics.

## Endpoints

| Purpose                      | Endpoint                                                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| CRUD                         | `/api/offices/`, `/api/vehicles/`, `/api/mechanics/`, `/api/maintenance-records/`                                       |
| Office summary               | `GET /api/offices/summary/`                                                                                             |
| Vehicle search               | `GET /api/vehicles/?office=&active=&make=&model=&maintenance_after=&maintenance_before=&mechanic_certification_number=` |
| Vehicle detail               | `GET /api/vehicles/{id}/`                                                                                               |
| Maintenance history          | `GET /api/vehicles/{id}/maintenance-history/`                                                                           |
| Assign office                | `POST /api/vehicles/{id}/assign/` body `{"office": <id>}`                                                               |
| Mechanic workload            | `GET /api/mechanics/workload/`                                                                                          |
| Vehicles needing maintenance | `GET /api/vehicles/needing-maintenance/`                                                                                |
| Duplicate check              | `GET /api/vehicles/check-duplicate/?vin=&license_plate=`                                                                |
| JWT                          | `POST /api/auth/token/`, `POST /api/auth/token/refresh/`                                                                |

## Authentication (bonus)

JWT via SimpleJWT. **Reads are open** so the frontend renders without a login;
**writes require a Bearer token** (`IsAuthenticatedOrReadOnly`). Seeded demo account:
**`demo` / `demo12345`**. The frontend has a login page and only shows create/edit/
delete/reassign controls once you are logged in.

## Performance

- **Vehicle detail** uses `select_related` + a `Prefetch` so it runs in a constant
  **2 queries regardless of maintenance-record count** (a vehicle with 400+ records is
  as cheap as one with none — verified by an `assertNumQueries` test).
- **Office summary** and **mechanic workload** compute entirely in the database
  (correlated subqueries / filtered aggregates), never per-row in Python. Summary uses
  independent subqueries so the vehicle→record join can't multiply the vehicle count.
- Indexes back the search, summary, workload and needing-maintenance queries.

## Frontend highlights

- Vehicle-search filters live **entirely in the URL** (shareable, bookmarkable,
  reload-safe): read from async `searchParams` in a Server Component and passed to a
  client view, so there is no `useSearchParams` Suspense trap at build time.
- Consistent loading / empty / error states via a shared `AsyncBoundary`; mutations
  invalidate the affected caches; lists keep previous data while refetching.
- Chosen "extra" endpoint: the **Office Summary dashboard** (with Mechanic Workload and
  Needs-Maintenance tabs).

## Assumptions

- Responses are **snake_case** (matching the brief's JSON examples).
- "A license plate cannot be shared by two active vehicles" → a **partial unique index**
  on active vehicles only; an inactive vehicle may keep a plate a new active vehicle
  reuses. Enforced in the serializer with the DB constraint as a safety net.
- "Maintenance cost during the last 12 months" = a rolling **365 days**; mechanic
  workload "current year" = the current **calendar year**.
- The vehicle-search date range matches vehicles that have **some** record on/after
  `maintenance_after` **and** some record on/before `maintenance_before` (possibly
  different records).
- "Assign vehicle records only the new office assignment" = update the vehicle's office
  FK; no separate assignment-history table.
- Duplicate check: VIN conflict is global; license-plate conflict counts only **active**
  vehicles.

## Tradeoffs

- JWT tokens are kept in **localStorage** — simple for a client-only SPA, but readable by
  JS (XSS-exposed). Production should prefer an httpOnly cookie set by a server.
- `COERCE_DECIMAL_TO_STRING=False` renders costs as JSON **numbers** (matches the
  example) rather than strings, trading a little wire precision for ergonomics.
- The frontend uses plain MUI `Table` + controlled forms (no data-grid or form library)
  to avoid extra dependencies.
- The seeded demo user is a superuser for convenience.

---

## Original challenge brief

Build a REST API for managing a fleet of vehicles and their maintenance history.

Use Python, Django and Django REST Framework.

The API does not need authentication or a frontend.

## Domain

A company owns vehicles that are assigned to offices around the country.
Vehicles periodically receive maintenance services performed by mechanics.
A vehicle may have many maintenance records.
A mechanic may service many vehicles.
Each office has many vehicles.

Offices

An office has:

- name
- city

Vehicles

A vehicle has:

- VIN (Vehicle Identification Number)
- license plate
- make
- model
- year
- office
- active flag

A VIN must uniquely identify a vehicle.
A license plate cannot be shared by two active vehicles.

Provide CRUD endpoints.

A mechanic has:

name
certification number
active flag

Provide CRUD endpoints.

Maintenance Records

A maintenance record contains:

vehicle
mechanic
maintenance date
maintenance type
cost
notes

Provide CRUD endpoints.

## API endpoints

1. CRUD endpoints for offices, vehicles, mechanics and maintenance records.

2. Office summary

It should return every office together with:

- number of active vehicles
- total maintenance cost during the last 12 months
- date of the most recent maintenance performed on any vehicle in that office

Example:
[
{
"name": "New York",
"city": "New York",
"active_vehicle_count": 42,
"maintenance_cost_last_year": 81250.50,
"last_maintenance": "2025-02-18"
}
]

3. Vehicle search

It should support optional filtering by any combination of:

- office
- active/inactive
- make
- model
- maintenance performed between two dates
- mechanic certification number

4. Vehicle details

Return vehicle details together with:

- office information
- complete maintenance history
- mechanic information for each maintenance record

The endpoint should perform well when a vehicle has hundreds of maintenance records.

5. Vehicle maintenance history

Provide an endpoint that returns the maintenance history for a single vehicle ordered from newest to oldest.

6. Assign vehicle

Provide an endpoint that moves a vehicle from one office to another.

The endpoint should record only the new office assignment.

7. Mechanic workload

It should return:

- mechanic name
- number of maintenance records completed during the current year
- total maintenance cost of work performed during the current year

Order mechanics from busiest to least busy.

8. Vehicles needing maintenance

It should return all active vehicles that satisfy either of the following:

- have never received maintenance
- last maintenance was more than 365 days ago

Order by oldest maintenance first.

9. Duplicate vehicle check

Given VIN and license plate, it should return whether another conflicting vehicle already exists and identifies the conflicting fields.

Example:

{
"conflicts": [
"vin",
"license_plate"
]
}

## Front-end

If you know React, implement a front-end that uses the CRUD endpoints, the vehicle search one
and another endpoint you choose.

The Next.js 16 + React 19 app in `frontend/` is pre-wired for this challenge. Material UI handles
layout, axios powers HTTP requests, and `@tanstack/react-query` is ready for data fetching.

## Error Handling

Return appropriate HTTP status codes for invalid requests.
Validation errors should include meaningful messages.

## Project Structure

- `backend/`: Empty Django project.
- `frontend/`: Empty Next.js app.

## Getting Started

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 0.0.0.0:8000
```

### Frontend

```bash
cd frontend
npm install
# NEXT_PUBLIC_API_BASE_URL defaults to http://localhost:8000/api
npm run dev
```

Visit `http://localhost:3000` in your web browser to run it.

## Deliverables

source code
database migrations
a Django management command that fills the database with dummy data to make manually testing your app easier (suggestion: use the faker Python library)
README describing:
how to run the project
how to run tests
assumptions made
chosen tradeoffs  
if front-end was implemented, record and share a brief video (max 2 minutes) demonstrating the frontend working end-to-end with the backend.

## Evaluation Criteria

- **Backend (50%)** – API design, database queries performance, appropriate use of Django and Django Rest Framework
- **Frontend (25%)** – UX clarity, filter UX tied to query params, state/data management, handling
  of loading/empty/error cases, and overall polish.
- **Code Quality (15%)** – Code structure, testing where it adds value, documentation/readability, naming
- **Product Thinking (10%)** – Workflow clarity, assumptions noted, and thoughtful UX details (if front-end is implemented)

## Optional Bonus

Authentication using JWT is not required but welcome if time allows.

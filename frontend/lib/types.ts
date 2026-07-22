// API contract for the Fleet Maintenance API. The backend serializes snake_case,
// so these interfaces intentionally use snake_case keys (do not camelCase them).

export type MaintenanceType =
  | 'routine'
  | 'oil_change'
  | 'tire'
  | 'brakes'
  | 'inspection'
  | 'repair';

export interface Office {
  id: number;
  name: string;
  city: string;
}

export interface OfficeSummary {
  id: number;
  name: string;
  city: string;
  active_vehicle_count: number;
  maintenance_cost_last_year: number;
  last_maintenance: string | null;
}

export interface Mechanic {
  id: number;
  name: string;
  certification_number: string;
  active: boolean;
}

export interface MechanicWorkload {
  id: number;
  name: string;
  certification_number: string;
  records_this_year: number;
  cost_this_year: number;
}

export interface Vehicle {
  id: number;
  vin: string;
  license_plate: string;
  make: string;
  model: string;
  year: number;
  office: number;
  office_name: string;
  active: boolean;
}

export interface VehicleNeedingMaintenance extends Vehicle {
  last_maintenance_date: string | null;
}

export interface MaintenanceRecordNested {
  id: number;
  maintenance_date: string;
  maintenance_type: MaintenanceType;
  cost: number;
  notes: string;
  mechanic: Mechanic;
}

export interface VehicleDetail {
  id: number;
  vin: string;
  license_plate: string;
  make: string;
  model: string;
  year: number;
  active: boolean;
  office: Office;
  maintenance_records: MaintenanceRecordNested[];
}

export interface MaintenanceRecord {
  id: number;
  vehicle: number;
  mechanic: number;
  maintenance_date: string;
  maintenance_type: MaintenanceType;
  cost: number;
  notes: string;
  created_at: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface VehicleSearchFilters {
  office?: string;
  active?: string;
  make?: string;
  model?: string;
  maintenance_after?: string;
  maintenance_before?: string;
  mechanic_certification_number?: string;
  page?: string;
}

export interface DuplicateCheckResponse {
  conflicts: string[];
}

export interface TokenPair {
  access: string;
  refresh: string;
}

// ---- Write payloads ----

export type OfficeInput = Omit<Office, 'id'>;
export type MechanicInput = Omit<Mechanic, 'id'>;
export type VehicleInput = Omit<Vehicle, 'id' | 'office_name'>;
export type MaintenanceRecordInput = Omit<MaintenanceRecord, 'id' | 'created_at'>;

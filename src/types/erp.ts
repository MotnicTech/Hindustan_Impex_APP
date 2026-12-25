export type RoleName = 'super_admin' | 'employee' | 'driver' | 'cha_user' | string;

export interface PermissionEntry {
  code?: string;
  module_code?: string;
  name?: string;
  can_view?: boolean;
  can_create?: boolean;
  can_edit?: boolean;
  can_delete?: boolean;
  can_approve?: boolean;
}

export interface ErpUser {
  id: number;
  name: string;
  email: string;
  mobile?: string;
  role?: RoleName;
  role_name?: RoleName;
  roleDisplay?: string;
  role_display?: string;
  role_id?: number;
  cha_id?: number | null;
  language?: string;
  status?: string;
}

export interface ApiEnvelope<T = any> {
  success: boolean;
  data?: T;
  message?: string;
}

export type PortalKey = 'dashboard' | 'driver' | 'cha-portal';

export type AdminRouteKey =
  | 'dashboard'
  | 'exports'
  | 'imports'
  | 'shipments'
  | 'purchases'
  | 'proformas'
  | 'invoices'
  | 'inventory'
  | 'products'
  | 'customers'
  | 'suppliers'
  | 'transporters'
  | 'vehicles'
  | 'containers'
  | 'chas'
  | 'trips'
  | 'weighbridge'
  | 'eway-bills'
  | 'payments'
  | 'documents'
  | 'reports'
  | 'users'
  | 'parties'
  | 'profile';

export interface RouteFilterState {
  id?: string | number;
  transporter_id?: string | number;
  type?: string;
  status?: string;
}

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import axios from 'axios';
import api, { TOKEN_STORAGE_KEY, setMemoryToken } from '../src/services/api/client';
import { setApiBaseUrl } from '../src/config/api';
import { NAV_SECTIONS } from '../src/components/layout/AppShell';
import App from '../App';

const TEST_API_URL = 'http://127.0.0.1:5002/api';

// Mock WebView & react-native-svg for Node/Jest UI rendering tests
jest.mock('react-native-webview', () => {
  const { View } = require('react-native');
  return { WebView: View };
});

describe('Hindustan Impex Mobile APP — End-to-End API & Portal Verification', () => {
  let adminToken = '';
  let employeeToken = '';
  let driverToken = '';
  let masters: any = {};

  beforeAll(async () => {
    await setApiBaseUrl(TEST_API_URL);
  });

  afterAll(async () => {
    setMemoryToken(null);
  });

  test('TC-AUTH-01 & TC-AUTH-02: Invalid credentials rejected cleanly with server message', async () => {
    let status = 0;
    try {
      await api.post('/auth/login', { emailOrMobile: 'admin@importexport.com', password: 'wrong-password' });
    } catch (err: any) {
      status = err?.response?.status;
      expect(err?.response?.data?.message).toBeTruthy();
    }
    expect(status).toBe(401);
  });

  test('TC-AUTH-03: Super Admin login & /auth/me persistence', async () => {
    const loginRes = await api.post('/auth/login', {
      emailOrMobile: 'admin@importexport.com',
      password: 'admin123',
    });
    expect(loginRes.data.success).toBe(true);
    const loginUser = loginRes.data.user || loginRes.data.data?.user;
    const token = loginRes.data.token || loginRes.data.data?.token;
    expect(loginUser.role).toBe('super_admin');
    adminToken = token;
    setMemoryToken(adminToken);

    const meRes = await api.get('/auth/me');
    expect(meRes.data.success).toBe(true);
    const meUser = meRes.data.user || meRes.data.data?.user;
    expect(meUser.email).toBe('admin@importexport.com');
    expect(Array.isArray(meRes.data.permissions)).toBe(true);
    expect(NAV_SECTIONS.flatMap((s) => s.items).length).toBeGreaterThanOrEqual(21);
  });

  test('TC-AUTH-04 & TC-AUTH-05: Employee & Driver roles authenticate with distinct role payloads', async () => {
    const empRes = await axios.post(`${TEST_API_URL}/auth/login`, {
      emailOrMobile: 'employee@importexport.com',
      password: 'employee123',
    });
    expect(empRes.data.success).toBe(true);
    expect(empRes.data.user.role).toBe('employee');
    employeeToken = empRes.data.token;
    expect(employeeToken).toBeTruthy();

    const drvRes = await axios.post(`${TEST_API_URL}/auth/login`, {
      emailOrMobile: 'driver@importexport.com',
      password: 'driver123',
    });
    expect(drvRes.data.success).toBe(true);
    expect(drvRes.data.user.role).toBe('driver');
    driverToken = drvRes.data.token;
    expect(driverToken).toBeTruthy();
  });

  test('TC-DASH-01 & TC-SYS-UI: Executive Dashboard KPIs, trends & App root render', async () => {
    setMemoryToken(adminToken);
    const dashRes = await api.get('/dashboard/stats');
    expect(dashRes.data.success).toBe(true);
    expect(dashRes.data.data.kpis).toBeDefined();
    expect(Array.isArray(dashRes.data.data.activeShipments)).toBe(true);

    const mRes = await api.get('/masters/all');
    expect(mRes.data.success).toBe(true);
    masters = mRes.data.data;

    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    expect(tree.toJSON()).toBeTruthy();
    await act(async () => {
      tree.unmount();
    });
  });

  test('TC-CUST-01, TC-SUPP-01, TC-TRNP-01: Parties (Customer, Supplier, Transporter) CRUD + RecordActions', async () => {
    setMemoryToken(adminToken);
    const suffix = Date.now().toString().slice(-5);

    const cCreate = await api.post('/parties', {
      name: `E2E Test Buyer ${suffix}`,
      party_type: 'customer',
      is_customer: true,
      country_id: masters.countries?.[0]?.id || 1,
      currency_id: masters.currencies?.[1]?.id || 1,
      city: 'Dubai',
    });
    expect(cCreate.data.success).toBe(true);
    const custId = cCreate.data.data.id;

    const recGet = await api.get(`/records/parties/${custId}`);
    expect(recGet.data.success).toBe(true);
    const recPatch = await api.patch(`/records/parties/${custId}`, {
      name: `E2E Test Buyer Updated ${suffix}`,
    });
    expect(recPatch.data.success).toBe(true);

    const sCreate = await api.post('/parties', {
      name: `E2E Test Mandi ${suffix}`,
      party_type: 'supplier',
      is_supplier: true,
      city: 'Lasalgaon',
    });
    expect(sCreate.data.success).toBe(true);
    const suppId = sCreate.data.data.id;

    const tCreate = await api.post('/parties', {
      name: `E2E Test Logistics ${suffix}`,
      party_type: 'transporter',
      is_transporter: true,
      city: 'Surat',
    });
    expect(tCreate.data.success).toBe(true);
    const transId = tCreate.data.data.id;

    // Clean up created parties
    await api.delete(`/parties/${custId}`);
    await api.delete(`/parties/${suppId}`);
    await api.delete(`/parties/${transId}`);
  });

  test('TC-VEH-01 & TC-CNT-01: Vehicles & Containers CRUD + Container Lifecycle', async () => {
    setMemoryToken(adminToken);
    const suffix = Date.now().toString().slice(-4);

    const vRes = await api.post('/vehicles', {
      vehicle_no: `GJ05E2E${suffix}`,
      type: '12-Wheeler Heavy Truck (25T)',
      fuel_type: 'Diesel',
      capacity_kg: 25000,
      tare_weight_kg: 9000,
      driver_name: 'Ramesh Test',
      driver_mobile: '9825000001',
      status: 'active',
    });
    expect(vRes.data.success).toBe(true);
    const vehId = vRes.data.data.id;

    const vEdit = await api.put(`/vehicles/${vehId}`, {
      vehicle_no: `GJ05E2E${suffix}`,
      type: '40FT Container Trailer',
      capacity_kg: 28000,
      status: 'active',
    });
    expect(vEdit.data.success).toBe(true);
    await api.delete(`/vehicles/${vehId}`);

    const cRes = await api.post('/containers', {
      container_no: `E2EU${suffix}123`,
      size: '40FT',
      type: 'Dry GP',
      owner_shipping_line: 'Maersk',
    });
    expect(cRes.data.success).toBe(true);
    const cntId = cRes.data.data.id;

    const lcRes = await api.post(`/containers/${cntId}/lifecycle`, {
      status: 'Maintenance',
      seal_no: `SL-${suffix}`,
    });
    expect(lcRes.data.success).toBe(true);
    await api.delete(`/containers/${cntId}`);
  });

  test('TC-CHA-01 & TC-CHAP-01: CHAs CRUD, CHA Portal Login & CHA Overview/Expense Flow', async () => {
    setMemoryToken(adminToken);
    const suffix = Date.now().toString().slice(-5);
    const chaEmail = `cha.e2e.${suffix}@test.com`;

    const chaCreate = await api.post('/chas', {
      name: `E2E Customs Agency ${suffix}`,
      license_no: `CBIC-E2E-${suffix}`,
      service_type: 'Both',
      assigned_ports: 'Nhava Sheva (JNPT)',
      contact_person: 'Mahesh CHA',
      mobile: `98251${suffix}`,
      email: chaEmail,
      create_login: true,
      login_email: chaEmail,
      login_mobile: `98251${suffix}`,
      login_password: 'chaPassword123',
    });
    expect(chaCreate.data.success).toBe(true);
    const chaId = chaCreate.data.data.id;

    const chaUsersRes = await api.get(`/chas/${chaId}/users`);
    expect(chaUsersRes.data.success).toBe(true);
    expect(chaUsersRes.data.data.length).toBeGreaterThanOrEqual(1);

    const chaLogin = await axios.post(`${TEST_API_URL}/auth/login`, {
      emailOrMobile: chaEmail,
      password: 'chaPassword123',
    });
    expect(chaLogin.data.success).toBe(true);
    expect(Boolean(chaLogin.data.user.cha_id) || chaLogin.data.user.role === 'cha_user').toBe(true);
    expect(chaLogin.data.user.cha_id).toBe(chaId);

    const chaPortalRes = await axios.get(`${TEST_API_URL}/chas/portal/overview`, {
      headers: { Authorization: `Bearer ${chaLogin.data.token}` },
    });
    expect(chaPortalRes.data.success).toBe(true);
    expect(chaPortalRes.data.data.chaProfile.id).toBe(chaId);

    // Cleanup CHA
    await api.delete(`/chas/${chaId}`);
  });

  test('TC-PRD-01, TC-PO-01, TC-PI-01, TC-INV-01, TC-EXP-01, TC-IMP-01, TC-SHP-01', async () => {
    setMemoryToken(adminToken);

    const [prdRes, poRes, piRes, invRes, expRes, impRes, shpRes, soRes] = await Promise.all([
      api.get('/products'),
      api.get('/purchases'),
      api.get('/sales/proformas'),
      api.get('/sales/invoices'),
      api.get('/exports'),
      api.get('/imports'),
      api.get('/shipments'),
      api.get('/sales/orders'),
    ]);

    expect(prdRes.data.success && prdRes.data.data.length > 0).toBe(true);
    expect(poRes.data.success && poRes.data.data.length > 0).toBe(true);
    expect(piRes.data.success && piRes.data.data.length > 0).toBe(true);
    expect(invRes.data.success).toBe(true);
    expect(expRes.data.success && expRes.data.data.length > 0).toBe(true);
    expect(impRes.data.success && impRes.data.data.length > 0).toBe(true);
    expect(shpRes.data.success && shpRes.data.data.length > 0).toBe(true);
    expect(soRes.data.success).toBe(true);

    // Verify detail endpoints & PDF endpoint status
    const firstPo = poRes.data.data[0];
    const poDetail = await api.get(`/purchases/${firstPo.id}`);
    expect(poDetail.data.success).toBe(true);

    const pdfResp = await axios.get(
      `${TEST_API_URL}/purchases/${firstPo.id}/pdf?token=${encodeURIComponent(adminToken)}`,
      { responseType: 'arraybuffer' },
    );
    expect(pdfResp.status).toBe(200);
    expect(pdfResp.headers['content-type']).toContain('pdf');

    const firstExp = expRes.data.data[0];
    const expDetail = await api.get(`/exports/${firstExp.id}`);
    expect(expDetail.data.success).toBe(true);

    const firstImp = impRes.data.data[0];
    const impDetail = await api.get(`/imports/${firstImp.id}`);
    expect(impDetail.data.success).toBe(true);

    const firstShp = shpRes.data.data[0];
    const shpDetail = await api.get(`/shipments/${firstShp.id}`);
    expect(shpDetail.data.success).toBe(true);
  });

  test('TC-INVT-01, TC-TRIP-01, TC-WB-01, TC-EWB-01, TC-PAY-01, TC-DOC-01, TC-RPT-01, TC-USR-01', async () => {
    setMemoryToken(adminToken);

    const [
      invBal,
      invMov,
      tripsRes,
      wbRes,
      ewbRes,
      gstRes,
      payRes,
      lcRes,
      docFld,
      docRes,
      usrRes,
      mtxRes,
      compPdf,
    ] = await Promise.all([
      api.get('/inventory/balances'),
      api.get('/inventory/movements'),
      api.get('/trips'),
      api.get('/weighbridge'),
      api.get('/eway'),
      api.get('/eway/gst-settings'),
      api.get('/payments'),
      api.get('/payments/lc-tracker'),
      api.get('/documents/folders'),
      api.get('/documents'),
      api.get('/users'),
      api.get('/users/permissions-matrix'),
      api.get('/masters/company?for_pdf=1'),
    ]);

    expect(invBal.data.success).toBe(true);
    expect(invMov.data.success).toBe(true);
    expect(tripsRes.data.success && tripsRes.data.data.length > 0).toBe(true);
    expect(wbRes.data.success).toBe(true);
    expect(ewbRes.data.success).toBe(true);
    expect(gstRes.data.success).toBe(true);
    expect(payRes.data.success).toBe(true);
    expect(lcRes.data.success).toBe(true);
    expect(docFld.data.success).toBe(true);
    expect(docRes.data.success).toBe(true);
    expect(usrRes.data.success && usrRes.data.data.length >= 3).toBe(true);
    expect(mtxRes.data.success).toBe(true);
    expect(compPdf.data.success).toBe(true);

    // All 7 Report Endpoints
    const reportPaths = [
      '/reports/workflow-review',
      '/reports/profit-per-shipment',
      '/reports/cha-logistics-dashboard',
      '/reports/exports-summary',
      '/reports/imports-summary',
      '/reports/driver-transport',
      '/reports/outstanding',
    ];
    const reportResults = await Promise.all(reportPaths.map((p) => api.get(p)));
    reportResults.forEach((r) => expect(r.data.success).toBe(true));
  });

  test('TC-DRV-01: Driver Portal endpoints (/driver/my-trips & /driver/my-payments)', async () => {
    setMemoryToken(driverToken);
    const [myTrips, myPay] = await Promise.all([
      api.get('/driver/my-trips'),
      api.get('/driver/my-payments'),
    ]);
    expect(myTrips.data.success).toBe(true);
    expect(Array.isArray(myTrips.data.data.activeTrips)).toBe(true);
    expect(myPay.data.success).toBe(true);
    expect(myPay.data.data.totals).toBeDefined();
  });
});

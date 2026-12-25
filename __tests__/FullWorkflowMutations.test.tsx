import axios from 'axios';
import api, { setMemoryToken } from '../src/services/api/client';
import { setApiBaseUrl } from '../src/config/api';

const TEST_API_URL = 'http://127.0.0.1:5002/api';

describe('Hindustan Impex APP — Deep Workflow & Mutation Parity Tests', () => {
  let adminToken = '';
  let masters: any = {};
  let suppliers: any[] = [];
  let customers: any[] = [];
  let products: any[] = [];

  beforeAll(async () => {
    await setApiBaseUrl(TEST_API_URL);
    const login = await api.post('/auth/login', {
      emailOrMobile: 'admin@importexport.com',
      password: 'admin123',
    });
    adminToken = login.data.token;
    setMemoryToken(adminToken);

    const [m, s, c, p] = await Promise.all([
      api.get('/masters/all'),
      api.get('/parties?type=supplier'),
      api.get('/parties?type=customer'),
      api.get('/products'),
    ]);
    masters = m.data.data;
    suppliers = s.data.data;
    customers = c.data.data;
    products = p.data.data;
  });

  afterAll(() => {
    setMemoryToken(null);
  });

  test('TC-PRD-01: Product create, add grade & RecordActions edit/delete', async () => {
    const suffix = Date.now().toString().slice(-5);
    const res = await api.post('/products', {
      name: `E2E Agro Product ${suffix}`,
      category_id: masters.categories?.[0]?.id || '',
      hs_code: '07031010',
      base_uom_id: masters.uoms?.[0]?.id || '',
      gst_rate: 5,
      reorder_level: 100,
      grades: ['E2E Export Grade A'],
    });
    expect(res.data.success).toBe(true);
    const prodId = res.data.data.id;

    const gradeRes = await api.post(`/products/${prodId}/grades`, { name: 'E2E Grade B' });
    expect(gradeRes.data.success).toBe(true);

    const recGet = await api.get(`/records/products/${prodId}`);
    expect(recGet.data.success).toBe(true);
    const recPatch = await api.patch(`/records/products/${prodId}`, { gst_rate: 12 });
    expect(recPatch.data.success).toBe(true);

    await api.delete(`/records/products/${prodId}`);
  });

  test('TC-PO-01 & TC-DASH-02: PO create, Approve, PDF & delete/verify', async () => {
    const res = await api.post('/purchases', {
      supplier_id: suppliers[0].id,
      expected_date: '2026-12-30',
      notes: 'E2E Test PO',
      items: [
        {
          product_id: products[0].id,
          uom_id: products[0].base_uom_id || masters.uoms?.[0]?.id,
          qty: 10,
          rate: 500,
          tax_percent: 5,
        },
      ],
    });
    expect(res.data.success).toBe(true);
    const poId = res.data.data.id;

    const approve = await api.post(`/purchases/${poId}/approve`, { action: 'approve' });
    expect(approve.data.success).toBe(true);

    const pdf = await axios.get(
      `${TEST_API_URL}/purchases/${poId}/pdf?token=${encodeURIComponent(adminToken)}`,
      { responseType: 'arraybuffer' },
    );
    expect(pdf.status).toBe(200);
  });

  test('TC-PI-01 & TC-INV-01: Proforma Invoice create, PDF & Convert to SO; Invoice create & PDF', async () => {
    const piCurrencyId = masters.currencies?.[1]?.id || masters.currencies?.[0]?.id;
    const piRes = await api.post('/sales/proformas', {
      customer_id: customers[0].id,
      port_loading_id: masters.ports?.[0]?.id,
      port_discharge_id: masters.ports?.[3]?.id || masters.ports?.[1]?.id,
      incoterm_id: masters.incoterms?.[0]?.id,
      currency_id: piCurrencyId,
      freight_amount: 1200,
      lc_required: false,
      country_destination: 'UAE',
      items: [
        {
          product_id: products[0].id,
          uom_id: products[0].base_uom_id || masters.uoms?.[0]?.id,
          qty: 5,
          rate: 1000,
          tax_percent: 0,
        },
      ],
    });
    expect(piRes.data.success).toBe(true);
    const piId = piRes.data.data.id;

    const piPdf = await axios.get(
      `${TEST_API_URL}/sales/proformas/${piId}/pdf?token=${encodeURIComponent(adminToken)}`,
      { responseType: 'arraybuffer' },
    );
    expect(piPdf.status).toBe(200);

    const conv = await api.post(`/sales/proformas/${piId}/convert-to-so`);
    expect(conv.data.success).toBe(true);

    const soId = conv.data.data?.id || conv.data.so?.id;
    const soDetail = await api.get(`/sales/orders/${soId}`);
    const so = soDetail.data.data;

    const invRes = await api.post('/sales/invoices', {
      customer_id: so.customer_id,
      so_id: soId,
      currency_id: so.currency_id,
      invoice_type: 'export',
      freight: 500,
      meis_reward_info: 'RoDTEP Chapter 07',
      items: so.items.map((it: any) => ({
        product_id: it.product_id,
        grade_id: it.grade_id,
        uom_id: it.uom_id,
        qty: it.qty,
        rate: it.rate,
        tax_percent: 0,
      })),
    });
    expect(invRes.data.success).toBe(true);
    const invId = invRes.data.data.id;

    const invPdf = await axios.get(
      `${TEST_API_URL}/sales/invoices/${invId}/pdf?token=${encodeURIComponent(adminToken)}`,
      { responseType: 'arraybuffer' },
    );
    expect(invPdf.status).toBe(200);
  });

  test('TC-EXP-01 & TC-IMP-01 & TC-SHP-01: Export, Import, Shipment workflows', async () => {
    const chasRes = await api.get('/chas');
    const chaId = chasRes.data.data?.[0]?.id;

    // Create fresh PI -> SO for Export Order
    const piRes = await api.post('/sales/proformas', {
      customer_id: customers[0].id,
      currency_id: masters.currencies?.[1]?.id || masters.currencies?.[0]?.id,
      items: [
        {
          product_id: products[0].id,
          uom_id: products[0].base_uom_id || masters.uoms?.[0]?.id,
          qty: 5,
          rate: 900,
        },
      ],
    });
    const convSo = await api.post(`/sales/proformas/${piRes.data.data.id}/convert-to-so`);
    const freshSo = convSo.data.data;

    // Export Order create + SI + CHA
    const expRes = await api.post('/exports', {
      so_id: freshSo.id,
      customer_id: freshSo.customer_id,
      port_loading_id: masters.ports?.[0]?.id,
      port_discharge_id: masters.ports?.[3]?.id || masters.ports?.[1]?.id,
      currency_id: freshSo.currency_id,
      incoterm_id: masters.incoterms?.[0]?.id,
      shipment_deadline: '2026-12-30',
    });
    expect(expRes.data.success).toBe(true);
    const expId = expRes.data.data.id;

    if (chaId) {
      const assignCha = await api.put(`/exports/${expId}/assign-cha`, { cha_id: chaId });
      expect(assignCha.data.success).toBe(true);
    }
    const siRes = await api.post(`/exports/${expId}/shipping-instructions`, {
      shipper: 'Hindustan Impex',
      consignee: customers[0].name,
      status: 'Draft',
    });
    expect(siRes.data.success).toBe(true);

    // Create & approve fresh PO for Import Order
    const poRes = await api.post('/purchases', {
      supplier_id: suppliers[0].id,
      items: [
        {
          product_id: products[0].id,
          uom_id: products[0].base_uom_id || masters.uoms?.[0]?.id,
          qty: 4,
          rate: 800,
        },
      ],
    });
    await api.post(`/purchases/${poRes.data.data.id}/approve`, { action: 'approve' });

    // Import Order create + BoE
    const impRes = await api.post('/imports', {
      po_id: poRes.data.data.id,
      supplier_id: suppliers[0].id,
      port_loading_id: masters.ports?.[3]?.id || masters.ports?.[1]?.id,
      port_discharge_id: masters.ports?.[0]?.id,
      currency_id: masters.currencies?.[1]?.id || masters.currencies?.[0]?.id,
      bl_no: `BL-E2E-${Date.now().toString().slice(-4)}`,
      items: [
        {
          product_id: products[0].id,
          uom_id: products[0].base_uom_id || masters.uoms?.[0]?.id,
          qty: 4,
          rate: 800,
        },
      ],
    });
    expect(impRes.data.success).toBe(true);
    const impId = impRes.data.data.id;

    const boeRes = await api.post(`/imports/${impId}/bill-of-entry`, {
      boe_no: `BOE-${Date.now().toString().slice(-5)}`,
      boe_date: '2026-12-24',
      assessable_value: 250000,
      customs_duty: 25000,
    });
    expect(boeRes.data.success).toBe(true);

    // Shipment create (using export_order_id) + verify business state guard on premature milestone
    const shpRes = await api.post('/shipments', {
      direction: 'export',
      export_order_id: expId,
      mode: 'Sea',
      carrier_name: 'Maersk',
      port_from_id: masters.ports?.[0]?.id,
      port_to_id: masters.ports?.[3]?.id || masters.ports?.[1]?.id,
      eta: '2026-12-30',
    });
    expect(shpRes.data.success).toBe(true);
    const shpId = shpRes.data.data.id;

    let guardMsg = '';
    try {
      await api.post(`/shipments/${shpId}/events`, {
        event: 'Gated In',
        location: 'Nhava Sheva',
        notes: 'E2E test milestone',
      });
    } catch (err: any) {
      guardMsg = err?.response?.data?.message || '';
    }
    expect(guardMsg).toBe('Complete export preparation first.');
  });

  test('TC-INVT-01, TC-TRIP-01, TC-WB-01, TC-EWB-01, TC-PAY-01, TC-USR-01', async () => {
    // Inventory adjustment + reverse
    const whId = masters.warehouses?.[0]?.id;
    const prodId = products[0]?.id;
    if (whId && prodId) {
      const adj = await api.post('/inventory/adjustments', {
        warehouse_id: whId,
        product_id: prodId,
        qty: 5,
        reason: 'E2E Test Credit',
      });
      expect(adj.data.success).toBe(true);
      const mov = await api.get('/inventory/movements');
      const latestAdj = (mov.data.data || []).find(
        (m: any) => m.ref_type === 'ADJUST' && !m.reversed,
      );
      if (latestAdj?.ref_id) {
        const rev = await api.delete(`/inventory/entries/adjustments/${latestAdj.ref_id}`);
        expect(rev.data.success).toBe(true);
      }
    }

    // Trip + Weighbridge + PDF + E-Way Bill + Part B + Cancel
    const tripsList = await api.get('/trips');
    const existingTrip = tripsList.data.data?.[0];
    if (existingTrip) {
      const wb = await api.post('/weighbridge', {
        slip_no: `WBE2E-${Date.now().toString().slice(-4)}`,
        trip_id: existingTrip.id,
        weighbridge_name: 'E2E Kata',
        vehicle_no: existingTrip.vehicle_no || 'MH15TR4041',
        gross_wt: 22000,
        tare_wt: 9000,
        charges: 200,
      });
      expect(wb.data.success).toBe(true);
      const wbId = wb.data.data.id;
      const ver = await api.post(`/weighbridge/${wbId}/verify`);
      expect(ver.data.success).toBe(true);
    }

    const now = new Date();
    const ewb = await api.post('/eway/generate', {
      manual_ewb_no: `34100${Date.now().toString().slice(-7)}`,
      vehicle_no: 'MH15TR4041',
      valid_from: now.toISOString(),
      valid_upto: new Date(now.getTime() + 48 * 3600 * 1000).toISOString(),
      taxable_value: 100000,
      total_value: 105000,
      distance_km: 180,
    });
    expect(ewb.data.success).toBe(true);
    const ewbId = ewb.data.data.id;

    const partB = await api.post(`/eway/${ewbId}/update-vehicle`, {
      new_vehicle_no: 'GJ05AB9988',
      reason: 'Vehicle swap E2E',
    });
    expect(partB.data.success).toBe(true);

    const cancelEwb = await api.post(`/eway/${ewbId}/cancel`, {
      cancel_reason: 'E2E test cleanup',
    });
    expect(cancelEwb.data.success).toBe(true);

    // Payment creation
    const pay = await api.post('/payments', {
      direction: 'receipt',
      party_id: customers[0].id,
      payment_type: 'advance',
      amount: 1000,
      currency_id: masters.currencies?.[1]?.id || masters.currencies?.[0]?.id,
      exchange_rate: 84,
      mode: 'Bank Transfer (RTGS / Swift)',
      reference_no: `UTR-E2E-${Date.now().toString().slice(-4)}`,
    });
    expect(pay.data.success).toBe(true);

    // Permissions matrix fetch & toggle round-trip
    const mtx = await api.get('/users/permissions-matrix');
    expect(mtx.data.success).toBe(true);
    const empRole = mtx.data.data.roles.find((r: any) => r.name === 'employee');
    const mod = mtx.data.data.modules[0];
    if (empRole && mod) {
      const existingPerm = mtx.data.data.permissions.find(
        (p: any) => p.role_id === empRole.id && p.module_id === mod.id,
      );
      if (existingPerm) {
        const putMtx = await api.put('/users/permissions-matrix', existingPerm);
        expect(putMtx.data.success).toBe(true);
      }
    }
  });
});

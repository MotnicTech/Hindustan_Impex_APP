import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Anchor } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import TradeWorkspace, { FlowStepper, OrderLinks, money, shortDate } from '../../components/common/TradeWorkspace';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import DocumentItems, { LineItem } from '../../components/common/DocumentItems';
import Modal from '../../components/common/Modal';
import { DatePickerField, InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

const IMPORT_STEPS = ['Ordered', 'In Transit', 'At Port', 'BoE Filed', 'Duty paid', 'Out of charge', 'Closed'];
const CUSTOMS_FILTERS = ['Not filed', 'BoE Filed', 'Duty paid', 'Out of charge'];

const createEmptyForm = (): {
  po_id: string;
  supplier_id: string;
  port_loading_id: string;
  port_discharge_id: string;
  currency_id: string;
  incoterm_id: string;
  bl_no: string;
  vessel_name: string;
  container_no: string;
  country_origin: string;
  hs_code: string;
  notes: string;
  items: LineItem[];
} => ({
  po_id: '',
  supplier_id: '',
  port_loading_id: '',
  port_discharge_id: '',
  currency_id: '',
  incoterm_id: '',
  bl_no: '',
  vessel_name: '',
  container_no: '',
  country_origin: '',
  hs_code: '',
  notes: '',
  items: [{}],
});

export const ImportsScreen: React.FC = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [masters, setMasters] = useState<any>({});

  const [selected, setSelected] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(createEmptyForm);

  const [actionModal, setActionModal] = useState<'cha' | 'boe' | 'duty_calc' | 'query' | 'respond' | 'pay' | 'release' | null>(null);
  const [actionData, setActionData] = useState<Record<string, any>>({});

  const fetchRows = useCallback(async () => {
    try {
      setLoading(true);
      const isCustoms = CUSTOMS_FILTERS.includes(statusFilter);
      const params = isCustoms
        ? { search, customs_status: statusFilter }
        : { search, status: statusFilter };
      const res = await api.get('/imports', { params });
      if (res.data?.success) setRows(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load imports');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  useEffect(() => {
    Promise.all([
      api.get('/masters/all'),
      api.get('/parties?type=supplier'),
      api.get('/products'),
      api.get('/chas'),
      api.get('/purchases'),
    ])
      .then(([m, s, pr, cha, po]) => {
        setMasters({
          ...(m.data?.data || {}),
          suppliers: s.data?.data || [],
          products: pr.data?.data || [],
          chas: cha.data?.data || [],
          purchases: po.data?.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const openDetail = async (row: any) => {
    try {
      const res = await api.get(`/imports/${row.id}`);
      if (res.data?.success) {
        setSelected(res.data.data);
        setDetailOpen(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load import details');
    }
  };

  const refreshSelected = async () => {
    await fetchRows();
    if (selected?.id) {
      const res = await api.get(`/imports/${selected.id}`).catch(() => null);
      if (res?.data?.success) setSelected(res.data.data);
    }
  };

  const handleSelectPO = async (poId: string) => {
    setForm((f) => ({ ...f, po_id: poId }));
    if (!poId) return;
    try {
      const res = await api.get(`/purchases/${poId}`);
      if (res.data?.success && res.data.data) {
        const po = res.data.data;
        setForm((f) => ({
          ...f,
          po_id: poId,
          supplier_id: String(po.supplier_id || f.supplier_id),
          currency_id: String(po.currency_id || f.currency_id),
          items:
            (po.items || []).length > 0
              ? po.items.map((it: any) => ({
                  product_id: it.product_id,
                  grade_id: it.grade_id,
                  uom_id: it.uom_id,
                  qty: it.qty,
                  rate: it.rate,
                  tax_percent: it.tax_percent ?? 0,
                }))
              : f.items,
        }));
      }
    } catch {
      // ignore
    }
  };

  const handleCreate = async () => {
    if (!form.supplier_id) {
      notify.error('Supplier is required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/imports', form);
      if (res.data?.success) {
        notify.success(res.data.message || 'Import order created');
        setCreateOpen(false);
        setForm(createEmptyForm());
        fetchRows();
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const submitAction = async () => {
    if (!selected || !actionModal) return;
    try {
      setSaving(true);
      if (actionModal === 'cha') {
        await api.put(`/imports/${selected.id}/assign-cha`, { cha_id: actionData.cha_id });
      } else if (actionModal === 'boe') {
        await api.post(`/imports/${selected.id}/bill-of-entry`, actionData);
      } else if (actionModal === 'duty_calc') {
        await api.post(`/imports/${selected.id}/calculate-duty`, actionData);
      } else if (actionModal === 'query') {
        await api.post(`/imports/${selected.id}/queries`, actionData);
      } else if (actionModal === 'respond') {
        await api.post(`/imports/${selected.id}/respond-query`, {
          query_id: actionData.query_id,
          response_text: actionData.response_text,
        });
      } else if (actionModal === 'pay') {
        await api.post(`/imports/${selected.id}/pay-duty`, actionData);
      } else if (actionModal === 'release') {
        await api.post(`/imports/${selected.id}/update-status`, actionData);
      }
      notify.success('Import clearance updated');
      setActionModal(null);
      refreshSelected();
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  };

  const handleResolveQuery = async (queryId: number) => {
    if (!selected) return;
    try {
      await api.post(`/imports/${selected.id}/resolve-query`, { query_id: queryId });
      notify.success('Customs query resolved');
      refreshSelected();
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed');
    }
  };

  const handleCloseOrder = async () => {
    if (!selected) return;
    try {
      await api.post(`/imports/${selected.id}/close`);
      notify.success('Import order closed');
      refreshSelected();
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Close failed');
    }
  };

  const dutyPending = rows.filter(
    (r) => !r.ooc_date && !['Duty paid', 'Exempt', 'Out of charge'].includes(r.customs_status),
  ).length;
  const oocDone = rows.filter((r) => Boolean(r.ooc_date)).length;

  return (
    <>
      <TradeWorkspace
        title="Imports & Bill of Entry"
        subtitle="Import orders, CHA filing, duty challan, customs queries & OOC release"
        icon={<Anchor size={18} color={COLORS.brand600} />}
        rows={rows}
        loading={loading}
        stats={[
          { label: 'Total Imports', value: rows.length },
          { label: 'Duty Pending', value: dutyPending, color: COLORS.amber600 },
          { label: 'OOC Cleared', value: oocDone, color: COLORS.emerald700 },
        ]}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search import no, supplier, BoE no..."
        statusFilter={statusFilter}
        statusOptions={IMPORT_STEPS}
        onStatusFilterChange={setStatusFilter}
        onCreateOpen={() => setCreateOpen(true)}
        createLabel="New Import"
        onRefresh={fetchRows}
        renderCard={(r) => (
          <TouchableOpacity onPress={() => openDetail(r)} style={styles.card} activeOpacity={0.8}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderNo}>{r.import_no}</Text>
                <Text style={styles.partyName} numberOfLines={1}>
                  {r.supplier_name || 'Supplier'}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {r.port_loading_name || 'POL'} → {r.port_discharge_name || 'POD'}
                </Text>
              </View>
              <StatusBadge status={r.customs_status || r.status} />
            </View>

            <View style={styles.dataGrid2x2}>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>Bill of Entry</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.boe_no || 'Not Filed'}
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>Assigned CHA</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.cha_name || 'Unassigned'}
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>B/L & Container</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.bl_no || 'No BL'} · {r.container_no || 'No Cntr'}
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>ETA / Queries</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {shortDate(r.eta)} · {Number(r.pending_queries || 0)} open
                </Text>
              </View>
            </View>

            <OrderLinks row={r} />
            <View style={styles.cardFooter}>
              <RecordActions
                resource="imports"
                id={r.id}
                name={r.import_no}
                module="imports"
                disableEdit={!['Ordered', 'In Transit', 'At Port', 'Cleared'].includes(r.status) || Boolean(r.closed_at)}
                disableDelete={r.status !== 'Ordered' || Boolean(r.closed_at)}
                onChanged={fetchRows}
              />
            </View>
          </TouchableOpacity>
        )}
        detailOpen={detailOpen && Boolean(selected)}
        onDetailClose={() => setDetailOpen(false)}
        detailTitle={`Import · ${selected?.import_no || ''}`}
        renderDetail={() =>
          selected ? (
            <View style={{ gap: 12 }}>
              <FlowStepper
                steps={IMPORT_STEPS}
                currentStatus={selected.customs_status || selected.status}
              />

              <View style={styles.detailCard}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Supplier / PO</Text>
                  <Text style={styles.detailVal}>
                    {selected.supplier_name || '—'} · {selected.po_no || '—'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Port Route</Text>
                  <Text style={styles.detailVal}>
                    {selected.port_loading_name || 'POL'} → {selected.port_discharge_name || 'POD'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>CHA Broker</Text>
                  <Text style={styles.detailVal}>
                    {selected.cha_name || 'Unassigned'}
                    {selected.cha_license_no ? ` (${selected.cha_license_no})` : ''}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Bill of Entry</Text>
                  <Text style={styles.detailVal}>
                    {selected.billOfEntry?.boe_no || 'Not Filed'}
                    {selected.billOfEntry?.boe_date ? ` · ${shortDate(selected.billOfEntry.boe_date)}` : ''}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Assessable Value</Text>
                  <Text style={styles.detailVal}>
                    {selected.billOfEntry?.assessable_value
                      ? money(selected.billOfEntry.assessable_value, '₹')
                      : '—'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Total Duty / Status</Text>
                  <Text style={styles.detailVal}>
                    {selected.billOfEntry?.total_duty
                      ? money(selected.billOfEntry.total_duty, '₹')
                      : '—'}{' '}
                    ({selected.billOfEntry?.duty_status || 'Unassessed'})
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Challan / OOC</Text>
                  <Text style={styles.detailVal}>
                    {selected.billOfEntry?.challan_no || '—'} ·{' '}
                    {selected.ooc_date ? shortDate(selected.ooc_date) : 'OOC Pending'}
                  </Text>
                </View>
              </View>

              <OrderLinks row={selected} />

              <View style={styles.actionGrid}>
                <PrimaryButton
                  title="Assign CHA"
                  onPress={() => {
                    setActionData({ cha_id: selected.cha_id ? String(selected.cha_id) : '' });
                    setActionModal('cha');
                  }}
                />
                <PrimaryButton
                  title="File BoE"
                  onPress={() => {
                    const b = selected.billOfEntry || {};
                    setActionData({
                      boe_no: b.boe_no || '',
                      boe_date: b.boe_date ? String(b.boe_date).slice(0, 10) : '',
                    });
                    setActionModal('boe');
                  }}
                />
                <PrimaryButton
                  title="Assess Duty"
                  variant="outline"
                  onPress={() => {
                    const b = selected.billOfEntry || {};
                    setActionData({
                      boe_no: b.boe_no || '',
                      boe_date: b.boe_date ? String(b.boe_date).slice(0, 10) : '',
                      assessable_value: b.assessable_value ?? '',
                      bcd_percent: b.bcd_percent ?? '10',
                      igst_percent: b.igst_percent ?? '18',
                      hasFiledBoe: Boolean(b.boe_no),
                    });
                    setActionModal('duty_calc');
                  }}
                />
                <PrimaryButton
                  title="Raise Query"
                  variant="outline"
                  onPress={() => {
                    setActionData({ query_text: '', respond_by: '' });
                    setActionModal('query');
                  }}
                />
                <PrimaryButton
                  title="Pay Duty"
                  variant="emerald"
                  onPress={() => {
                    setActionData({
                      challan_no: '',
                      paid_on: new Date().toISOString().slice(0, 10),
                      exemption_reference: '',
                    });
                    setActionModal('pay');
                  }}
                />
                <PrimaryButton
                  title="OOC / Release"
                  onPress={() => {
                    setActionData({
                      customs_status: 'Out of charge',
                      ooc_reference: '',
                      ooc_date: new Date().toISOString().slice(0, 10),
                    });
                    setActionModal('release');
                  }}
                />
                {selected.status !== 'Closed' ? (
                  <PrimaryButton title="Close Order" variant="slate" onPress={handleCloseOrder} />
                ) : null}
              </View>

              {(selected.items || []).length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.secHeading}>Order Items ({selected.items.length})</Text>
                  {selected.items.map((it: any, idx: number) => (
                    <View key={idx} style={styles.lineBox}>
                      <Text style={styles.lineTitle}>{it.product_name}</Text>
                      <Text style={styles.meta}>
                        Qty: {parseFloat(it.qty || 0)} {it.uom_code || ''} · Value: {money(it.value, selected.currency_code || '₹')}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {(selected.customsQueries || []).length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.secHeading}>Customs Queries ({selected.customsQueries.length})</Text>
                  {selected.customsQueries.map((q: any) => (
                    <View key={q.id} style={styles.lineBox}>
                      <View style={styles.cardTop}>
                        <Text style={styles.lineTitle}>{q.query_text}</Text>
                        <StatusBadge status={q.status} />
                      </View>
                      {q.response_text ? <Text style={styles.meta}>Reply: {q.response_text}</Text> : null}
                      {q.status === 'Pending' ? (
                        <PrimaryButton
                          title="Respond Query"
                          variant="outline"
                          onPress={() => {
                            setActionData({ query_id: q.id, query_text: q.query_text, response_text: '' });
                            setActionModal('respond');
                          }}
                        />
                      ) : q.status === 'Responded' ? (
                        <PrimaryButton
                          title="Resolve Query"
                          variant="emerald"
                          onPress={() => handleResolveQuery(q.id)}
                        />
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null
        }
      />

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Import Order">
        <SelectField
          label="Approved Purchase Order"
          value={form.po_id}
          options={(masters.purchases || []).map((p: any) => ({
            label: `${p.po_no} · ${p.supplier_name || ''} (${p.status})`,
            value: String(p.id),
          }))}
          onChange={handleSelectPO}
        />
        <SelectField
          label="Overseas Supplier"
          required
          value={form.supplier_id}
          options={(masters.suppliers || []).map((s: any) => ({ label: s.name, value: String(s.id) }))}
          onChange={(v) => setForm({ ...form, supplier_id: v })}
        />
        <SelectField
          label="Port of Loading"
          value={form.port_loading_id}
          options={(masters.ports || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, port_loading_id: v })}
        />
        <SelectField
          label="Port of Discharge"
          value={form.port_discharge_id}
          options={(masters.ports || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, port_discharge_id: v })}
        />
        <SelectField
          label="Currency"
          value={form.currency_id}
          options={(masters.currencies || []).map((c: any) => ({
            label: `${c.code} - ${c.name}`,
            value: String(c.id),
          }))}
          onChange={(v) => setForm({ ...form, currency_id: v })}
        />
        <InputField
          label="B/L Number"
          value={form.bl_no}
          onChangeText={(v) => setForm({ ...form, bl_no: v })}
        />
        <InputField
          label="Vessel Name"
          value={form.vessel_name}
          onChangeText={(v) => setForm({ ...form, vessel_name: v })}
        />
        <InputField
          label="Container No"
          value={form.container_no}
          onChangeText={(v) => setForm({ ...form, container_no: v })}
        />
        <DocumentItems
          items={form.items}
          onChange={(items) => setForm({ ...form, items })}
          products={masters.products || []}
          uoms={masters.uoms || []}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Create Import Order" loading={saving} onPress={handleCreate} />
        </View>
      </Modal>

      <Modal
        isOpen={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={`Import Action · ${actionModal || ''}`}
      >
        {actionModal === 'cha' ? (
          <SelectField
            label="Customs Broker (CHA)"
            required
            value={actionData.cha_id}
            options={(masters.chas || []).map((c: any) => ({
              label: `${c.name} (${c.license_no})`,
              value: String(c.id),
            }))}
            onChange={(v) => setActionData({ ...actionData, cha_id: v })}
          />
        ) : actionModal === 'boe' ? (
          <>
            <InputField
              label="BoE Number"
              required
              editable={!actionData.hasFiledBoe}
              value={actionData.boe_no}
              onChangeText={(v) => setActionData({ ...actionData, boe_no: v })}
            />
            <DatePickerField
              label="BoE Date"
              required
              disabled={actionData.hasFiledBoe}
              value={actionData.boe_date}
              onChange={(v) => setActionData({ ...actionData, boe_date: v })}
              placeholder="Select BoE filing date"
            />
          </>
        ) : actionModal === 'duty_calc' ? (
          <>
            <InputField
              label="BoE Number"
              required
              editable={!actionData.hasFiledBoe}
              value={actionData.boe_no}
              onChangeText={(v) => setActionData({ ...actionData, boe_no: v })}
            />
            <DatePickerField
              label="BoE Date"
              required
              disabled={actionData.hasFiledBoe}
              value={actionData.boe_date}
              onChange={(v) => setActionData({ ...actionData, boe_date: v })}
              placeholder="Select BoE filing date"
            />
            <InputField
              label="Assessable Value (₹)"
              required
              keyboardType="decimal-pad"
              value={actionData.assessable_value}
              onChangeText={(v) => setActionData({ ...actionData, assessable_value: v })}
            />
            <InputField
              label="BCD Rate %"
              keyboardType="decimal-pad"
              value={actionData.bcd_percent}
              onChangeText={(v) => setActionData({ ...actionData, bcd_percent: v })}
            />
            <InputField
              label="IGST Rate %"
              keyboardType="decimal-pad"
              value={actionData.igst_percent}
              onChangeText={(v) => setActionData({ ...actionData, igst_percent: v })}
            />
          </>
        ) : actionModal === 'query' ? (
          <>
            <InputField
              label="Customs Query"
              required
              multiline
              value={actionData.query_text}
              onChangeText={(v) => setActionData({ ...actionData, query_text: v })}
            />
            <DatePickerField
              label="Respond By"
              value={actionData.respond_by}
              onChange={(v) => setActionData({ ...actionData, respond_by: v })}
              placeholder="Select due date"
            />
          </>
        ) : actionModal === 'respond' ? (
          <>
            <Text style={styles.meta}>{actionData.query_text}</Text>
            <InputField
              label="Customs Reply / Response"
              required
              multiline
              value={actionData.response_text}
              onChangeText={(v) => setActionData({ ...actionData, response_text: v })}
            />
          </>
        ) : actionModal === 'pay' ? (
          <>
            <InputField
              label="ICEGATE Challan No"
              value={actionData.challan_no}
              onChangeText={(v) => setActionData({ ...actionData, challan_no: v })}
            />
            <DatePickerField
              label="Paid On"
              value={actionData.paid_on}
              onChange={(v) => setActionData({ ...actionData, paid_on: v })}
              placeholder="Select payment date"
            />
            <InputField
              label="Exemption Reference (if 0 duty)"
              value={actionData.exemption_reference}
              onChangeText={(v) => setActionData({ ...actionData, exemption_reference: v })}
            />
          </>
        ) : actionModal === 'release' ? (
          <>
            <InputField
              label="Out of Charge Reference"
              required
              value={actionData.ooc_reference}
              onChangeText={(v) => setActionData({ ...actionData, ooc_reference: v })}
              placeholder="e.g. OOC-INMUN-4412"
            />
            <DatePickerField
              label="OOC Date"
              required
              value={actionData.ooc_date}
              onChange={(v) => setActionData({ ...actionData, ooc_date: v })}
              placeholder="Select OOC release date"
            />
          </>
        ) : null}

        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setActionModal(null)} />
          <PrimaryButton title="Save" loading={saving} onPress={submitAction} />
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  orderNo: { fontSize: 16, fontWeight: '900', color: COLORS.brand700 },
  partyName: { fontSize: 14, fontWeight: '800', color: COLORS.slate900, marginTop: 2 },
  meta: { fontSize: 12.5, color: COLORS.slate500, marginTop: 2 },
  dataGrid2x2: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  dataCell: {
    width: '48.8%',
    backgroundColor: COLORS.slate50,
    borderRadius: 9,
    padding: 9,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 2,
  },
  dataCellLabel: { fontSize: 11, fontWeight: '800', color: COLORS.slate500, textTransform: 'uppercase' },
  dataCellVal: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  detailCard: {
    backgroundColor: COLORS.slate50,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 7,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
  },
  detailKey: { fontSize: 12.5, fontWeight: '700', color: COLORS.slate500 },
  detailVal: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900, flex: 1, textAlign: 'right' },
  cardFooter: { paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.slate100, alignItems: 'flex-end' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  secHeading: { fontSize: 12, fontWeight: '800', color: COLORS.slate800, marginTop: 6 },
  lineBox: { backgroundColor: COLORS.slate50, padding: 9, borderRadius: 9, borderWidth: 1, borderColor: COLORS.slate200, gap: 6 },
  lineTitle: { fontSize: 12, fontWeight: '800', color: COLORS.slate900, flex: 1 },
  modalBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
  },
});

export default ImportsScreen;

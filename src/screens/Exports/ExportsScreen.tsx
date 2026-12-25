import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Globe } from 'lucide-react-native';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import TradeWorkspace, { FlowStepper, OrderLinks, shortDate } from '../../components/common/TradeWorkspace';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import DocumentItems, { LineItem } from '../../components/common/DocumentItems';
import Modal from '../../components/common/Modal';
import { DatePickerField, InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

const EXPORT_STEPS = [
  'Order Confirmed',
  'Packing',
  'Docs Pending',
  'Ready',
  'Dispatched',
  'Part Dispatched',
  'In Transit',
  'Part Delivered',
  'Delivered',
  'Closed',
];
const EXPORT_PREP_STEPS: Record<string, string[]> = {
  'Order Confirmed': ['Packing', 'Docs Pending', 'Ready'],
  Packing: ['Docs Pending', 'Ready'],
  'Docs Pending': ['Ready'],
};

export const ExportsScreen: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [masters, setMasters] = useState<any>({});

  const [selected, setSelected] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<{
    customer_id: string;
    so_id: string;
    port_loading_id: string;
    port_discharge_id: string;
    final_destination: string;
    dispatch_date: string;
    cha_id: string;
    currency_id: string;
    incoterm_id: string;
    notes: string;
    items: LineItem[];
  }>({
    customer_id: '',
    so_id: '',
    port_loading_id: '',
    port_discharge_id: '',
    final_destination: '',
    dispatch_date: '',
    cha_id: '',
    currency_id: '',
    incoterm_id: '',
    notes: '',
    items: [{}],
  });

  const [actionModal, setActionModal] = useState<'cha' | 'si' | 'sb' | 'source' | 'status' | null>(null);
  const [actionData, setActionData] = useState<Record<string, any>>({});

  const fetchRows = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/exports', { params: { search, status: statusFilter } });
      if (res.data?.success) setRows(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load exports');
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
      api.get('/parties?type=customer'),
      api.get('/products'),
      api.get('/sales/orders'),
      api.get('/chas'),
      api.get('/purchases'),
    ])
      .then(([m, c, pr, so, cha, po]) => {
        setMasters({
          ...(m.data?.data || {}),
          customers: c.data?.data || [],
          products: pr.data?.data || [],
          orders: so.data?.data || [],
          chas: cha.data?.data || [],
          purchases: po.data?.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const openDetail = async (row: any) => {
    try {
      const res = await api.get(`/exports/${row.id}`);
      if (res.data?.success) {
        setSelected(res.data.data);
        setDetailOpen(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load export detail');
    }
  };

  const refreshSelected = async () => {
    await fetchRows();
    if (selected?.id) {
      const res = await api.get(`/exports/${selected.id}`).catch(() => null);
      if (res?.data?.success) setSelected(res.data.data);
    }
  };

  const handleSelectSO = async (soId: string) => {
    setForm((f) => ({ ...f, so_id: soId }));
    if (!soId) return;
    try {
      const res = await api.get(`/sales/orders/${soId}`);
      if (res.data?.success && res.data.data) {
        const so = res.data.data;
        setForm((f) => ({
          ...f,
          so_id: soId,
          customer_id: String(so.customer_id || f.customer_id),
          currency_id: String(so.currency_id || f.currency_id),
          items:
            (so.items || []).length > 0
              ? so.items.map((it: any) => ({
                  product_id: it.product_id,
                  grade_id: it.grade_id,
                  uom_id: it.uom_id,
                  qty: it.remaining_qty ?? it.qty,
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
    if (!form.so_id) {
      notify.error('Please select a confirmed Sales Order');
      return;
    }
    if (!form.port_loading_id || !form.port_discharge_id || !form.final_destination.trim()) {
      notify.error('Port of Loading, Port of Discharge and Final Destination are required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/exports', {
        so_id: Number(form.so_id),
        customer_id: form.customer_id ? Number(form.customer_id) : undefined,
        port_loading_id: Number(form.port_loading_id),
        port_discharge_id: Number(form.port_discharge_id),
        final_destination: form.final_destination.trim(),
        dispatch_date: form.dispatch_date.trim() || undefined,
        cha_id: form.cha_id ? Number(form.cha_id) : undefined,
        notes: form.notes.trim() || undefined,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Export order created');
        setCreateOpen(false);
        fetchRows();
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Failed to create export order');
    } finally {
      setSaving(false);
    }
  };

  const submitAction = async () => {
    if (!selected || !actionModal) return;
    try {
      setSaving(true);
      if (actionModal === 'cha') {
        await api.put(`/exports/${selected.id}/assign-cha`, { cha_id: actionData.cha_id });
      } else if (actionModal === 'si') {
        await api.post(`/exports/${selected.id}/shipping-instructions`, actionData);
      } else if (actionModal === 'sb') {
        await api.post(`/exports/${selected.id}/shipping-bill`, actionData);
      } else if (actionModal === 'source') {
        await api.post(`/exports/${selected.id}/source`, actionData);
      } else if (actionModal === 'status') {
        await api.post(`/exports/${selected.id}/status`, actionData);
      }
      notify.success('Export order updated');
      setActionModal(null);
      refreshSelected();
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseOrder = async () => {
    if (!selected) return;
    try {
      const res = await api.post(`/exports/${selected.id}/close`);
      notify.success(res.data?.message || 'Export order closed');
      refreshSelected();
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Close failed');
    }
  };

  const openOrders = rows.filter((r) => r.status !== 'Closed').length;
  const leoDone = rows.filter((r) => Boolean(r.leo_date)).length;

  return (
    <>
      <TradeWorkspace
        title="Exports & Customs"
        subtitle="Export orders, Shipping Instructions, SB / LEO clearance & closure"
        icon={<Globe size={18} color={COLORS.brand600} />}
        rows={rows}
        loading={loading}
        stats={[
          { label: 'Total Exports', value: rows.length },
          { label: 'Active Orders', value: openOrders, color: COLORS.brand700 },
          { label: 'LEO Granted', value: leoDone, color: COLORS.emerald700 },
        ]}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search export no, SO no, buyer..."
        statusFilter={statusFilter}
        statusOptions={EXPORT_STEPS}
        onStatusFilterChange={setStatusFilter}
        onCreateOpen={() => setCreateOpen(true)}
        createLabel="New Export"
        onRefresh={fetchRows}
        renderCard={(r) => (
          <TouchableOpacity onPress={() => openDetail(r)} style={styles.card} activeOpacity={0.8}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderNo}>{r.export_no}</Text>
                <Text style={styles.partyName} numberOfLines={1}>
                  {r.customer_name || 'Buyer'}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {r.port_loading_name || 'POL'} → {r.port_discharge_name || r.final_destination || 'POD'}
                </Text>
              </View>
              <StatusBadge status={r.status} />
            </View>

            <View style={styles.dataGrid2x2}>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>Sales Order / Value</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.so_no || '—'} · {Number(r.order_total || 0).toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>Shipping Bill</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.sb_no || 'Not Filed'}
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>LEO Clearance</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.leo_date ? shortDate(r.leo_date) : 'Pending'}
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>CHA / Dispatch</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.cha_name || 'Unassigned'} · {shortDate(r.dispatch_date)}
                </Text>
              </View>
            </View>

            <OrderLinks row={r} />
            <View style={styles.cardFooter}>
              <RecordActions
                resource="exports"
                id={r.id}
                name={r.export_no}
                module="exports"
                disableEdit={!['Order Confirmed', 'Packing', 'Docs Pending', 'Ready'].includes(r.status) || Boolean(r.closed_at)}
                disableDelete={!['Order Confirmed', 'Packing'].includes(r.status) || Boolean(r.closed_at)}
                onChanged={fetchRows}
              />
            </View>
          </TouchableOpacity>
        )}
        detailOpen={detailOpen && Boolean(selected)}
        onDetailClose={() => setDetailOpen(false)}
        detailTitle={`Export · ${selected?.export_no || ''}`}
        renderDetail={() =>
          selected ? (
            <View style={{ gap: 12 }}>
              <FlowStepper steps={EXPORT_STEPS} currentStatus={selected.status} />

              <View style={styles.detailCard}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Buyer</Text>
                  <Text style={styles.detailVal}>{selected.customer_name || '—'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Sales Order</Text>
                  <Text style={styles.detailVal}>
                    {selected.so_no || '—'} ({Number(selected.order_total || 0).toLocaleString('en-IN')})
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Port Route</Text>
                  <Text style={styles.detailVal}>
                    {selected.port_loading_name || 'POL'} → {selected.port_discharge_name || selected.final_destination || 'POD'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>CHA Broker</Text>
                  <Text style={styles.detailVal}>
                    {selected.cha_name || 'Not Assigned'}
                    {selected.cha_license_no ? ` (${selected.cha_license_no})` : ''}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Shipping Bill</Text>
                  <Text style={styles.detailVal}>
                    {selected.shippingBill?.sb_no || 'Not Filed'}
                    {selected.shippingBill?.sb_date ? ` · ${shortDate(selected.shippingBill.sb_date)}` : ''}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>FOB / LEO Date</Text>
                  <Text style={styles.detailVal}>
                    {selected.shippingBill?.fob_value
                      ? Number(selected.shippingBill.fob_value).toLocaleString('en-IN')
                      : '—'}{' '}
                    · {selected.shippingBill?.leo_date ? shortDate(selected.shippingBill.leo_date) : 'Pending'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Instructions</Text>
                  <Text style={styles.detailVal}>
                    {selected.shippingInstruction?.status || 'Not Created'}
                    {selected.shippingInstruction?.hs_code ? ` · HS ${selected.shippingInstruction.hs_code}` : ''}
                  </Text>
                </View>
              </View>

              <OrderLinks row={selected} />

              <View style={styles.actionGrid}>
                {!selected.leo_date && !selected.shippingBill?.leo_date ? (
                  <>
                    <PrimaryButton
                      title="Assign CHA"
                      onPress={() => {
                        setActionData({ cha_id: selected.cha_id ? String(selected.cha_id) : '' });
                        setActionModal('cha');
                      }}
                    />
                    <PrimaryButton
                      title="Shipping Instructions"
                      variant="outline"
                      onPress={() => {
                        const si = selected.shippingInstruction || {};
                        setActionData({
                          shipper: si.shipper || 'Hindustan Impex',
                          consignee_id: si.consignee_id ? String(si.consignee_id) : String(selected.customer_id || ''),
                          notify_party: si.notify_party || '',
                          cargo_description: si.cargo_description || '',
                          container_summary: si.container_summary || '',
                          hs_code: si.hs_code || '',
                          incoterm_id: si.incoterm_id ? String(si.incoterm_id) : '',
                          freight_terms: si.freight_terms || 'Prepaid',
                          sent_reference: si.sent_reference || '',
                          sent_on: si.sent_on ? String(si.sent_on).slice(0, 10) : '',
                          status: si.status || 'Draft',
                          lockedSent: si.status === 'Sent',
                        });
                        setActionModal('si');
                      }}
                    />
                    <PrimaryButton
                      title="Shipping Bill / LEO"
                      onPress={() => {
                        const sb = selected.shippingBill || {};
                        setActionData({
                          sb_no: sb.sb_no || '',
                          sb_date: sb.sb_date ? String(sb.sb_date).slice(0, 10) : '',
                          fob_value: sb.fob_value ?? selected.order_total ?? '',
                          leo_date: sb.leo_date ? String(sb.leo_date).slice(0, 10) : '',
                          hasFiledSb: Boolean(sb.sb_no),
                        });
                        setActionModal('sb');
                      }}
                    />
                  </>
                ) : null}
                {isSuperAdmin && (selected.buyer_mismatch || Number(selected.order_total) <= 0) ? (
                  <PrimaryButton
                    title="Reconcile SO"
                    variant="outline"
                    onPress={() => {
                      setActionData({ so_id: '', reason: '' });
                      setActionModal('source');
                    }}
                  />
                ) : null}
                {EXPORT_PREP_STEPS[selected.status] ? (
                  <PrimaryButton
                    title="Update Status"
                    onPress={() => {
                      setActionData({ status: EXPORT_PREP_STEPS[selected.status][0] });
                      setActionModal('status');
                    }}
                  />
                ) : null}
                {selected.status === 'Delivered' ? (
                  <PrimaryButton title="Close Order" variant="emerald" onPress={handleCloseOrder} />
                ) : null}
              </View>

              {(selected.documents || []).length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.secHeading}>Order Documents ({selected.documents.length})</Text>
                  {selected.documents.map((d: any) => (
                    <View key={d.id} style={styles.lineBox}>
                      <Text style={styles.lineTitle}>{d.title}</Text>
                      <Text style={styles.meta}>{d.document_type || 'Document'}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {(selected.shipments || []).length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.secHeading}>Linked Shipments ({selected.shipments.length})</Text>
                  {selected.shipments.map((sh: any) => (
                    <View key={sh.id} style={styles.lineBox}>
                      <Text style={styles.lineTitle}>{sh.shipment_no}</Text>
                      <Text style={styles.meta}>
                        Status: {sh.status} · Carrier: {sh.carrier || '—'}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null
        }
      />

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Export Order">
        <SelectField
          label="Confirmed Sales Order"
          required
          value={form.so_id}
          options={(masters.orders || [])
            .filter(
              (o: any) =>
                String(o.order_type || '').toLowerCase() === 'export' &&
                Number(o.total) > 0 &&
                ['Confirmed', 'In Procurement', 'In Production/Packing', 'Ready'].includes(o.status) &&
                !rows.some((r) => Number(r.so_id) === Number(o.id) && r.status !== 'Cancelled'),
            )
            .map((o: any) => ({
              label: `${o.so_no} · ${o.customer_name || ''} · ${o.currency_code || ''} ${o.total}`,
              value: String(o.id),
            }))}
          onChange={handleSelectSO}
        />
        <SelectField
          label="Port of Loading"
          required
          value={form.port_loading_id}
          options={(masters.ports || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, port_loading_id: v })}
        />
        <SelectField
          label="Port of Discharge"
          required
          value={form.port_discharge_id}
          options={(masters.ports || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, port_discharge_id: v })}
        />
        <InputField
          label="Final Destination"
          required
          value={form.final_destination}
          onChangeText={(v) => setForm({ ...form, final_destination: v })}
          placeholder="e.g. Jebel Ali / Benapole"
        />
        <DatePickerField
          label="Planned Dispatch"
          value={form.dispatch_date}
          onChange={(v) => setForm({ ...form, dispatch_date: v })}
          placeholder="Select dispatch date"
        />
        <SelectField
          label="Broker (CHA)"
          value={form.cha_id}
          options={(masters.chas || [])
            .filter((c: any) => c.service_type !== 'Import')
            .map((c: any) => ({ label: c.name, value: String(c.id) }))}
          onChange={(v) => setForm({ ...form, cha_id: v })}
        />
        <DocumentItems
          items={form.items}
          lockedOrder
          onChange={(items) => setForm({ ...form, items })}
          products={masters.products || []}
          uoms={masters.uoms || []}
        />
        <InputField
          label="Notes"
          multiline
          value={form.notes}
          onChangeText={(v) => setForm({ ...form, notes: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Create Export Order" loading={saving} onPress={handleCreate} />
        </View>
      </Modal>

      <Modal
        isOpen={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={`Export Action · ${actionModal || ''}`}
      >
        {actionModal === 'cha' ? (
          <SelectField
            label="Select Customs Agent (CHA)"
            required
            value={actionData.cha_id}
            options={(masters.chas || []).map((c: any) => ({
              label: `${c.name} (${c.license_no})`,
              value: String(c.id),
            }))}
            onChange={(v) => setActionData({ ...actionData, cha_id: v })}
          />
        ) : actionModal === 'si' ? (
          <>
            <InputField
              label="Shipper"
              required
              value={actionData.shipper}
              onChangeText={(v) => setActionData({ ...actionData, shipper: v })}
            />
            <SelectField
              label="Consignee"
              value={actionData.consignee_id}
              options={(masters.customers || []).map((c: any) => ({
                label: c.name,
                value: String(c.id),
              }))}
              onChange={(v) => setActionData({ ...actionData, consignee_id: v })}
            />
            <InputField
              label="Notify Party"
              value={actionData.notify_party}
              onChangeText={(v) => setActionData({ ...actionData, notify_party: v })}
            />
            <InputField
              label="Cargo Description"
              multiline
              value={actionData.cargo_description}
              onChangeText={(v) => setActionData({ ...actionData, cargo_description: v })}
            />
            <InputField
              label="Container Summary"
              value={actionData.container_summary}
              onChangeText={(v) => setActionData({ ...actionData, container_summary: v })}
            />
            <InputField
              label="HS Code"
              value={actionData.hs_code}
              onChangeText={(v) => setActionData({ ...actionData, hs_code: v })}
            />
            <SelectField
              label="Incoterm"
              value={actionData.incoterm_id}
              options={(masters.incoterms || []).map((i: any) => ({
                label: i.code,
                value: String(i.id),
              }))}
              onChange={(v) => setActionData({ ...actionData, incoterm_id: v })}
            />
            <SelectField
              label="Freight Terms"
              value={actionData.freight_terms}
              options={['Prepaid', 'Collect'].map((s) => ({ label: s, value: s }))}
              onChange={(v) => setActionData({ ...actionData, freight_terms: v })}
            />
            <SelectField
              label="Instruction Status"
              value={actionData.status}
              options={(actionData.lockedSent ? ['Sent'] : ['Draft', 'Sent']).map((s) => ({
                label: s,
                value: s,
              }))}
              onChange={(v) => setActionData({ ...actionData, status: v })}
            />
            {actionData.status === 'Sent' ? (
              <>
                <InputField
                  label="Forwarder Reference"
                  required
                  value={actionData.sent_reference}
                  onChangeText={(v) => setActionData({ ...actionData, sent_reference: v })}
                />
                <DatePickerField
                  label="Sent On"
                  required
                  value={actionData.sent_on}
                  onChange={(v) => setActionData({ ...actionData, sent_on: v })}
                  placeholder="Select sent date"
                />
              </>
            ) : null}
          </>
        ) : actionModal === 'sb' ? (
          <>
            <InputField
              label="Shipping Bill No"
              required
              editable={!actionData.hasFiledSb}
              value={actionData.sb_no}
              onChangeText={(v) => setActionData({ ...actionData, sb_no: v })}
            />
            <DatePickerField
              label="Shipping Bill Date"
              required
              disabled={actionData.hasFiledSb}
              value={actionData.sb_date}
              onChange={(v) => setActionData({ ...actionData, sb_date: v })}
              placeholder="Select SB filing date"
            />
            <InputField
              label="FOB Value"
              required
              keyboardType="decimal-pad"
              value={actionData.fob_value}
              onChangeText={(v) => setActionData({ ...actionData, fob_value: v })}
            />
            <DatePickerField
              label="LEO Date"
              value={actionData.leo_date}
              onChange={(v) => setActionData({ ...actionData, leo_date: v })}
              placeholder="Select when LEO is granted"
            />
          </>
        ) : actionModal === 'source' ? (
          <>
            <SelectField
              label="Verified Sales Order"
              required
              value={actionData.so_id}
              options={(masters.orders || [])
                .filter(
                  (o: any) =>
                    Number(o.customer_id) === Number(selected?.customer_id) &&
                    Number(o.total) > 0,
                )
                .map((o: any) => ({
                  label: `${o.so_no} · ${o.currency_code || ''} ${o.total}`,
                  value: String(o.id),
                }))}
              onChange={(v) => setActionData({ ...actionData, so_id: v })}
            />
            <InputField
              label="Evidence / Reason"
              required
              multiline
              value={actionData.reason}
              onChangeText={(v) => setActionData({ ...actionData, reason: v })}
            />
          </>
        ) : actionModal === 'status' ? (
          <SelectField
            label="Order Status"
            value={actionData.status}
            options={(EXPORT_PREP_STEPS[selected?.status] || ['Packing', 'Docs Pending', 'Ready']).map((s) => ({
              label: s,
              value: s,
            }))}
            onChange={(v) => setActionData({ ...actionData, status: v })}
          />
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
  secHeading: { fontSize: 12, fontWeight: '800', color: COLORS.slate800, marginTop: 4 },
  cardFooter: { paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.slate100, alignItems: 'flex-end' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  lineBox: { backgroundColor: COLORS.slate50, padding: 9, borderRadius: 9, borderWidth: 1, borderColor: COLORS.slate200 },
  lineTitle: { fontSize: 12, fontWeight: '800', color: COLORS.slate900 },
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

export default ExportsScreen;

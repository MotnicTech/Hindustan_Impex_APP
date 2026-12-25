import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ship } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import TradeWorkspace, { FlowStepper, OrderLinks, shortDate } from '../../components/common/TradeWorkspace';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import { FileUploadWebModal } from '../../components/common/DocumentViewerModal';
import Modal from '../../components/common/Modal';
import { DatePickerField, InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

const SHIPMENT_STEPS = ['Booked', 'Gated In', 'Sailed', 'In Transit', 'Arrived', 'Out for Delivery', 'Delivered'];
const NEXT_SHIPMENT_STEPS: Record<string, string[]> = {
  Booked: ['Gated In'],
  'Gated In': ['Sailed'],
  Sailed: ['In Transit', 'Arrived'],
  'In Transit': ['Arrived'],
  Transhipment: ['In Transit', 'Arrived'],
  Arrived: ['Out for Delivery'],
  'At Port': ['Out for Delivery'],
  'Out for Delivery': ['Delivered'],
};

export const ShipmentsScreen: React.FC<{ initialId?: string | number }> = ({ initialId }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [masters, setMasters] = useState<any>({});

  const [selected, setSelected] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({
    direction: 'export',
    export_order_id: '',
    import_order_id: '',
    allocation_percent: '100',
    carrier: '',
    vessel_name: '',
    voyage_no: '',
    bl_no: '',
    bl_date: '',
    port_from: '',
    port_to: '',
    etd: '',
    eta: '',
    incoterm_id: '',
    notes: '',
  });

  const [actionModal, setActionModal] = useState<'container' | 'event' | 'status' | null>(null);
  const [podUploadOpen, setPodUploadOpen] = useState(false);
  const [actionData, setActionData] = useState<Record<string, any>>({});

  const fetchRows = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/shipments', { params: { search, status: statusFilter } });
      if (res.data?.success) setRows(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load shipments');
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
      api.get('/exports'),
      api.get('/imports'),
      api.get('/containers?available_only=true'),
    ])
      .then(([m, ex, im, c]) => {
        setMasters({
          ...(m.data?.data || {}),
          exports: ex.data?.data || [],
          imports: im.data?.data || [],
          containers: c.data?.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const openDetail = useCallback(async (rowOrId: any) => {
    const id = typeof rowOrId === 'object' ? rowOrId.id : rowOrId;
    try {
      const res = await api.get(`/shipments/${id}`);
      if (res.data?.success) {
        setSelected(res.data.data);
        setDetailOpen(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load shipment details');
    }
  }, []);

  useEffect(() => {
    if (initialId) {
      openDetail(initialId);
    }
  }, [initialId, openDetail]);

  const refreshSelected = async () => {
    await fetchRows();
    if (selected?.id) {
      const res = await api.get(`/shipments/${selected.id}`).catch(() => null);
      if (res?.data?.success) setSelected(res.data.data);
    }
  };

  const handleCreate = async () => {
    if (form.direction === 'export' && !form.export_order_id) {
      notify.error('Please select an Export Order');
      return;
    }
    if (form.direction === 'import' && !form.import_order_id) {
      notify.error('Please select an Import Order');
      return;
    }
    if (!form.port_from || !form.port_to || !String(form.carrier || '').trim()) {
      notify.error('Carrier, Port From and Port To are required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/shipments', {
        ...form,
        allocation_percent: form.allocation_percent ? Number(form.allocation_percent) : 100,
        export_order_id: form.direction === 'export' ? Number(form.export_order_id) : undefined,
        import_order_id: form.direction === 'import' ? Number(form.import_order_id) : undefined,
        etd: form.etd || undefined,
        eta: form.eta || undefined,
        bl_date: form.bl_date || undefined,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Shipment booked');
        setCreateOpen(false);
        fetchRows();
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Booking failed');
    } finally {
      setSaving(false);
    }
  };

  const submitAction = async () => {
    if (!selected || !actionModal) return;
    try {
      setSaving(true);
      if (actionModal === 'container') {
        await api.post(`/shipments/${selected.id}/containers`, {
          container_master_id: actionData.container_master_id || undefined,
          container_no: actionData.container_no || undefined,
          type: actionData.type || undefined,
          seal_no: actionData.seal_no || undefined,
          gross_weight: actionData.gross_weight ? Number(actionData.gross_weight) : undefined,
        });
      } else if (actionModal === 'event') {
        await api.post(`/shipments/${selected.id}/events`, {
          event: actionData.event,
          location: actionData.location || undefined,
          note: actionData.note || undefined,
          note_only: true,
        });
      } else if (actionModal === 'status') {
        await api.post(`/shipments/${selected.id}/status`, {
          status: actionData.status,
          event_date: actionData.event_date || undefined,
          location: actionData.location || undefined,
          note: actionData.note || undefined,
          delivery_reference: actionData.delivery_reference || undefined,
        });
      }
      notify.success('Shipment updated');
      setActionModal(null);
      refreshSelected();
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TradeWorkspace
        title="Global Shipments Tracking"
        subtitle="Vessel booking, containers, seals, milestone events & POD delivery"
        icon={<Ship size={18} color={COLORS.brand600} />}
        rows={rows}
        loading={loading}
        stats={[
          { label: 'Total Shipments', value: rows.length },
          {
            label: 'In Transit',
            value: rows.filter((r) => r.status === 'In Transit').length,
            color: COLORS.brand700,
          },
          {
            label: 'Delivered',
            value: rows.filter((r) => r.status === 'Delivered').length,
            color: COLORS.emerald700,
          },
        ]}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search shipment no, BL no, carrier..."
        statusFilter={statusFilter}
        statusOptions={SHIPMENT_STEPS}
        onStatusFilterChange={setStatusFilter}
        onCreateOpen={() => setCreateOpen(true)}
        createLabel="Book Shipment"
        onRefresh={fetchRows}
        renderCard={(r) => (
          <TouchableOpacity onPress={() => openDetail(r)} style={styles.card} activeOpacity={0.8}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderNo}>{r.shipment_no}</Text>
                <Text style={styles.partyName} numberOfLines={1}>
                  {r.party_name || r.order_no || 'Shipment'}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {r.port_from_name || 'POL'} → {r.port_to_name || 'POD'}
                </Text>
              </View>
              <StatusBadge status={r.status} />
            </View>

            <View style={styles.dataGrid2x2}>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>Order / Mode</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.order_no || '—'} · {(r.direction || 'export').toUpperCase()} ({r.mode || 'Sea'})
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>Carrier / Vessel</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.carrier || '—'}{r.vessel_name ? ` · ${r.vessel_name}` : ''}
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>B/L & Container</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {r.bl_no || '—'} · {r.main_container_no || `${r.container_count || 0} cntr`}
                </Text>
              </View>
              <View style={styles.dataCell}>
                <Text style={styles.dataCellLabel}>ETD / ETA</Text>
                <Text style={styles.dataCellVal} numberOfLines={1}>
                  {shortDate(r.etd)} → {shortDate(r.eta)}
                </Text>
              </View>
            </View>

            <OrderLinks row={r} />
            <View style={styles.cardFooter}>
              <RecordActions
                resource="shipments"
                id={r.id}
                name={r.shipment_no}
                module="shipments"
                disableEdit={['Delivered', 'Cancelled'].includes(r.status)}
                disableDelete={r.status !== 'Booked'}
                onChanged={fetchRows}
              />
            </View>
          </TouchableOpacity>
        )}
        detailOpen={detailOpen && Boolean(selected)}
        onDetailClose={() => setDetailOpen(false)}
        detailTitle={`Shipment · ${selected?.shipment_no || ''}`}
        renderDetail={() =>
          selected ? (
            <View style={{ gap: 12 }}>
              <FlowStepper steps={SHIPMENT_STEPS} currentStatus={selected.status} />

              <View style={styles.detailCard}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Order / Party</Text>
                  <Text style={styles.detailVal}>
                    {selected.order_no || '—'} · {selected.party_name || '—'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Route</Text>
                  <Text style={styles.detailVal}>
                    {selected.port_from_name || 'POL'} → {selected.port_to_name || 'POD'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Carrier & Vessel</Text>
                  <Text style={styles.detailVal}>
                    {selected.carrier || '—'} · {selected.vessel_name || '—'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>B/L No. & ETA</Text>
                  <Text style={styles.detailVal}>
                    {selected.bl_no || '—'} · {shortDate(selected.eta)}
                  </Text>
                </View>
              </View>

              <View style={styles.actionGrid}>
                {selected.status === 'Booked' ? (
                  <PrimaryButton
                    title="Assign Container"
                    onPress={() => {
                      setActionData({
                        container_master_id: '',
                        container_no: '',
                        type: 'Dry',
                        seal_no: '',
                        gross_weight: '',
                      });
                      setActionModal('container');
                    }}
                  />
                ) : null}
                <PrimaryButton
                  title="Add Note"
                  variant="outline"
                  onPress={() => {
                    setActionData({ event: '', location: '', note: '' });
                    setActionModal('event');
                  }}
                />
                {NEXT_SHIPMENT_STEPS[selected.status] || selected.status === 'Delayed' ? (
                  <PrimaryButton
                    title="Update Status"
                    variant="emerald"
                    onPress={() => {
                      const nextOpts =
                        selected.status === 'Delayed'
                          ? ['Resume']
                          : [...(NEXT_SHIPMENT_STEPS[selected.status] || []), 'Delayed'];
                      setActionData({
                        status: nextOpts[0] || '',
                        event_date: new Date().toISOString().slice(0, 10),
                        location: '',
                        note: '',
                        delivery_reference: '',
                      });
                      setActionModal('status');
                    }}
                  />
                ) : null}
                <PrimaryButton
                  title="Upload POD"
                  variant="outline"
                  onPress={() => setPodUploadOpen(true)}
                />
              </View>

              {(selected.trips || []).length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.secHeading}>Linked Transport ({selected.trips.length})</Text>
                  {selected.trips.map((tr: any) => (
                    <View key={tr.id} style={styles.lineBox}>
                      <Text style={styles.lineTitle}>{tr.trip_no}</Text>
                      <Text style={styles.meta}>
                        {tr.from_location} → {tr.to_location} · {tr.status}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {(selected.costs || []).length > 0 || (selected.chaExpenses || []).length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.secHeading}>Freight & Broker Charges</Text>
                  {(selected.costs || []).map((c: any) => (
                    <View key={`c-${c.id}`} style={styles.lineBox}>
                      <Text style={styles.meta}>
                        {c.cost_type} · {c.currency_code || ''} {c.amount} · {c.paid_status}
                      </Text>
                    </View>
                  ))}
                  {(selected.chaExpenses || []).map((c: any) => (
                    <View key={`cha-${c.id}`} style={styles.lineBox}>
                      <Text style={styles.meta}>
                        {c.bill_no} · ₹ {Number(c.amount || 0).toLocaleString('en-IN')} · {c.status}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {(selected.containers || []).length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.secHeading}>Assigned Containers</Text>
                  {selected.containers.map((c: any, i: number) => (
                    <View key={i} style={styles.lineBox}>
                      <Text style={styles.lineTitle}>
                        {c.container_no} ({c.master_size || c.type})
                      </Text>
                      <Text style={styles.meta}>
                        Seal: {c.seal_no || '—'}{c.owner_shipping_line ? ` · ${c.owner_shipping_line}` : ''}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {(selected.events || []).length > 0 ? (
                <View style={{ gap: 6 }}>
                  <Text style={styles.secHeading}>Tracking Milestones</Text>
                  {selected.events.map((ev: any) => (
                    <View key={ev.id} style={styles.lineBox}>
                      <Text style={styles.lineTitle}>
                        {ev.event || ev.event_type || 'Milestone'}
                        {ev.milestone ? ` · ${ev.milestone}` : ''}
                      </Text>
                      <Text style={styles.meta}>
                        {ev.note || ev.notes || ev.location || '—'} · {shortDate(ev.event_time || ev.created_at)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null
        }
      />

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Book Global Shipment">
        <SelectField
          label="Direction"
          value={form.direction}
          options={[
            { label: 'Export Shipment', value: 'export' },
            { label: 'Import Shipment', value: 'import' },
          ]}
          onChange={(v) => setForm({ ...form, direction: v, export_order_id: '', import_order_id: '' })}
        />
        {form.direction === 'export' ? (
          <SelectField
            label="Link Export Order"
            required
            value={form.export_order_id}
            options={(masters.exports || [])
              .filter((o: any) => !['Closed', 'Cancelled'].includes(o.status))
              .map((o: any) => ({
                label: `${o.export_no} · ${o.customer_name || ''}`,
                value: String(o.id),
              }))}
            onChange={(v) => {
              const ex = (masters.exports || []).find((o: any) => String(o.id) === v);
              setForm({
                ...form,
                export_order_id: v,
                port_from: ex?.port_loading_id ? String(ex.port_loading_id) : form.port_from,
                port_to: ex?.port_discharge_id ? String(ex.port_discharge_id) : form.port_to,
              });
            }}
          />
        ) : (
          <SelectField
            label="Link Import Order"
            required
            value={form.import_order_id}
            options={(masters.imports || [])
              .filter((o: any) => !['Closed', 'Cancelled'].includes(o.status))
              .map((o: any) => ({
                label: `${o.import_no} · ${o.supplier_name || ''}`,
                value: String(o.id),
              }))}
            onChange={(v) => {
              const im = (masters.imports || []).find((o: any) => String(o.id) === v);
              setForm({
                ...form,
                import_order_id: v,
                port_from: im?.port_loading_id ? String(im.port_loading_id) : form.port_from,
                port_to: im?.port_discharge_id ? String(im.port_discharge_id) : form.port_to,
                bl_no: im?.bl_no || form.bl_no,
                vessel_name: im?.vessel_name || form.vessel_name,
              });
            }}
          />
        )}
        <InputField
          label="Allocation (%)"
          keyboardType="decimal-pad"
          value={form.allocation_percent}
          onChangeText={(v) => setForm({ ...form, allocation_percent: v })}
        />
        <InputField
          label="Carrier / Shipping Line"
          required
          value={form.carrier}
          onChangeText={(v) => setForm({ ...form, carrier: v })}
          placeholder="Maersk Line"
        />
        <InputField
          label="Vessel / Flight No"
          value={form.vessel_name}
          onChangeText={(v) => setForm({ ...form, vessel_name: v })}
        />
        <InputField
          label="Voyage No"
          value={form.voyage_no}
          onChangeText={(v) => setForm({ ...form, voyage_no: v })}
        />
        <InputField
          label="BL / AWB No"
          value={form.bl_no}
          onChangeText={(v) => setForm({ ...form, bl_no: v })}
        />
        <DatePickerField
          label="BL Date"
          value={form.bl_date}
          onChange={(v) => setForm({ ...form, bl_date: v })}
          placeholder="Select BL date"
        />
        <SelectField
          label="Port From"
          required
          value={form.port_from}
          options={(masters.ports || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, port_from: v })}
        />
        <SelectField
          label="Port To"
          required
          value={form.port_to}
          options={(masters.ports || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, port_to: v })}
        />
        <SelectField
          label="Incoterm"
          value={form.incoterm_id}
          options={(masters.incoterms || []).map((i: any) => ({ label: i.code, value: String(i.id) }))}
          onChange={(v) => setForm({ ...form, incoterm_id: v })}
        />
        <DatePickerField
          label="ETD"
          value={form.etd}
          onChange={(v) => setForm({ ...form, etd: v })}
          placeholder="Select ETD"
        />
        <DatePickerField
          label="ETA"
          value={form.eta}
          onChange={(v) => setForm({ ...form, eta: v })}
          placeholder="Select ETA"
        />
        <InputField
          label="Notes"
          multiline
          value={form.notes}
          onChangeText={(v) => setForm({ ...form, notes: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Book Shipment" loading={saving} onPress={handleCreate} />
        </View>
      </Modal>

      <Modal
        isOpen={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={`Shipment Action · ${actionModal || ''}`}
      >
        {actionModal === 'container' ? (
          <>
            <SelectField
              label="Available Container"
              value={actionData.container_master_id}
              options={(masters.containers || []).map((c: any) => ({
                label: `${c.container_no} (${c.size} · ${c.status})`,
                value: String(c.id),
              }))}
              onChange={(v) => setActionData({ ...actionData, container_master_id: v })}
            />
            {!actionData.container_master_id ? (
              <InputField
                label="Or Manual Container No"
                value={actionData.container_no}
                onChangeText={(v) => setActionData({ ...actionData, container_no: v })}
                placeholder="MSKU1234567"
              />
            ) : null}
            <InputField
              label="Customs / Line Seal No"
              value={actionData.seal_no}
              onChangeText={(v) => setActionData({ ...actionData, seal_no: v })}
            />
            <InputField
              label="Gross Weight (kg)"
              keyboardType="decimal-pad"
              value={actionData.gross_weight}
              onChangeText={(v) => setActionData({ ...actionData, gross_weight: v })}
            />
          </>
        ) : actionModal === 'event' ? (
          <>
            <InputField
              label="Tracking Note Title"
              required
              value={actionData.event}
              onChangeText={(v) => setActionData({ ...actionData, event: v })}
              placeholder="e.g. Vessel berthed / Customs exam"
            />
            <InputField
              label="Location"
              value={actionData.location}
              onChangeText={(v) => setActionData({ ...actionData, location: v })}
            />
            <InputField
              label="Details / Note"
              multiline
              value={actionData.note}
              onChangeText={(v) => setActionData({ ...actionData, note: v })}
            />
          </>
        ) : actionModal === 'status' ? (
          <>
            <SelectField
              label="Next Shipment Milestone"
              required
              value={actionData.status}
              options={(selected?.status === 'Delayed'
                ? ['Resume']
                : [...(NEXT_SHIPMENT_STEPS[selected?.status] || []), 'Delayed']
              ).map((s) => ({ label: s, value: s }))}
              onChange={(v) => setActionData({ ...actionData, status: v })}
            />
            <DatePickerField
              label="Milestone Date"
              value={actionData.event_date}
              onChange={(v) => setActionData({ ...actionData, event_date: v })}
              placeholder="Select milestone date"
            />
            <InputField
              label="Location"
              value={actionData.location}
              onChangeText={(v) => setActionData({ ...actionData, location: v })}
            />
            {actionData.status === 'Delayed' ? (
              <InputField
                label="Delay Reason"
                required
                multiline
                value={actionData.note}
                onChangeText={(v) => setActionData({ ...actionData, note: v })}
              />
            ) : null}
            {actionData.status === 'Delivered' ? (
              <InputField
                label="Proof of Delivery (POD) Reference"
                required
                value={actionData.delivery_reference}
                onChangeText={(v) => setActionData({ ...actionData, delivery_reference: v })}
              />
            ) : null}
          </>
        ) : null}

        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setActionModal(null)} />
          <PrimaryButton title="Save" loading={saving} onPress={submitAction} />
        </View>
      </Modal>

      <FileUploadWebModal
        isOpen={podUploadOpen && Boolean(selected)}
        onClose={() => setPodUploadOpen(false)}
        title={`Upload POD · ${selected?.shipment_no || ''}`}
        uploadPath="/documents/upload"
        extraFields={{
          title: `POD · ${selected?.delivery_reference || selected?.shipment_no || ''}`,
          entity_type: 'shipment',
          entity_id: selected?.id ? String(selected.id) : '',
        }}
        onUploaded={() => {
          notify.success('POD document uploaded to Vault');
          refreshSelected();
        }}
      />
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
  secHeading: { fontSize: 12, fontWeight: '800', color: COLORS.slate800, marginTop: 4 },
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

export default ShipmentsScreen;

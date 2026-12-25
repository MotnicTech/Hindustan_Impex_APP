import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Download, Eye, RefreshCw, Truck } from 'lucide-react-native';
import api, { buildAuthenticatedUrl } from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import DocumentItems, { LineItem } from '../../components/common/DocumentItems';
import { DocumentViewerModal } from '../../components/common/DocumentViewerModal';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

const TRIP_STEPS: Record<string, string[]> = {
  Created: ['Assigned', 'Accepted', 'Cancelled'],
  Assigned: ['Accepted', 'Cancelled'],
  Accepted: ['Loading', 'Loaded', 'Cancelled'],
  Loading: ['Loaded'],
  Loaded: ['In Transit'],
  'In Transit': ['Reached'],
  Reached: ['Unloaded'],
  Unloaded: ['Completed'],
};

export const TripsScreen: React.FC = () => {
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [masters, setMasters] = useState<any>({});

  const [createOpen, setCreateOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<any>(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');

  const [form, setForm] = useState<{
    party_id: string;
    trip_purpose: string;
    from_location: string;
    to_location: string;
    vehicle_id: string;
    driver_id: string;
    transporter_id: string;
    shipment_id: string;
    container_master_id: string;
    marka: string;
    total_bags_boxes: string;
    total_hire: string;
    advance_paid: string;
    to_pay_party: string;
    remarks: string;
    items: LineItem[];
  }>({
    party_id: '',
    trip_purpose: 'Mandi to Cold Storage',
    from_location: '',
    to_location: '',
    vehicle_id: '',
    driver_id: '',
    transporter_id: '',
    shipment_id: '',
    container_master_id: '',
    marka: '',
    total_bags_boxes: '',
    total_hire: '',
    advance_paid: '',
    to_pay_party: '',
    remarks: '',
    items: [],
  });

  const fetchTrips = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/trips', { params: { search, status: statusFilter } });
      if (res.data?.success) setTrips(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load trips');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchTrips();
  }, [fetchTrips]);

  useEffect(() => {
    Promise.all([
      api.get('/masters/all'),
      api.get('/parties'),
      api.get('/shipments'),
      api.get('/products'),
    ])
      .then(([mRes, pRes, sRes, prRes]) => {
        setMasters({
          ...(mRes.data?.data || {}),
          parties: pRes.data?.data || [],
          shipments: sRes.data?.data || [],
          products: prRes.data?.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!form.party_id || !form.vehicle_id || !form.from_location.trim() || !form.to_location.trim()) {
      notify.error('Party, Vehicle, From Location and To Location are required');
      return;
    }
    const cargoCount = form.items.reduce((s, it) => s + (Number(it.bags_boxes) || 0), 0);
    if (form.items.length > 0 && form.total_bags_boxes !== '' && cargoCount !== Number(form.total_bags_boxes)) {
      notify.error('Item package counts must match total bags / boxes');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/trips', {
        ...form,
        container_master_id: form.container_master_id || undefined,
        total_bags_boxes: form.items.length > 0 ? cargoCount : form.total_bags_boxes,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Trip / Loading Slip created');
        setCreateOpen(false);
        fetchTrips(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (trip: any) => {
    try {
      const res = await api.get(`/trips/${trip.id}`);
      if (res.data?.success) {
        setSelectedTrip(res.data.data);
        setDetailOpen(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load trip');
    }
  };

  const handleUpdateStatus = async () => {
    if (!selectedTrip || !newStatus) return;
    try {
      setSaving(true);
      const res = await api.post(`/trips/${selectedTrip.id}/status`, {
        status: newStatus,
        note: statusNote,
      });
      notify.success(res.data?.message || 'Trip status updated');
      setStatusOpen(false);
      fetchTrips(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Status update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchTrips(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Trips & Loading Slips"
          subtitle="Domestic road dispatch, driver allocation, freight & loading slips"
          icon={<Truck size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search trip no, vehicle no, driver or party..."
          primaryActionLabel="New Slip"
          onPrimaryAction={() => setCreateOpen(true)}
          onRefresh={() => fetchTrips()}
          filters={[
            {
              label: 'Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                'All',
                'Created',
                'Assigned',
                'Accepted',
                'Loaded',
                'In Transit',
                'Reached',
                'Completed',
              ].map((x) => ({ label: x, value: x === 'All' ? '' : x })),
            },
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : trips.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No trips recorded.</Text>
          </View>
        ) : (
          trips.map((t) => {
            const nextList = TRIP_STEPS[t.status];
            return (
              <View key={t.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tripNo}>{t.trip_no}</Text>
                    <Text style={styles.meta}>
                      {t.vehicle_no || 'Vehicle'} · {t.driver_name || 'Driver'}
                      {t.party_name ? ` · ${t.party_name}` : ''}
                    </Text>
                    <Text style={styles.meta}>
                      {t.from_location} → {t.to_location}
                      {t.marka ? ` · Marka: ${t.marka}` : ''}
                      {t.date ? ` · ${String(t.date).slice(0, 10)}` : ''}
                    </Text>
                  </View>
                  <StatusBadge status={t.status} />
                </View>

                <Text style={styles.hireText}>
                  Hire: ₹{parseFloat(t.total_hire || 0).toLocaleString()} · Adv: ₹
                  {parseFloat(t.advance_paid || 0).toLocaleString()} · Bal: ₹
                  {parseFloat(t.balance ?? Math.max(0, (parseFloat(t.total_hire) || 0) - (parseFloat(t.advance_paid) || 0))).toLocaleString()}{' '}
                  · Bags: {t.total_bags_boxes || 0}
                </Text>

                <View style={styles.actionBar}>
                  <TouchableOpacity onPress={() => openDetail(t)} style={styles.pillBtn}>
                    <Eye size={13} color={COLORS.brand700} />
                    <Text style={styles.pillText}>Detail</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setPdfTitle(`Loading Slip ${t.trip_no}`);
                      setPdfUrl(buildAuthenticatedUrl(`/trips/${t.id}/loading-slip`));
                    }}
                    style={styles.pillBtn}
                  >
                    <Download size={13} color={COLORS.slate700} />
                    <Text style={styles.pillTextDark}>Slip PDF</Text>
                  </TouchableOpacity>
                  {nextList && nextList.length > 0 ? (
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedTrip(t);
                        setNewStatus(nextList[0]);
                        setStatusNote('');
                        setStatusOpen(true);
                      }}
                      style={styles.pillBtn}
                    >
                      <RefreshCw size={13} color={COLORS.indigo700} />
                      <Text style={[styles.pillText, { color: COLORS.indigo700 }]}>Status</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                <View style={styles.cardFooter}>
                  <RecordActions
                    resource="trips"
                    id={t.id}
                    name={t.trip_no}
                    module="trips"
                    disableEdit={!['Created', 'Assigned', 'Accepted', 'Loading'].includes(t.status)}
                    disableDelete={!['Created', 'Assigned', 'Cancelled'].includes(t.status)}
                    onChanged={() => fetchTrips(true)}
                  />
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="New Loading Slip / Trip">
        <SelectField
          label="Party / Consignor"
          required
          value={form.party_id}
          options={(masters.parties || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, party_id: v })}
        />
        <SelectField
          label="Trip Purpose"
          value={form.trip_purpose}
          options={[
            'Mandi to Cold Storage',
            'Cold Storage to Port (Export)',
            'Port to Warehouse (Import)',
            'Local Delivery',
          ].map((p) => ({ label: p, value: p }))}
          onChange={(v) => setForm({ ...form, trip_purpose: v })}
        />
        <InputField
          label="From Location"
          required
          value={form.from_location}
          onChangeText={(v) => setForm({ ...form, from_location: v })}
          placeholder="Nashik / Lasalgaon Mandi"
        />
        <InputField
          label="To Location"
          required
          value={form.to_location}
          onChangeText={(v) => setForm({ ...form, to_location: v })}
          placeholder="Nhava Sheva JNPT"
        />
        <SelectField
          label="Vehicle"
          required
          value={form.vehicle_id}
          options={(masters.vehicles || []).map((v: any) => ({
            label: `${v.vehicle_no} (${v.type || 'Truck'})`,
            value: String(v.id),
          }))}
          onChange={(v) => setForm({ ...form, vehicle_id: v })}
        />
        <SelectField
          label="Driver"
          value={form.driver_id}
          options={(masters.drivers || []).map((d: any) => ({
            label: `${d.name} (${d.mobile || ''})`,
            value: String(d.id),
          }))}
          onChange={(v) => setForm({ ...form, driver_id: v })}
        />
        <SelectField
          label="Transporter"
          value={form.transporter_id}
          options={(masters.parties || [])
            .filter((p: any) => p.party_type === 'transporter' || p.is_transporter)
            .map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, transporter_id: v })}
        />
        <SelectField
          label="Link Shipment (Optional)"
          value={form.shipment_id}
          options={(masters.shipments || []).map((s: any) => ({
            label: s.shipment_no,
            value: String(s.id),
          }))}
          onChange={(v) => setForm({ ...form, shipment_id: v, container_master_id: '' })}
        />
        <SelectField
          label="Container (Optional)"
          value={form.container_master_id}
          options={(masters.containers || [])
            .filter((c: any) => !form.shipment_id || String(c.current_shipment_id || '') === String(form.shipment_id))
            .map((c: any) => ({ label: `${c.container_no} (${c.size})`, value: String(c.id) }))}
          onChange={(v) => setForm({ ...form, container_master_id: v })}
        />
        <InputField
          label="Marka / Brand"
          value={form.marka}
          onChangeText={(v) => setForm({ ...form, marka: v })}
        />
        <InputField
          label="Total Bags / Boxes"
          keyboardType="numeric"
          value={form.total_bags_boxes}
          onChangeText={(v) => setForm({ ...form, total_bags_boxes: v })}
        />
        <InputField
          label="Total Freight Hire (₹)"
          keyboardType="decimal-pad"
          value={form.total_hire}
          onChangeText={(v) => setForm({ ...form, total_hire: v })}
        />
        <InputField
          label="Advance Paid (₹)"
          keyboardType="decimal-pad"
          value={form.advance_paid}
          onChangeText={(v) => setForm({ ...form, advance_paid: v })}
        />
        <Text style={styles.hireText}>
          Balance / Baaki: ₹
          {Math.max(0, (parseFloat(form.total_hire) || 0) - (parseFloat(form.advance_paid) || 0)).toLocaleString()}
        </Text>
        <InputField
          label="To-Pay Party"
          value={form.to_pay_party}
          onChangeText={(v) => setForm({ ...form, to_pay_party: v })}
        />
        <DocumentItems
          items={form.items}
          onChange={(items) => setForm({ ...form, items })}
          products={masters.products || []}
          uoms={masters.uoms || []}
          mode="cargo"
          showTax={false}
        />
        <InputField
          label="Remarks"
          multiline
          value={form.remarks}
          onChangeText={(v) => setForm({ ...form, remarks: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Create Loading Slip" loading={saving} onPress={handleCreate} />
        </View>
      </Modal>

      <Modal
        isOpen={detailOpen && Boolean(selectedTrip)}
        onClose={() => setDetailOpen(false)}
        title={`Trip Details · ${selectedTrip?.trip_no || ''}`}
      >
        {selectedTrip ? (
          <View style={{ gap: 8 }}>
            <StatusBadge status={selectedTrip.status} />
            <Text style={styles.meta}>
              Route: {selectedTrip.from_location} → {selectedTrip.to_location}
            </Text>
            <Text style={styles.meta}>
              Vehicle: {selectedTrip.vehicle_no || '—'} · Driver: {selectedTrip.driver_name || '—'}
              {selectedTrip.driver_mobile ? ` (${selectedTrip.driver_mobile})` : ''}
            </Text>
            <Text style={styles.meta}>
              Freight: ₹{Number(selectedTrip.total_hire || 0).toLocaleString()} · Adv: ₹
              {Number(selectedTrip.advance_paid || 0).toLocaleString()} · Bal: ₹
              {Number(selectedTrip.balance ?? Math.max(0, (Number(selectedTrip.total_hire) || 0) - (Number(selectedTrip.advance_paid) || 0))).toLocaleString()}
            </Text>
            {selectedTrip.weighbridge ? (
              <Text style={styles.meta}>
                Weighbridge: {selectedTrip.weighbridge.slip_no} · Net {selectedTrip.weighbridge.net_wt} kg ({selectedTrip.weighbridge.status})
              </Text>
            ) : null}
            <PrimaryButton
              title="View Loading Slip PDF"
              onPress={() => {
                setPdfTitle(`Loading Slip ${selectedTrip.trip_no}`);
                setPdfUrl(buildAuthenticatedUrl(`/trips/${selectedTrip.id}/loading-slip`));
              }}
            />
          </View>
        ) : null}
      </Modal>

      <Modal
        isOpen={statusOpen && Boolean(selectedTrip)}
        onClose={() => setStatusOpen(false)}
        title={`Update Status · ${selectedTrip?.trip_no || ''}`}
      >
        <SelectField
          label="Next Status"
          value={newStatus}
          options={(TRIP_STEPS[selectedTrip?.status] || []).map(
            (s) => ({ label: s, value: s }),
          )}
          onChange={setNewStatus}
        />
        <InputField
          label="Status Note"
          value={statusNote}
          onChangeText={setStatusNote}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setStatusOpen(false)} />
          <PrimaryButton title="Update Status" loading={saving} onPress={handleUpdateStatus} />
        </View>
      </Modal>

      <DocumentViewerModal
        isOpen={Boolean(pdfUrl)}
        onClose={() => setPdfUrl(null)}
        title={pdfTitle}
        url={pdfUrl}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slate50 },
  content: { padding: 12, paddingBottom: 28, gap: 10 },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  emptyText: { fontSize: 12, color: COLORS.slate400 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  tripNo: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  hireText: { fontSize: 12, fontWeight: '800', color: COLORS.brand700 },
  actionBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.brand50,
    borderWidth: 1,
    borderColor: COLORS.brand200,
  },
  pillText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },
  pillTextDark: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
  cardFooter: { paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.slate100, alignItems: 'flex-end' },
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

export default TripsScreen;

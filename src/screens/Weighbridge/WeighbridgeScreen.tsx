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
import { CheckCircle, Download, Scale } from 'lucide-react-native';
import api, { buildAuthenticatedUrl } from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import { DocumentViewerModal } from '../../components/common/DocumentViewerModal';
import Modal from '../../components/common/Modal';
import { DatePickerField, InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const WeighbridgeScreen: React.FC = () => {
  const [slips, setSlips] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');

  const [form, setForm] = useState({
    slip_no: '',
    trip_id: '',
    weighbridge_name: '',
    vehicle_no: '',
    material: '',
    date_in: '',
    time_in: '',
    gross_wt: '',
    date_out: '',
    time_out: '',
    tare_wt: '',
    charges: '',
  });

  const fetchSlips = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/weighbridge', {
        params: { vehicle_no: search, status: statusFilter },
      });
      if (res.data?.success) setSlips(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load weighbridge slips');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchSlips();
  }, [fetchSlips]);

  useEffect(() => {
    api.get('/trips').then((res) => {
      if (res.data?.success) setTrips(res.data.data || []);
    }).catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!form.vehicle_no.trim() || !form.gross_wt || !form.tare_wt) {
      notify.error('Vehicle No, Gross Weight and Tare Weight are required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/weighbridge', {
        ...form,
        date_in: form.date_in.trim() || undefined,
        time_in: form.time_in.trim() || undefined,
        date_out: form.date_out.trim() || undefined,
        time_out: form.time_out.trim() || undefined,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Weighbridge slip saved');
        setCreateOpen(false);
        setForm({
          slip_no: '',
          trip_id: '',
          weighbridge_name: '',
          vehicle_no: '',
          material: '',
          date_in: '',
          time_in: '',
          gross_wt: '',
          date_out: '',
          time_out: '',
          tare_wt: '',
          charges: '',
        });
        fetchSlips(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (id: number) => {
    try {
      const res = await api.post(`/weighbridge/${id}/verify`);
      notify.success(res.data?.message || 'Slip verified');
      fetchSlips(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Verification failed');
    }
  };

  const netCalc = (parseFloat(form.gross_wt) || 0) - (parseFloat(form.tare_wt) || 0);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchSlips(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Weighbridge Records & Slips"
          subtitle="Gross/tare kata slips, net weight tolerance & verification"
          icon={<Scale size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search vehicle number..."
          primaryActionLabel="New Slip"
          onPrimaryAction={() => setCreateOpen(true)}
          onRefresh={() => fetchSlips()}
          filters={[
            {
              label: 'Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: ['All', 'Pending', 'Photo Uploaded', 'Verified', 'Mismatch'].map((x) => ({
                label: x,
                value: x === 'All' ? '' : x,
              })),
            },
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : slips.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No weighbridge slips found.</Text>
          </View>
        ) : (
          slips.map((s) => (
            <View key={s.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.slipNo}>{s.slip_no}</Text>
                  <Text style={styles.meta}>
                    {s.vehicle_no} · {s.weighbridge_name || 'Kata Scale'}
                    {s.trip_no ? ` · Trip ${s.trip_no}` : ''}
                  </Text>
                  <Text style={styles.meta}>
                    {s.material || 'Commodity'} ·{' '}
                    {s.date_in ? String(s.date_in).slice(0, 10) : '—'}
                  </Text>
                </View>
                <StatusBadge status={s.mismatch_flag ? 'Mismatch' : s.status} />
              </View>

              {s.mismatch_flag && s.mismatch_notes ? (
                <Text style={[styles.meta, { color: COLORS.rose600, fontWeight: '700' }]}>
                  Mismatch: {s.mismatch_notes}
                </Text>
              ) : null}

              <Text style={styles.wtText}>
                Gross: {parseFloat(s.gross_wt || 0).toLocaleString()} kg · Tare:{' '}
                {parseFloat(s.tare_wt || 0).toLocaleString()} kg · Net:{' '}
                {parseFloat(s.net_wt || 0).toLocaleString()} kg
              </Text>

              <View style={styles.actionBar}>
                <TouchableOpacity
                  onPress={() => {
                    setPdfTitle(`Weighbridge Slip ${s.slip_no}`);
                    setPdfUrl(buildAuthenticatedUrl(`/weighbridge/${s.id}/pdf`));
                  }}
                  style={styles.pillBtn}
                >
                  <Download size={13} color={COLORS.brand700} />
                  <Text style={styles.pillText}>PDF</Text>
                </TouchableOpacity>
                {s.status !== 'Verified' ? (
                  <TouchableOpacity
                    onPress={() => handleVerify(s.id)}
                    style={[styles.pillBtn, styles.pillEmerald]}
                  >
                    <CheckCircle size={13} color={COLORS.emerald700} />
                    <Text style={[styles.pillText, { color: COLORS.emerald700 }]}>Verify</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={styles.cardFooter}>
                <RecordActions
                  resource="weighbridge"
                  id={s.id}
                  name={s.slip_no}
                  module="weighbridge"
                  disableDelete={s.status === 'Verified'}
                  onChanged={() => fetchSlips(true)}
                />
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Record Weighbridge Slip">
        <InputField
          label="Slip Number"
          value={form.slip_no}
          onChangeText={(v) => setForm({ ...form, slip_no: v })}
          placeholder="WB-2026-101"
        />
        <SelectField
          label="Linked Trip (Optional)"
          value={form.trip_id}
          options={trips.map((t) => ({
            label: `${t.trip_no} · ${t.vehicle_no}`,
            value: String(t.id),
          }))}
          onChange={(v) => {
            const tr = trips.find((t) => String(t.id) === v);
            setForm({
              ...form,
              trip_id: v,
              vehicle_no: tr?.vehicle_no || form.vehicle_no,
            });
          }}
        />
        <InputField
          label="Weighbridge Name"
          value={form.weighbridge_name}
          onChangeText={(v) => setForm({ ...form, weighbridge_name: v })}
          placeholder="Shri Ganesh Kata"
        />
        <InputField
          label="Vehicle Number"
          required
          value={form.vehicle_no}
          onChangeText={(v) => setForm({ ...form, vehicle_no: v })}
        />
        <InputField
          label="Material"
          value={form.material}
          onChangeText={(v) => setForm({ ...form, material: v })}
        />
        <DatePickerField
          label="Date In"
          value={form.date_in}
          onChange={(v) => setForm({ ...form, date_in: v })}
          placeholder="Select date in"
        />
        <InputField
          label="Time In (HH:MM)"
          value={form.time_in}
          onChangeText={(v) => setForm({ ...form, time_in: v })}
          placeholder="10:30"
        />
        <InputField
          label="Gross Weight (kg)"
          required
          keyboardType="decimal-pad"
          value={form.gross_wt}
          onChangeText={(v) => setForm({ ...form, gross_wt: v })}
        />
        <DatePickerField
          label="Date Out"
          value={form.date_out}
          onChange={(v) => setForm({ ...form, date_out: v })}
          placeholder="Select date out"
        />
        <InputField
          label="Time Out (HH:MM)"
          value={form.time_out}
          onChangeText={(v) => setForm({ ...form, time_out: v })}
          placeholder="11:15"
        />
        <InputField
          label="Tare Weight (kg)"
          required
          keyboardType="decimal-pad"
          value={form.tare_wt}
          onChangeText={(v) => setForm({ ...form, tare_wt: v })}
        />
        <Text style={styles.netCalc}>Net Weight: {netCalc.toLocaleString()} kg</Text>
        <InputField
          label="Weighbridge Charges (₹)"
          keyboardType="decimal-pad"
          value={form.charges}
          onChangeText={(v) => setForm({ ...form, charges: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Save Slip" loading={saving} onPress={handleCreate} />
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
  slipNo: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  wtText: { fontSize: 12, fontWeight: '800', color: COLORS.brand700 },
  actionBar: { flexDirection: 'row', gap: 8 },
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
  pillEmerald: { backgroundColor: COLORS.emerald50, borderColor: COLORS.emerald200 },
  pillText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },
  cardFooter: { paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.slate100, alignItems: 'flex-end' },
  netCalc: { fontSize: 13, fontWeight: '900', color: COLORS.emerald700, marginBottom: 10 },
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

export default WeighbridgeScreen;

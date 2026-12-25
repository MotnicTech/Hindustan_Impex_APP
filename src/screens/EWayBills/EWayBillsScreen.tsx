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
import { Download, FileCheck, RefreshCw, Settings, XCircle } from 'lucide-react-native';
import api, { buildAuthenticatedUrl } from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import DocumentItems, { LineItem } from '../../components/common/DocumentItems';
import { DocumentViewerModal } from '../../components/common/DocumentViewerModal';
import Modal from '../../components/common/Modal';
import { DatePickerField, InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const EWayBillsScreen: React.FC = () => {
  const [ewbs, setEwbs] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [masters, setMasters] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gstSettings, setGstSettings] = useState({
    provider: '',
    gstin: '',
    username: '',
    client_id: '',
    secret: '',
  });

  const [generateOpen, setGenerateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [transporters, setTransporters] = useState<any[]>([]);
  const [formData, setFormData] = useState<Record<string, any> & { items: LineItem[] }>({
    supply_type: 'Outward',
    doc_type: 'Tax Invoice',
    items: [],
  });

  const [vehicleOpen, setVehicleOpen] = useState(false);
  const [selectedEwb, setSelectedEwb] = useState<any>(null);
  const [newVehicleNo, setNewVehicleNo] = useState('');
  const [updateReason, setUpdateReason] = useState('');

  const [cancelTarget, setCancelTarget] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');

  const fetchEwbs = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/eway', { params: { search, status: statusFilter } });
      if (res.data?.success) setEwbs(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load E-Way Bills');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchEwbs();
  }, [fetchEwbs]);

  useEffect(() => {
    Promise.all([
      api.get('/masters/all'),
      api.get('/products'),
      api.get('/trips'),
      api.get('/parties?type=transporter'),
      api.get('/eway/gst-settings').catch(() => null),
    ])
      .then(([mRes, pRes, tRes, trRes, gRes]) => {
        setMasters({
          ...(mRes.data?.data || {}),
          products: pRes.data?.data || [],
        });
        if (tRes.data?.success) setTrips(tRes.data.data || []);
        if (trRes.data?.success) setTransporters(trRes.data.data || []);
        if (gRes?.data?.success && gRes.data.data) {
          setGstSettings((prev) => ({ ...prev, ...gRes.data.data }));
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveSettings = async () => {
    try {
      setSaving(true);
      const res = await api.put('/eway/gst-settings', gstSettings);
      if (res.data?.success) {
        notify.success('GST API configuration saved');
        setSettingsOpen(false);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const openGenerate = () => {
    const now = new Date();
    const plus2Days = new Date(now.getTime() + 48 * 3600 * 1000);
    setFormData({
      supply_type: 'Outward',
      doc_type: 'Tax Invoice',
      valid_from: now.toISOString().slice(0, 16),
      valid_upto: plus2Days.toISOString().slice(0, 16),
      items: [],
    });
    setGenerateOpen(true);
  };

  const handleGenerate = async () => {
    const dist = Number(formData.distance_km);
    if (!String(formData.manual_ewb_no || '').trim() || !String(formData.vehicle_no || '').trim()) {
      notify.error('Issued bill number and vehicle number are required');
      return;
    }
    if (!Number.isInteger(dist) || dist <= 0) {
      notify.error('Enter valid distance in km');
      return;
    }
    if (String(formData.taxable_value ?? '').trim() === '' || String(formData.total_value ?? '').trim() === '') {
      notify.error('Taxable Value and Total Value are required');
      return;
    }
    if (!formData.valid_from || !formData.valid_upto || Date.parse(formData.valid_upto) <= Date.parse(formData.valid_from)) {
      notify.error('Enter valid Valid From & Valid Upto dates');
      return;
    }
    const cleanItems = (formData.items || []).filter(
      (it) => it.product_id || it.qty || it.taxable_value,
    );
    if (cleanItems.some((it) => !Number(it.qty) || Number(it.taxable_value ?? -1) < 0 || String(it.taxable_value ?? '').trim() === '')) {
      notify.error('Each added line item must include Quantity and Taxable Value');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        ...formData,
        items: cleanItems,
        valid_from: new Date(formData.valid_from).toISOString(),
        valid_upto: new Date(formData.valid_upto).toISOString(),
      };
      const res = await api.post('/eway/generate', payload);
      if (res.data?.success) {
        notify.success(res.data.message || 'E-Way Bill recorded');
        setGenerateOpen(false);
        setFormData({ supply_type: 'Outward', doc_type: 'Tax Invoice', items: [] });
        fetchEwbs(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Failed to record EWB');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateVehicle = async () => {
    if (!selectedEwb || !newVehicleNo.trim()) return;
    try {
      setSaving(true);
      const res = await api.post(`/eway/${selectedEwb.id}/update-vehicle`, {
        new_vehicle_no: newVehicleNo.trim(),
        reason: updateReason || 'Vehicle breakdown / transshipment',
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Part-B vehicle updated');
        setVehicleOpen(false);
        fetchEwbs(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEwb = async () => {
    if (!cancelTarget || !cancelReason.trim()) {
      notify.error('Cancellation reason is required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post(`/eway/${cancelTarget.id}/cancel`, {
        cancel_reason: cancelReason.trim(),
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'E-Way Bill cancelled');
        setCancelTarget(null);
        setCancelReason('');
        fetchEwbs(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Cancel failed');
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
              fetchEwbs(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="E-Way Bill Records"
          subtitle="GST transit permits, Part-B vehicle updates & PDF reference copies"
          icon={<FileCheck size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search EWB no, vehicle no, trip..."
          primaryActionLabel="Record EWB"
          onPrimaryAction={openGenerate}
          onRefresh={() => fetchEwbs()}
          rightExtra={
            <TouchableOpacity onPress={() => setSettingsOpen(true)} style={styles.cfgBtn}>
              <Settings size={16} color={COLORS.slate700} />
            </TouchableOpacity>
          }
          filters={[
            {
              label: 'Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: ['All', 'Active', 'Expiring', 'Expired', 'Cancelled', 'Closed'].map((x) => ({
                label: x,
                value: x === 'All' ? '' : x,
              })),
            },
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : ewbs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No E-Way Bills found.</Text>
          </View>
        ) : (
          ewbs.map((e) => (
            <View key={e.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ewbNo}>{e.simulated ? 'Simulation' : e.ewb_no}</Text>
                  <Text style={styles.meta}>
                    Vehicle: {e.vehicle_no} · Trip: {e.trip_no || '—'} · {e.distance_km || 0} km
                  </Text>
                  <Text style={styles.meta}>
                    Value: ₹{parseFloat(e.total_value || 0).toLocaleString()} · Valid:{' '}
                    {!e.simulated && e.valid_from
                      ? new Date(e.valid_from).toLocaleDateString()
                      : '—'}{' '}
                    →{' '}
                    {!e.simulated && e.valid_upto
                      ? new Date(e.valid_upto).toLocaleDateString()
                      : '—'}
                    {e.generated_via ? ` · ${e.generated_via}` : ''}
                  </Text>
                </View>
                <StatusBadge status={e.status} />
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={() => {
                    setPdfTitle(`EWB ${e.ewb_no || e.id}`);
                    setPdfUrl(buildAuthenticatedUrl(`/eway/${e.id}/pdf`));
                  }}
                  style={styles.pillBtn}
                >
                  <Download size={13} color={COLORS.emerald700} />
                  <Text style={[styles.pillText, { color: COLORS.emerald700 }]}>PDF</Text>
                </TouchableOpacity>
                {!e.simulated && e.status === 'Active' ? (
                  <>
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedEwb(e);
                        setNewVehicleNo('');
                        setUpdateReason('');
                        setVehicleOpen(true);
                      }}
                      style={styles.pillBtn}
                    >
                      <RefreshCw size={13} color={COLORS.brand700} />
                      <Text style={styles.pillText}>Part-B Vehicle</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setCancelTarget(e);
                        setCancelReason('');
                      }}
                      style={[styles.pillBtn, styles.pillRose]}
                    >
                      <XCircle size={13} color={COLORS.rose600} />
                      <Text style={[styles.pillText, { color: COLORS.rose600 }]}>Cancel</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Record EWB Modal */}
      <Modal
        isOpen={generateOpen}
        onClose={() => setGenerateOpen(false)}
        title="Record Issued E-Way Bill"
      >
        <SelectField
          label="Linked Trip (Auto-fill)"
          value={formData.trip_id}
          options={trips.map((t) => ({
            label: `${t.trip_no} · ${t.vehicle_no}`,
            value: String(t.id),
          }))}
          onChange={(v) => {
            const tr = trips.find((t) => String(t.id) === v);
            setFormData({
              ...formData,
              trip_id: v,
              vehicle_no: tr?.vehicle_no || '',
              transporter_id: tr?.transporter_id ? String(tr.transporter_id) : formData.transporter_id,
              from_address: tr?.from_location || '',
              to_address: tr?.to_location || '',
              from_pincode: tr?.from_pincode || formData.from_pincode || '',
              to_pincode: tr?.to_pincode || formData.to_pincode || '',
            });
          }}
        />
        <InputField
          label="Issued Bill Number"
          required
          value={formData.manual_ewb_no}
          onChangeText={(v) => setFormData({ ...formData, manual_ewb_no: v })}
          placeholder="341009912345"
        />
        <SelectField
          label="Supply Type"
          value={formData.supply_type}
          options={[
            { label: 'Outward', value: 'Outward' },
            { label: 'Inward', value: 'Inward' },
          ]}
          onChange={(v) => setFormData({ ...formData, supply_type: v })}
        />
        <SelectField
          label="Document Type"
          value={formData.doc_type}
          options={[
            { label: 'Tax Invoice', value: 'Tax Invoice' },
            { label: 'Bill of Supply', value: 'Bill of Supply' },
            { label: 'Delivery Challan', value: 'Delivery Challan' },
          ]}
          onChange={(v) => setFormData({ ...formData, doc_type: v })}
        />
        <InputField
          label="Document No"
          value={formData.doc_no}
          onChangeText={(v) => setFormData({ ...formData, doc_no: v })}
          placeholder="INV-2026-001"
        />
        <DatePickerField
          label="Document Date"
          value={formData.doc_date}
          onChange={(v) => setFormData({ ...formData, doc_date: v })}
          placeholder="Select document date"
        />
        <InputField
          label="Vehicle Number"
          required
          value={formData.vehicle_no}
          onChangeText={(v) => setFormData({ ...formData, vehicle_no: v })}
          placeholder="MH15TR4041"
        />
        <SelectField
          label="Transporter"
          value={formData.transporter_id}
          options={transporters.map((tr) => ({ label: tr.name, value: String(tr.id) }))}
          onChange={(v) => setFormData({ ...formData, transporter_id: v })}
        />
        <DatePickerField
          label="Valid From"
          required
          includeTime
          value={formData.valid_from}
          onChange={(v) => setFormData({ ...formData, valid_from: v })}
          placeholder="Select valid from date & time"
        />
        <DatePickerField
          label="Valid Upto"
          required
          includeTime
          value={formData.valid_upto}
          onChange={(v) => setFormData({ ...formData, valid_upto: v })}
          placeholder="Select valid upto date & time"
        />
        <InputField
          label="Taxable Value (₹)"
          required
          keyboardType="decimal-pad"
          value={formData.taxable_value}
          onChangeText={(v) => setFormData({ ...formData, taxable_value: v })}
        />
        <InputField
          label="Total Value (₹)"
          required
          keyboardType="decimal-pad"
          value={formData.total_value}
          onChangeText={(v) => setFormData({ ...formData, total_value: v })}
        />
        <InputField
          label="Distance (km)"
          required
          keyboardType="numeric"
          value={formData.distance_km}
          onChangeText={(v) => setFormData({ ...formData, distance_km: v })}
        />
        <InputField
          label="From GSTIN"
          value={formData.from_gstin}
          onChangeText={(v) => setFormData({ ...formData, from_gstin: v })}
        />
        <InputField
          label="To GSTIN"
          value={formData.to_gstin}
          onChangeText={(v) => setFormData({ ...formData, to_gstin: v })}
        />
        <InputField
          label="From Pincode"
          keyboardType="numeric"
          value={formData.from_pincode}
          onChangeText={(v) => setFormData({ ...formData, from_pincode: v })}
        />
        <InputField
          label="To Pincode"
          keyboardType="numeric"
          value={formData.to_pincode}
          onChangeText={(v) => setFormData({ ...formData, to_pincode: v })}
        />
        <InputField
          label="Dispatch Address"
          value={formData.from_address}
          onChangeText={(v) => setFormData({ ...formData, from_address: v })}
        />
        <InputField
          label="Delivery Address"
          value={formData.to_address}
          onChangeText={(v) => setFormData({ ...formData, to_address: v })}
        />
        <DocumentItems
          mode="eway"
          items={formData.items}
          onChange={(items) => setFormData({ ...formData, items })}
          products={masters.products || []}
          uoms={masters.uoms || []}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setGenerateOpen(false)} />
          <PrimaryButton title="Save Record" loading={saving} onPress={handleGenerate} />
        </View>
      </Modal>

      {/* Part-B Vehicle Update */}
      <Modal
        isOpen={vehicleOpen && Boolean(selectedEwb)}
        onClose={() => setVehicleOpen(false)}
        title={`Part-B Vehicle Update · ${selectedEwb?.ewb_no || ''}`}
      >
        <InputField
          label="New Vehicle Number"
          required
          value={newVehicleNo}
          onChangeText={setNewVehicleNo}
          placeholder="GJ05AB1234"
        />
        <InputField
          label="Reason"
          value={updateReason}
          onChangeText={setUpdateReason}
          placeholder="Breakdown / Transshipment"
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setVehicleOpen(false)} />
          <PrimaryButton title="Update Vehicle" loading={saving} onPress={handleUpdateVehicle} />
        </View>
      </Modal>

      {/* Cancel EWB Modal */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel E-Way Bill · ${cancelTarget?.ewb_no || ''}`}
      >
        <InputField
          label="Cancellation Reason"
          required
          multiline
          value={cancelReason}
          onChangeText={setCancelReason}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Back" variant="outline" onPress={() => setCancelTarget(null)} />
          <PrimaryButton
            title="Confirm Cancel"
            variant="rose"
            loading={saving}
            onPress={handleCancelEwb}
          />
        </View>
      </Modal>

      {/* GST API Settings Modal */}
      <Modal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="GST NIC Portal API Configuration"
      >
        <InputField
          label="API Provider"
          value={gstSettings.provider}
          onChangeText={(v) => setGstSettings({ ...gstSettings, provider: v })}
        />
        <InputField
          label="Company GSTIN"
          value={gstSettings.gstin}
          onChangeText={(v) => setGstSettings({ ...gstSettings, gstin: v })}
        />
        <InputField
          label="NIC Username"
          value={gstSettings.username}
          onChangeText={(v) => setGstSettings({ ...gstSettings, username: v })}
        />
        <InputField
          label="Client ID"
          value={gstSettings.client_id}
          onChangeText={(v) => setGstSettings({ ...gstSettings, client_id: v })}
        />
        <InputField
          label="Client Secret"
          secureTextEntry
          value={gstSettings.secret}
          onChangeText={(v) => setGstSettings({ ...gstSettings, secret: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Close" variant="outline" onPress={() => setSettingsOpen(false)} />
          <PrimaryButton title="Save Config" loading={saving} onPress={handleSaveSettings} />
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
  cfgBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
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
  ewbNo: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  pillRose: { backgroundColor: COLORS.rose50, borderColor: COLORS.rose200 },
  pillText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },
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

export default EWayBillsScreen;

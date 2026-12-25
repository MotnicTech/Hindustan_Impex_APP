import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Car, Edit2, Trash2 } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { DatePickerField, InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

interface VehiclesScreenProps {
  initialTransporterId?: string | number;
}

const VEHICLE_TYPES = [
  '12-Wheeler Heavy Truck (25T)',
  '10-Wheeler Open Truck (16T - 18T)',
  '6-Wheeler Eicher / Container (9T)',
  '40 Ft High Cube Container Trailer',
  '20 Ft Container Trailer',
  'Reefer Van (Cold Chain - 10T)',
  'Pickup / Tempo (3T)',
];

export const VehiclesScreen: React.FC<VehiclesScreenProps> = ({ initialTransporterId }) => {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [transporters, setTransporters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [transporterFilter, setTransporterFilter] = useState(
    initialTransporterId ? String(initialTransporterId) : '',
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({});

  const fetchVehicles = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/vehicles', {
        params: {
          search,
          type: typeFilter,
          status: statusFilter,
          transporter_id: transporterFilter,
        },
      });
      if (res.data?.success) setVehicles(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load vehicles');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, typeFilter, statusFilter, transporterFilter]);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  useEffect(() => {
    api.get('/parties', { params: { type: 'transporter' } }).then((res) => {
      if (res.data?.success) setTransporters(res.data.data || []);
    }).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      vehicle_no: '',
      type: VEHICLE_TYPES[0],
      fuel_type: 'Diesel',
      capacity_kg: '25000',
      tare_weight_kg: '9000',
      transporter_id: transporterFilter || '',
      owner_name: '',
      owner_mobile: '',
      driver_name: '',
      driver_mobile: '',
      driver_license_no: '',
      rc_number: '',
      fitness_expiry: '',
      insurance_policy_no: '',
      insurance_expiry: '',
      permit_expiry: '',
      puc_expiry: '',
      gps_device_id: '',
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (v: any) => {
    setEditing(v);
    setForm({
      vehicle_no: v.vehicle_no || '',
      type: v.type || VEHICLE_TYPES[0],
      fuel_type: v.fuel_type || 'Diesel',
      capacity_kg: v.capacity_kg ?? '',
      tare_weight_kg: v.tare_weight_kg ?? '',
      transporter_id: v.transporter_id ? String(v.transporter_id) : '',
      owner_name: v.owner_name || '',
      owner_mobile: v.owner_mobile || '',
      driver_name: v.driver_name || '',
      driver_mobile: v.driver_mobile || '',
      driver_license_no: v.driver_license_no || '',
      rc_number: v.rc_number || '',
      fitness_expiry: v.fitness_expiry ? String(v.fitness_expiry).slice(0, 10) : '',
      insurance_policy_no: v.insurance_policy_no || '',
      insurance_expiry: v.insurance_expiry ? String(v.insurance_expiry).slice(0, 10) : '',
      permit_expiry: v.permit_expiry ? String(v.permit_expiry).slice(0, 10) : '',
      puc_expiry: v.puc_expiry ? String(v.puc_expiry).slice(0, 10) : '',
      gps_device_id: v.gps_device_id || '',
      status: v.status || 'active',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.vehicle_no?.trim()) {
      notify.error('Vehicle number is required');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        ...form,
        capacity_kg: parseFloat(form.capacity_kg) || 0,
        tare_weight_kg: parseFloat(form.tare_weight_kg) || 0,
        transporter_id: form.transporter_id ? parseInt(form.transporter_id, 10) : null,
        fitness_expiry: form.fitness_expiry ? String(form.fitness_expiry).trim() : null,
        insurance_expiry: form.insurance_expiry ? String(form.insurance_expiry).trim() : null,
        permit_expiry: form.permit_expiry ? String(form.permit_expiry).trim() : null,
        puc_expiry: form.puc_expiry ? String(form.puc_expiry).trim() : null,
      };
      const res = editing
        ? await api.put(`/vehicles/${editing.id}`, payload)
        : await api.post('/vehicles', payload);
      if (res.data?.success) {
        notify.success(res.data.message || 'Vehicle saved');
        setModalOpen(false);
        fetchVehicles(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (v: any) => {
    Alert.alert('Delete Vehicle', `Delete vehicle ${v.vehicle_no}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await api.delete(`/vehicles/${v.id}`);
            notify.success(res.data?.message || 'Vehicle deleted');
            fetchVehicles(true);
          } catch (err: any) {
            notify.error(err?.response?.data?.message || 'Delete failed');
          }
        },
      },
    ]);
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
              fetchVehicles(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Fleet & Vehicles Master"
          subtitle="Trucks, container trailers, compliance & driver assignment"
          icon={<Car size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search vehicle no, driver, RC..."
          primaryActionLabel="New Vehicle"
          onPrimaryAction={openCreate}
          onRefresh={() => fetchVehicles()}
          filters={[
            {
              label: 'Type',
              value: typeFilter,
              onChange: setTypeFilter,
              options: [
                { label: 'All Types', value: '' },
                ...VEHICLE_TYPES.map((t) => ({ label: t, value: t })),
              ],
            },
            {
              label: 'Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: 'All', value: '' },
                { label: 'Active', value: 'active' },
                { label: 'In Transit', value: 'in_transit' },
                { label: 'Maintenance', value: 'maintenance' },
                { label: 'Inactive', value: 'inactive' },
              ],
            },
            ...(transporters.length > 0
              ? [
                  {
                    label: 'Transporter',
                    value: transporterFilter,
                    onChange: setTransporterFilter,
                    options: [
                      { label: 'All', value: '' },
                      ...transporters.map((t) => ({ label: t.name, value: String(t.id) })),
                    ],
                  },
                ]
              : []),
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : vehicles.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No vehicles found.</Text>
          </View>
        ) : (
          vehicles.map((v) => (
            <View key={v.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.vehNo}>{v.vehicle_no}</Text>
                  <Text style={styles.meta}>
                    {v.type} · {v.fuel_type || 'Diesel'} · Net:{' '}
                    {Math.max(0, (parseFloat(v.capacity_kg) || 0) - (parseFloat(v.tare_weight_kg) || 0)).toLocaleString()} kg
                  </Text>
                </View>
                <StatusBadge status={v.status || 'active'} />
              </View>

              <Text style={styles.infoText}>
                Driver: {v.driver_name || '—'} ({v.driver_mobile || '—'})
                {v.owner_name ? ` · Owner: ${v.owner_name}` : ''}
              </Text>
              <Text style={styles.infoText}>
                Transporter: {v.transporter_name || 'Owned Fleet'} · RC: {v.rc_number || '—'}
                {v.gps_device_id ? ` · GPS: ${v.gps_device_id}` : ''}
              </Text>
              {v.insurance_expiry || v.fitness_expiry ? (
                <Text style={styles.expiryText}>
                  Fitness: {v.fitness_expiry ? String(v.fitness_expiry).slice(0, 10) : '—'} · Ins:{' '}
                  {v.insurance_expiry ? String(v.insurance_expiry).slice(0, 10) : '—'}
                </Text>
              ) : null}

              <View style={styles.cardFooter}>
                <TouchableOpacity onPress={() => openEdit(v)} style={styles.editBtn}>
                  <Edit2 size={13} color={COLORS.brand700} />
                  <Text style={styles.editText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(v)} style={styles.delBtn}>
                  <Trash2 size={13} color={COLORS.rose600} />
                  <Text style={styles.delText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Vehicle ${editing.vehicle_no}` : 'Add New Vehicle'}
      >
        <InputField
          label="Vehicle Number"
          required
          value={form.vehicle_no}
          onChangeText={(v) => setForm({ ...form, vehicle_no: v })}
          placeholder="MH-15-TR-4041"
        />
        <SelectField
          label="Vehicle Type"
          value={form.type}
          options={VEHICLE_TYPES.map((t) => ({ label: t, value: t }))}
          onChange={(v) => setForm({ ...form, type: v })}
        />
        <SelectField
          label="Fuel Type"
          value={form.fuel_type}
          options={['Diesel', 'CNG', 'Petrol', 'Electric'].map((f) => ({ label: f, value: f }))}
          onChange={(v) => setForm({ ...form, fuel_type: v })}
        />
        <SelectField
          label="Transporter Agency"
          value={form.transporter_id}
          options={transporters.map((t) => ({ label: t.name, value: String(t.id) }))}
          onChange={(v) => setForm({ ...form, transporter_id: v })}
        />
        <InputField
          label="Capacity (kg)"
          keyboardType="decimal-pad"
          value={form.capacity_kg}
          onChangeText={(v) => setForm({ ...form, capacity_kg: v })}
        />
        <InputField
          label="Tare Weight (kg)"
          keyboardType="decimal-pad"
          value={form.tare_weight_kg}
          onChangeText={(v) => setForm({ ...form, tare_weight_kg: v })}
        />
        <InputField
          label="Owner Name"
          value={form.owner_name}
          onChangeText={(v) => setForm({ ...form, owner_name: v })}
        />
        <InputField
          label="Owner Mobile"
          keyboardType="phone-pad"
          value={form.owner_mobile}
          onChangeText={(v) => setForm({ ...form, owner_mobile: v })}
        />
        <InputField
          label="Driver Name"
          value={form.driver_name}
          onChangeText={(v) => setForm({ ...form, driver_name: v })}
        />
        <InputField
          label="Driver Mobile"
          keyboardType="phone-pad"
          value={form.driver_mobile}
          onChangeText={(v) => setForm({ ...form, driver_mobile: v })}
        />
        <InputField
          label="Driver License No"
          value={form.driver_license_no}
          onChangeText={(v) => setForm({ ...form, driver_license_no: v })}
        />
        <InputField
          label="RC Number"
          value={form.rc_number}
          onChangeText={(v) => setForm({ ...form, rc_number: v })}
        />
        <DatePickerField
          label="Fitness Expiry"
          value={form.fitness_expiry}
          onChange={(v) => setForm({ ...form, fitness_expiry: v })}
          placeholder="Select fitness expiry date"
        />
        <InputField
          label="Insurance Policy No"
          value={form.insurance_policy_no}
          onChangeText={(v) => setForm({ ...form, insurance_policy_no: v })}
        />
        <DatePickerField
          label="Insurance Expiry"
          value={form.insurance_expiry}
          onChange={(v) => setForm({ ...form, insurance_expiry: v })}
          placeholder="Select insurance expiry date"
        />
        <DatePickerField
          label="Permit Expiry"
          value={form.permit_expiry}
          onChange={(v) => setForm({ ...form, permit_expiry: v })}
          placeholder="Select permit expiry date"
        />
        <DatePickerField
          label="PUC Expiry"
          value={form.puc_expiry}
          onChange={(v) => setForm({ ...form, puc_expiry: v })}
          placeholder="Select PUC expiry date"
        />
        <InputField
          label="GPS Device ID"
          value={form.gps_device_id}
          onChangeText={(v) => setForm({ ...form, gps_device_id: v })}
        />
        <SelectField
          label="Status"
          value={form.status}
          options={[
            { label: 'Active', value: 'active' },
            { label: 'In Transit', value: 'in_transit' },
            { label: 'Maintenance', value: 'maintenance' },
            { label: 'Inactive', value: 'inactive' },
          ]}
          onChange={(v) => setForm({ ...form, status: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setModalOpen(false)} />
          <PrimaryButton title="Save Vehicle" loading={saving} onPress={handleSave} />
        </View>
      </Modal>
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
    gap: 6,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  vehNo: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  infoText: { fontSize: 12, color: COLORS.slate700 },
  expiryText: { fontSize: 11, color: COLORS.brand700, fontWeight: '700' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  editBtn: {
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
  editText: { fontSize: 11, fontWeight: '700', color: COLORS.brand700 },
  delBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: COLORS.rose200,
  },
  delText: { fontSize: 11, fontWeight: '700', color: COLORS.rose600 },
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

export default VehiclesScreen;

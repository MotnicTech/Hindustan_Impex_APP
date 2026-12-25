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
import { Container as ContainerIcon, Pencil, RefreshCw, Trash2 } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

const AVAILABLE_STEPS: Record<string, string[]> = {
  Available: ['Maintenance'],
  Maintenance: ['Available'],
  'Empty Returned': ['Available', 'Maintenance'],
  Assigned: ['Stuffed', 'Loaded'],
  Stuffed: ['Loaded'],
  Delivered: ['Empty Returned'],
};

const ALL_STAGES = [
  'Available',
  'Assigned',
  'Stuffed',
  'Loaded',
  'In Transit',
  'Port Arrived',
  'Delivered',
  'Empty Returned',
  'Maintenance',
];

export const ContainersScreen: React.FC = () => {
  const [containers, setContainers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [sizeFilter, setSizeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({});

  const [lifecycleItem, setLifecycleItem] = useState<any>(null);
  const [lifecycleStatus, setLifecycleStatus] = useState('Loaded');
  const [lifecycleSeal, setLifecycleSeal] = useState('');

  const fetchContainers = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/containers', {
        params: { search, size: sizeFilter, status: statusFilter },
      });
      if (res.data?.success) setContainers(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load containers');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, sizeFilter, statusFilter]);

  useEffect(() => {
    fetchContainers();
  }, [fetchContainers]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      container_no: '',
      size: '40FT',
      type: 'Dry GP',
      owner_shipping_line: '',
      tare_weight_kg: '',
      payload_kg: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setForm({
      container_no: c.container_no || '',
      size: c.size || '40FT',
      type: c.type || 'Dry GP',
      owner_shipping_line: c.owner_shipping_line || '',
      tare_weight_kg: c.tare_weight_kg ?? '',
      payload_kg: c.payload_kg ?? '',
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.container_no?.trim()) {
      notify.error('Container number is required');
      return;
    }
    try {
      setSaving(true);
      const res = editing
        ? await api.put(`/containers/${editing.id}`, form)
        : await api.post('/containers', form);
      if (res.data?.success) {
        notify.success(res.data.message || 'Container saved');
        setModalOpen(false);
        fetchContainers(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (c: any) => {
    Alert.alert('Delete Container', `Delete container ${c.container_no}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await api.delete(`/containers/${c.id}`);
            notify.success(res.data?.message || 'Container deleted');
            fetchContainers(true);
          } catch (err: any) {
            notify.error(err?.response?.data?.message || 'Delete failed');
          }
        },
      },
    ]);
  };

  const handleLifecycleSave = async () => {
    if (!lifecycleItem) return;
    try {
      setSaving(true);
      const res = await api.post(`/containers/${lifecycleItem.id}/lifecycle`, {
        status: lifecycleStatus,
        seal_no: lifecycleSeal,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Container lifecycle updated');
        setLifecycleItem(null);
        fetchContainers(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Update failed');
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
              fetchContainers(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Containers & Tracking"
          subtitle="Shipping line containers, seals & lifecycle stages"
          icon={<ContainerIcon size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search container no, line, seal..."
          primaryActionLabel="Add Container"
          onPrimaryAction={openCreate}
          onRefresh={() => fetchContainers()}
          filters={[
            {
              label: 'Size',
              value: sizeFilter,
              onChange: setSizeFilter,
              options: ['All', '20FT', '40FT', '45FT'].map((x) => ({ label: x, value: x })),
            },
            {
              label: 'Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: ['All', ...ALL_STAGES].map((x) => ({ label: x, value: x })),
            },
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : containers.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No containers found.</Text>
          </View>
        ) : (
          containers.map((c) => {
            const nextSteps = AVAILABLE_STEPS[c.status];
            return (
              <View key={c.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.containerNo}>{c.container_no}</Text>
                    <Text style={styles.meta}>
                      {c.size} · {c.type} · Line: {c.owner_shipping_line || '—'}
                    </Text>
                  </View>
                  <StatusBadge status={c.status} />
                </View>

                <Text style={styles.info}>
                  Tare: {c.tare_weight_kg || 0} kg · Payload: {c.payload_kg || 0} kg · Trips: {c.total_trips || 0}
                  {c.active_shipment_no ? ` · Shipment: ${c.active_shipment_no}` : ''}
                </Text>

                <View style={styles.cardFooter}>
                  {nextSteps && nextSteps.length > 0 ? (
                    <TouchableOpacity
                      onPress={() => {
                        setLifecycleItem(c);
                        setLifecycleStatus(nextSteps[0]);
                        setLifecycleSeal('');
                      }}
                      style={styles.lcBtn}
                    >
                      <RefreshCw size={13} color={COLORS.indigo700} />
                      <Text style={styles.lcText}>Lifecycle</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity onPress={() => openEdit(c)} style={styles.editBtn}>
                    <Pencil size={13} color={COLORS.brand700} />
                    <Text style={styles.editText}>Edit</Text>
                  </TouchableOpacity>
                  {!c.current_shipment_id ? (
                    <TouchableOpacity onPress={() => handleDelete(c)} style={styles.delBtn}>
                      <Trash2 size={13} color={COLORS.rose600} />
                      <Text style={styles.delText}>Delete</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Container ${editing.container_no}` : 'Add Container'}
      >
        <InputField
          label="Container Number"
          required
          value={form.container_no}
          onChangeText={(v) => setForm({ ...form, container_no: v })}
          placeholder="MSKU9012345"
        />
        <SelectField
          label="Size"
          value={form.size}
          options={['20FT', '40FT', '45FT'].map((s) => ({ label: s, value: s }))}
          onChange={(v) => setForm({ ...form, size: v })}
        />
        <SelectField
          label="Container Type"
          value={form.type}
          options={['Dry GP', 'High Cube', 'Reefer', 'Open Top', 'Flat Rack'].map((t) => ({
            label: t,
            value: t,
          }))}
          onChange={(v) => setForm({ ...form, type: v })}
        />
        <InputField
          label="Owner / Shipping Line"
          value={form.owner_shipping_line}
          onChangeText={(v) => setForm({ ...form, owner_shipping_line: v })}
          placeholder="Maersk / MSC / CMA CGM"
        />
        <InputField
          label="Tare Weight (kg)"
          keyboardType="decimal-pad"
          value={form.tare_weight_kg}
          onChangeText={(v) => setForm({ ...form, tare_weight_kg: v })}
        />
        <InputField
          label="Max Payload (kg)"
          keyboardType="decimal-pad"
          value={form.payload_kg}
          onChangeText={(v) => setForm({ ...form, payload_kg: v })}
        />
        <InputField
          label="Notes"
          multiline
          value={form.notes}
          onChangeText={(v) => setForm({ ...form, notes: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setModalOpen(false)} />
          <PrimaryButton title="Save Container" loading={saving} onPress={handleSave} />
        </View>
      </Modal>

      <Modal
        isOpen={Boolean(lifecycleItem)}
        onClose={() => setLifecycleItem(null)}
        title={`Update Lifecycle · ${lifecycleItem?.container_no || ''}`}
      >
        <SelectField
          label="Next Status"
          value={lifecycleStatus}
          options={(AVAILABLE_STEPS[lifecycleItem?.status] || []).map((s) => ({
            label: s,
            value: s,
          }))}
          onChange={setLifecycleStatus}
        />
        <InputField
          label="Customs / Line Seal No"
          value={lifecycleSeal}
          onChangeText={setLifecycleSeal}
          placeholder="SEAL-IND-9012"
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setLifecycleItem(null)} />
          <PrimaryButton title="Update Lifecycle" loading={saving} onPress={handleLifecycleSave} />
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
  containerNo: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  info: { fontSize: 12, color: COLORS.slate700 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  lcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.indigo50,
    borderWidth: 1,
    borderColor: COLORS.indigo200,
  },
  lcText: { fontSize: 11, fontWeight: '700', color: COLORS.indigo700 },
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

export default ContainersScreen;

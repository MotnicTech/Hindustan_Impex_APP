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
import { FileBadge, Pencil, Trash2, Upload, Users } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import MetricCard from '../../components/common/MetricCard';
import Modal from '../../components/common/Modal';
import { FileUploadWebModal } from '../../components/common/DocumentViewerModal';
import { DatePickerField, InputField, PrimaryButton, SelectField, SwitchField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const CHAsScreen: React.FC = () => {
  const [chas, setChas] = useState<any[]>([]);
  const [ports, setPorts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [selectedPorts, setSelectedPorts] = useState<string[]>([]);
  const [form, setForm] = useState<Record<string, any>>({});

  const [uploadChaId, setUploadChaId] = useState<number | null>(null);
  const [manageUsersCha, setManageUsersCha] = useState<any>(null);
  const [chaUsers, setChaUsers] = useState<any[]>([]);
  const [newUser, setNewUser] = useState({ name: '', email: '', mobile: '', password: '' });

  const fetchChas = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/chas', {
        params: { search, service_type: serviceFilter },
      });
      if (res.data?.success) setChas(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load CHAs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, serviceFilter]);

  useEffect(() => {
    fetchChas();
  }, [fetchChas]);

  useEffect(() => {
    api.get('/masters/all').then((res) => {
      if (res.data?.success) setPorts(res.data.data.ports || []);
    }).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setSelectedPorts([]);
    setForm({
      name: '',
      license_no: '',
      license_expiry: '',
      icegate_id: '',
      gstin: '',
      pan: '',
      service_type: 'Both',
      contact_person: '',
      mobile: '',
      email: '',
      alternate_contact: '',
      payment_terms: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      agency_fee_per_job: '',
      bank_name: '',
      account_no: '',
      ifsc_code: '',
      notes: '',
      create_login: false,
      login_email: '',
      login_mobile: '',
      login_password: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setSelectedPorts(
      c.assigned_ports
        ? String(c.assigned_ports).split(',').map((p) => p.trim()).filter(Boolean)
        : [],
    );
    setForm({
      name: c.name || '',
      license_no: c.license_no || '',
      license_expiry: c.license_expiry ? String(c.license_expiry).slice(0, 10) : '',
      icegate_id: c.icegate_id || '',
      gstin: c.gstin || '',
      pan: c.pan || '',
      service_type: c.service_type || 'Both',
      contact_person: c.contact_person || '',
      mobile: c.mobile || '',
      email: c.email || '',
      alternate_contact: c.alternate_contact || '',
      payment_terms: c.payment_terms || '',
      address: c.address || '',
      city: c.city || '',
      state: c.state || '',
      pincode: c.pincode || '',
      agency_fee_per_job: c.agency_fee_per_job ?? '',
      bank_name: c.bank_name || '',
      account_no: c.account_no || '',
      ifsc_code: c.ifsc_code || '',
      notes: c.notes || '',
      create_login: Boolean(c.user_id),
      login_email: c.login_email || c.email || '',
      login_mobile: c.login_mobile || c.mobile || '',
      login_password: '',
    });
    setModalOpen(true);
  };

  const togglePort = (label: string) => {
    setSelectedPorts((prev) =>
      prev.includes(label) ? prev.filter((p) => p !== label) : [...prev, label],
    );
  };

  const handleSave = async () => {
    if (!form.name?.trim() || !form.license_no?.trim() || !form.contact_person?.trim() || !form.mobile?.trim() || !form.email?.trim()) {
      notify.error('Firm Name, CBIC License No, Contact Person, Mobile, and Email are required');
      return;
    }
    if (form.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i.test(form.pan.trim())) {
      notify.error('Invalid PAN format (e.g. AAAAA9999A)');
      return;
    }
    if (form.ifsc_code && !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(form.ifsc_code.trim())) {
      notify.error('Invalid IFSC format (e.g. HDFC0001234)');
      return;
    }
    try {
      setSaving(true);
      const payload = { ...form, assigned_ports: selectedPorts.join(', ') };
      const res = editing
        ? await api.put(`/chas/${editing.id}`, payload)
        : await api.post('/chas', payload);
      if (res.data?.success) {
        notify.success(res.data.message || 'CHA saved');
        setModalOpen(false);
        fetchChas(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (c: any) => {
    Alert.alert('Delete CHA', `Delete CHA "${c.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/chas/${c.id}`);
            notify.success('CHA removed');
            fetchChas(true);
          } catch (err: any) {
            notify.error(err?.response?.data?.message || 'Delete failed');
          }
        },
      },
    ]);
  };

  const openManageUsers = async (c: any) => {
    setManageUsersCha(c);
    setNewUser({ name: '', email: '', mobile: '', password: '' });
    try {
      const res = await api.get(`/chas/${c.id}/users`);
      if (res.data?.success) setChaUsers(res.data.data || []);
    } catch {
      setChaUsers([]);
    }
  };

  const handleAddChaUser = async () => {
    if (!manageUsersCha || !newUser.name || !newUser.email || !newUser.password) {
      notify.error('Name, email and password are required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post(`/chas/${manageUsersCha.id}/users`, newUser);
      if (res.data?.success) {
        notify.success('CHA login user created');
        setNewUser({ name: '', email: '', mobile: '', password: '' });
        const listRes = await api.get(`/chas/${manageUsersCha.id}/users`);
        if (listRes.data?.success) setChaUsers(listRes.data.data || []);
        fetchChas(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to add user');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUser = async (u: any) => {
    if (!manageUsersCha) return;
    try {
      await api.patch(`/chas/${manageUsersCha.id}/users/${u.id}/status`, {
        status: u.status === 'active' ? 'disabled' : 'active',
      });
      const listRes = await api.get(`/chas/${manageUsersCha.id}/users`);
      if (listRes.data?.success) setChaUsers(listRes.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Status update failed');
    }
  };

  const activeLogins = chas.filter((c) => Boolean(c.user_id)).length;
  const totalImports = chas.reduce((s, c) => s + Number(c.total_imports || 0), 0);
  const totalExports = chas.reduce((s, c) => s + Number(c.total_exports || 0), 0);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchChas(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="CHA / Customs Brokers"
          subtitle="CBIC licensed customs agents, ports, bank details & portal logins"
          icon={<FileBadge size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search CHA name, license, ICEGATE ID..."
          primaryActionLabel="New CHA"
          onPrimaryAction={openCreate}
          onRefresh={() => fetchChas()}
          filters={[
            {
              label: 'Scope',
              value: serviceFilter,
              onChange: setServiceFilter,
              options: ['All', 'Import', 'Export', 'Both'].map((x) => ({ label: x, value: x })),
            },
          ]}
        />

        <View style={styles.kpiRow}>
          <MetricCard title="Registered CHAs" value={chas.length} />
          <MetricCard title="Portal Logins" value={activeLogins} accentColor={COLORS.emerald700} />
          <MetricCard title="Jobs (Imp/Exp)" value={`${totalImports}/${totalExports}`} accentColor={COLORS.brand700} />
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : chas.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No CHAs found.</Text>
          </View>
        ) : (
          chas.map((c) => (
            <View key={c.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{c.name}</Text>
                  <Text style={styles.meta}>
                    {c.code ? `${c.code} · ` : ''}Lic: {c.license_no}
                    {c.license_expiry ? ` (Exp: ${String(c.license_expiry).slice(0, 10)})` : ''} · Scope:{' '}
                    {c.service_type || 'Both'} · ICEGATE: {c.icegate_id || '—'}
                  </Text>
                </View>
                <StatusBadge status={c.status || 'Active'} />
              </View>

              <Text style={styles.info}>
                Contact: {c.contact_person || '—'} · {c.mobile || '—'}
                {c.city || c.state ? ` · ${[c.city, c.state].filter(Boolean).join(', ')}` : ''}
              </Text>
              <Text style={styles.info}>
                Ports: {c.assigned_ports || 'All Indian Ports'} · Jobs: {c.total_imports || 0} IMP /{' '}
                {c.total_exports || 0} EXP · Fee: ₹{Number(c.agency_fee_per_job || 0).toLocaleString()}
              </Text>
              {c.login_email ? (
                <Text style={styles.info}>
                  Portal: {c.login_email} ({c.login_status === 'active' && c.status === 'active' ? 'Active' : 'Disabled'})
                </Text>
              ) : null}

              <View style={styles.cardFooter}>
                <TouchableOpacity onPress={() => openManageUsers(c)} style={styles.pillBtn}>
                  <Users size={13} color={COLORS.indigo700} />
                  <Text style={[styles.pillText, { color: COLORS.indigo700 }]}>Portal Users</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setUploadChaId(c.id)} style={styles.pillBtn}>
                  <Upload size={13} color={COLORS.brand700} />
                  <Text style={styles.pillText}>License Doc</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => openEdit(c)} style={styles.pillBtn}>
                  <Pencil size={13} color={COLORS.brand700} />
                  <Text style={styles.pillText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(c)} style={styles.delBtn}>
                  <Trash2 size={13} color={COLORS.rose600} />
                  <Text style={styles.delText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Create / Edit CHA Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit CHA · ${editing.name}` : 'Add Customs Broker (CHA)'}
      >
        <InputField
          label="CHA Firm Name"
          required
          value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })}
        />
        <InputField
          label="CBIC License No"
          required
          value={form.license_no}
          onChangeText={(v) => setForm({ ...form, license_no: v })}
        />
        <DatePickerField
          label="License Expiry"
          value={form.license_expiry}
          onChange={(v) => setForm({ ...form, license_expiry: v })}
          placeholder="Select licence expiry date"
        />
        <InputField
          label="ICEGATE ID"
          value={form.icegate_id}
          onChangeText={(v) => setForm({ ...form, icegate_id: v })}
        />
        <SelectField
          label="Service Scope"
          value={form.service_type}
          options={['Import', 'Export', 'Both'].map((s) => ({ label: s, value: s }))}
          onChange={(v) => setForm({ ...form, service_type: v })}
        />

        <Text style={styles.label}>Assigned Ports ({selectedPorts.length} selected)</Text>
        <View style={styles.portGrid}>
          {ports.map((p) => {
            const label = p.code ? `${p.name} (${p.code})` : p.name;
            const active = selectedPorts.includes(label) || selectedPorts.includes(p.name);
            return (
              <TouchableOpacity
                key={p.id}
                onPress={() => togglePort(label)}
                style={[styles.portChip, active && styles.portChipActive]}
              >
                <Text style={[styles.portText, active && styles.portTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <InputField
          label="Contact Person"
          required
          value={form.contact_person}
          onChangeText={(v) => setForm({ ...form, contact_person: v })}
        />
        <InputField
          label="Mobile"
          required
          keyboardType="phone-pad"
          value={form.mobile}
          onChangeText={(v) => setForm({ ...form, mobile: v })}
        />
        <InputField
          label="Email"
          required
          keyboardType="email-address"
          value={form.email}
          onChangeText={(v) => setForm({ ...form, email: v })}
        />
        <InputField
          label="Alternate Contact"
          value={form.alternate_contact}
          onChangeText={(v) => setForm({ ...form, alternate_contact: v })}
        />
        <InputField
          label="GSTIN"
          value={form.gstin}
          onChangeText={(v) => setForm({ ...form, gstin: v })}
        />
        <InputField
          label="PAN"
          value={form.pan}
          onChangeText={(v) => setForm({ ...form, pan: v })}
        />
        <InputField
          label="Agency Fee Per Job (₹)"
          keyboardType="decimal-pad"
          value={form.agency_fee_per_job}
          onChangeText={(v) => setForm({ ...form, agency_fee_per_job: v })}
        />
        <InputField
          label="Payment Terms"
          value={form.payment_terms}
          onChangeText={(v) => setForm({ ...form, payment_terms: v })}
        />
        <InputField
          label="Address"
          value={form.address}
          onChangeText={(v) => setForm({ ...form, address: v })}
        />
        <InputField
          label="City"
          value={form.city}
          onChangeText={(v) => setForm({ ...form, city: v })}
        />
        <InputField
          label="State"
          value={form.state}
          onChangeText={(v) => setForm({ ...form, state: v })}
        />
        <InputField
          label="Pincode"
          value={form.pincode}
          onChangeText={(v) => setForm({ ...form, pincode: v })}
        />
        <InputField
          label="Bank Name"
          value={form.bank_name}
          onChangeText={(v) => setForm({ ...form, bank_name: v })}
        />
        <InputField
          label="Bank Account No"
          value={form.account_no}
          onChangeText={(v) => setForm({ ...form, account_no: v })}
        />
        <InputField
          label="IFSC Code"
          value={form.ifsc_code}
          onChangeText={(v) => setForm({ ...form, ifsc_code: v })}
        />
        <InputField
          label="Notes"
          multiline
          value={form.notes}
          onChangeText={(v) => setForm({ ...form, notes: v })}
        />

        <SwitchField
          label={editing ? 'Enable / Update CHA Portal Login' : 'Create CHA Portal Login'}
          value={Boolean(form.create_login)}
          onChange={(v) => setForm({ ...form, create_login: v })}
        />
        {form.create_login ? (
          <>
            <InputField
              label="Login Email"
              keyboardType="email-address"
              value={form.login_email}
              onChangeText={(v) => setForm({ ...form, login_email: v })}
            />
            <InputField
              label="Login Mobile"
              keyboardType="phone-pad"
              value={form.login_mobile}
              onChangeText={(v) => setForm({ ...form, login_mobile: v })}
            />
            <InputField
              label={editing ? 'New Login Password (leave blank to keep)' : 'Login Password'}
              secureTextEntry
              value={form.login_password}
              onChangeText={(v) => setForm({ ...form, login_password: v })}
            />
          </>
        ) : null}

        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setModalOpen(false)} />
          <PrimaryButton title="Save CHA" loading={saving} onPress={handleSave} />
        </View>
      </Modal>

      {/* Manage CHA Portal Users Modal */}
      <Modal
        isOpen={Boolean(manageUsersCha)}
        onClose={() => setManageUsersCha(null)}
        title={`CHA Users · ${manageUsersCha?.name || ''}`}
      >
        <View style={{ gap: 10 }}>
          {chaUsers.map((u) => (
            <View key={u.id} style={styles.userRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{u.name}</Text>
                <Text style={styles.meta}>
                  {u.email} · {u.mobile || '—'}
                </Text>
              </View>
              <StatusBadge status={u.status} />
              <PrimaryButton
                title={u.status === 'active' ? 'Disable' : 'Enable'}
                variant={u.status === 'active' ? 'rose' : 'emerald'}
                onPress={() => handleToggleUser(u)}
              />
            </View>
          ))}

          <View style={styles.newUserBox}>
            <Text style={styles.label}>Add Portal User</Text>
            <InputField
              label="Full Name"
              required
              value={newUser.name}
              onChangeText={(v) => setNewUser({ ...newUser, name: v })}
            />
            <InputField
              label="Email"
              required
              keyboardType="email-address"
              value={newUser.email}
              onChangeText={(v) => setNewUser({ ...newUser, email: v })}
            />
            <InputField
              label="Mobile"
              keyboardType="phone-pad"
              value={newUser.mobile}
              onChangeText={(v) => setNewUser({ ...newUser, mobile: v })}
            />
            <InputField
              label="Password"
              required
              secureTextEntry
              value={newUser.password}
              onChangeText={(v) => setNewUser({ ...newUser, password: v })}
            />
            <PrimaryButton title="Create CHA Login" loading={saving} onPress={handleAddChaUser} />
          </View>
        </View>
      </Modal>

      <FileUploadWebModal
        isOpen={Boolean(uploadChaId)}
        onClose={() => setUploadChaId(null)}
        title="Upload CHA CBIC License Document"
        uploadPath={`/chas/${uploadChaId}/license-doc`}
        onUploaded={() => {
          notify.success('License document uploaded');
          fetchChas(true);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slate50 },
  content: { padding: 12, paddingBottom: 28, gap: 10 },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  name: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  info: { fontSize: 12, color: COLORS.slate700 },
  cardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.brand50,
    borderWidth: 1,
    borderColor: COLORS.brand200,
  },
  pillText: { fontSize: 11, fontWeight: '700', color: COLORS.brand700 },
  delBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: COLORS.rose200,
  },
  delText: { fontSize: 11, fontWeight: '700', color: COLORS.rose600 },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.slate800, marginBottom: 6 },
  portGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  portChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.slate100,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  portChipActive: { backgroundColor: COLORS.brand600, borderColor: COLORS.brand600 },
  portText: { fontSize: 11, fontWeight: '700', color: COLORS.slate700 },
  portTextActive: { color: COLORS.white },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    backgroundColor: COLORS.slate50,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  newUserBox: {
    padding: 12,
    backgroundColor: COLORS.slate50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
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

export default CHAsScreen;

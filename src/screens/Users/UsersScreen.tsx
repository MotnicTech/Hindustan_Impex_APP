import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { History, Shield, UserCheck } from 'lucide-react-native';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const UsersScreen: React.FC = () => {
  const { user, isSuperAdmin, hasPermission } = useAuth();
  const canCreate = isSuperAdmin || hasPermission('users', 'create');
  const canApproveMatrix = isSuperAdmin || hasPermission('users', 'approve');
  const [tab, setTab] = useState<'users' | 'matrix' | 'logs'>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [matrix, setMatrix] = useState<{ roles: any[]; modules: any[]; permissions: any[] }>({
    roles: [],
    modules: [],
    permissions: [],
  });
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    role_id: '2',
    language: 'en',
  });

  const fetchAll = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const [uRes, mRes, lRes] = await Promise.all([
        api.get('/users'),
        api.get('/users/permissions-matrix'),
        api.get('/users/activity-logs').catch(() => ({ data: { success: false, data: [] } })),
      ]);
      if (uRes.data?.success) setUsers(uRes.data.data || []);
      if (mRes.data?.success) setMatrix(mRes.data.data);
      if (lRes.data?.success) setLogs(lRes.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleCreate = async () => {
    if (!form.name || !form.email || !form.password) {
      notify.error('Name, email and password are required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/users', {
        ...form,
        role_id: parseInt(form.role_id, 10),
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'User created');
        setCreateOpen(false);
        setForm({ name: '', email: '', mobile: '', password: '', role_id: '2', language: 'en' });
        fetchAll(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to create user');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u: any) => {
    try {
      const nextStatus = u.status === 'active' ? 'disabled' : 'active';
      const res = await api.put(`/users/${u.id}`, { status: nextStatus });
      notify.success(res.data?.message || `User ${nextStatus}`);
      fetchAll(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Toggle failed');
    }
  };

  const handleTogglePermission = async (
    roleId: number,
    moduleId: number,
    actionCol: 'can_view' | 'can_create' | 'can_edit' | 'can_delete' | 'can_approve',
    currentVal: boolean,
  ) => {
    try {
      const existing =
        matrix.permissions.find((p) => p.role_id === roleId && p.module_id === moduleId) || {};
      const payload = {
        role_id: roleId,
        module_id: moduleId,
        can_view: existing.can_view ?? false,
        can_create: existing.can_create ?? false,
        can_edit: existing.can_edit ?? false,
        can_delete: existing.can_delete ?? false,
        can_approve: existing.can_approve ?? false,
        [actionCol]: !currentVal,
      };
      const res = await api.put('/users/permissions-matrix', payload);
      notify.success(res.data?.message || 'Permission updated');
      fetchAll(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Permission update failed');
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
              fetchAll(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Users & Role Permissions"
          subtitle="Staff accounts, role-based access matrix & audit logs"
          icon={<UserCheck size={18} color={COLORS.brand600} />}
          primaryActionLabel={canCreate ? 'New User' : undefined}
          onPrimaryAction={canCreate ? () => setCreateOpen(true) : undefined}
          onRefresh={() => fetchAll()}
        />

        <View style={styles.tabRow}>
          {[
            { id: 'users', label: 'Users', icon: UserCheck },
            { id: 'matrix', label: 'Permissions Matrix', icon: Shield },
            { id: 'logs', label: 'Activity Logs', icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setTab(t.id as any)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Icon size={13} color={active ? COLORS.brand600 : COLORS.slate500} />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : tab === 'users' ? (
          users.map((u) => (
            <View key={u.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{u.name}</Text>
                  <Text style={styles.meta}>
                    {u.email} · {u.mobile || '—'} · {u.role_display || u.role_name}
                  </Text>
                  <Text style={styles.meta}>
                    Lang: {(u.language || 'en').toUpperCase()} · Last Login:{' '}
                    {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'Never'}
                  </Text>
                </View>
                <StatusBadge status={u.status} />
              </View>
              <View style={styles.cardFooter}>
                <PrimaryButton
                  title={u.status === 'active' ? 'Disable' : 'Enable'}
                  variant={u.status === 'active' ? 'rose' : 'emerald'}
                  disabled={(!isSuperAdmin && !hasPermission('users', 'edit')) || u.id === user?.id}
                  onPress={() => handleToggleStatus(u)}
                />
                <RecordActions
                  resource="users"
                  id={u.id}
                  name={u.name}
                  disableDelete={u.role_name === 'super_admin' || u.id === user?.id}
                  onChanged={() => fetchAll(true)}
                />
              </View>
            </View>
          ))
        ) : tab === 'matrix' ? (
          matrix.modules.map((m) =>
            matrix.roles
              .filter((r) => r.name !== 'super_admin')
              .map((r) => {
                const p =
                  matrix.permissions.find(
                    (item) => item.role_id === r.id && item.module_id === m.id,
                  ) || {};
                return (
                  <View key={`${m.id}-${r.id}`} style={styles.card}>
                    <Text style={styles.title}>
                      {m.name} · <Text style={{ color: COLORS.brand700 }}>{r.display_name}</Text>
                    </Text>
                    <View style={styles.permGrid}>
                      {(
                        [
                          ['can_view', 'View'],
                          ['can_create', 'Create'],
                          ['can_edit', 'Edit'],
                          ['can_delete', 'Delete'],
                          ['can_approve', 'Approve'],
                        ] as const
                      ).map(([col, label]) => (
                        <View key={col} style={styles.permItem}>
                          <Text style={styles.meta}>{label}</Text>
                          <Switch
                            disabled={!canApproveMatrix}
                            value={Boolean(p[col])}
                            onValueChange={() =>
                              handleTogglePermission(r.id, m.id, col, Boolean(p[col]))
                            }
                            trackColor={{ false: COLORS.slate300, true: COLORS.brand600 }}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                );
              }),
          )
        ) : logs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No recent activity logs.</Text>
          </View>
        ) : (
          logs.slice(0, 50).map((log, i) => (
            <View key={log.id || i} style={styles.card}>
              <Text style={styles.title}>
                {log.action} · {log.module || log.entity_type || ''}
              </Text>
              {log.details ? <Text style={styles.meta}>{log.details}</Text> : null}
              <Text style={styles.meta}>
                By {log.user_name || log.user_id || 'System'} ·{' '}
                {log.created_at ? new Date(log.created_at).toLocaleString() : ''}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Staff / Driver User">
        <InputField
          label="Full Name"
          required
          value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })}
        />
        <InputField
          label="Email"
          required
          keyboardType="email-address"
          value={form.email}
          onChangeText={(v) => setForm({ ...form, email: v })}
        />
        <InputField
          label="Mobile"
          keyboardType="phone-pad"
          value={form.mobile}
          onChangeText={(v) => setForm({ ...form, mobile: v })}
        />
        <InputField
          label="Password"
          required
          secureTextEntry
          value={form.password}
          onChangeText={(v) => setForm({ ...form, password: v })}
        />
        <SelectField
          label="System Role"
          value={form.role_id}
          options={matrix.roles.map((r) => ({
            label: r.display_name || r.name,
            value: String(r.id),
          }))}
          onChange={(v) => setForm({ ...form, role_id: v })}
        />
        <SelectField
          label="Language"
          value={form.language}
          options={[
            { label: 'English (EN)', value: 'en' },
            { label: 'Hindi (HI)', value: 'hi' },
          ]}
          onChange={(v) => setForm({ ...form, language: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Create User" loading={saving} onPress={handleCreate} />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slate50 },
  content: { padding: 12, paddingBottom: 28, gap: 10 },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    gap: 8,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: { borderBottomColor: COLORS.brand600 },
  tabText: { fontSize: 11, fontWeight: '700', color: COLORS.slate500 },
  tabTextActive: { color: COLORS.brand600 },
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
  title: { fontSize: 14, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  permGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  permItem: { alignItems: 'center', gap: 2 },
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

export default UsersScreen;

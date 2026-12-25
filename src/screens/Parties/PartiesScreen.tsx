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
import { Building2, Store, Truck, ExternalLink } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';
import { AdminRouteKey, RouteFilterState } from '../../types/erp';

interface PartiesScreenProps {
  mode: 'customer' | 'supplier' | 'transporter' | 'all';
  onNavigate?: (route: AdminRouteKey, params?: RouteFilterState) => void;
}

export const PartiesScreen: React.FC<PartiesScreenProps> = ({ mode, onNavigate }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [subFilter, setSubFilter] = useState('');

  const [masters, setMasters] = useState<{
    countries: any[];
    currencies: any[];
    incoterms: any[];
    paymentTerms: any[];
  }>({ countries: [], currencies: [], incoterms: [], paymentTerms: [] });

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({
    party_type: mode === 'all' ? 'customer' : mode,
  });

  const fetchRows = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const params: Record<string, string> = { search };
      if (mode !== 'all') params.type = mode;
      else if (subFilter) params.type = subFilter;

      const res = await api.get('/parties', { params });
      if (res.data?.success) {
        let list = res.data.data || [];
        if (mode === 'customer' && subFilter) {
          list = list.filter((c: any) => String(c.country_id) === String(subFilter));
        } else if (mode === 'supplier' && subFilter) {
          list = list.filter((s: any) =>
            String(s.default_city || '').toLowerCase().includes(subFilter.toLowerCase()),
          );
        }
        setRows(list);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load parties');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mode, search, subFilter]);

  useEffect(() => {
    setSubFilter('');
    setSearch('');
  }, [mode]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  useEffect(() => {
    api.get('/masters/all').then((res) => {
      if (res.data?.success) {
        setMasters({
          countries: res.data.data.countries || [],
          currencies: res.data.data.currencies || [],
          incoterms: res.data.data.incoterms || [],
          paymentTerms: res.data.data.paymentTerms || [],
        });
      }
    }).catch(() => {});
  }, []);

  const resetForm = () => {
    setForm({
      party_type: mode === 'all' ? 'customer' : mode,
      customer_type: 'export',
      supplier_type: 'mandi_trader',
      name: '',
      country_id: '',
      currency_id: '',
      incoterm_id: '',
      payment_term_id: '',
      gstin: '',
      pan: '',
      tax_id: '',
      transporter_id_gst: '',
      mobile: '',
      email: '',
      credit_limit: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      bank_name: '',
      account_no: '',
      ifsc_swift: '',
    });
  };

  const handleCreate = async () => {
    if (!form.name?.trim()) {
      notify.error('Name is required');
      return;
    }
    try {
      setSaving(true);
      const effectiveType = mode === 'all' ? (form.party_type || 'customer') : mode;
      const payload: Record<string, any> = {
        ...form,
        party_type: effectiveType,
        is_customer: effectiveType === 'customer',
        is_supplier: effectiveType === 'supplier',
        is_transporter: effectiveType === 'transporter',
        gstin: form.gstin || form.transporter_id_gst || form.tax_id,
        tax_id: form.tax_id || form.gstin,
        credit_limit: parseFloat(form.credit_limit) || 0,
      };
      const res = await api.post('/parties', payload);
      if (res.data?.success) {
        notify.success(res.data.message || 'Record created');
        setCreateOpen(false);
        resetForm();
        fetchRows(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const meta =
    mode === 'customer'
      ? {
          title: 'Customers & Overseas Buyers',
          subtitle: 'Export buyers, importers & domestic trade clients',
          icon: <Building2 size={18} color={COLORS.brand600} />,
          createLabel: 'New Customer',
          searchPlaceholder: 'Search customer name, GSTIN, city...',
        }
      : mode === 'supplier'
        ? {
            title: 'Suppliers & APMC Mandis',
            subtitle: 'Mandi traders, farmers & procurement vendors',
            icon: <Store size={18} color={COLORS.brand600} />,
            createLabel: 'New Supplier',
            searchPlaceholder: 'Search supplier name, mandi, city...',
          }
        : mode === 'transporter'
          ? {
              title: 'Transporters & Fleet Agencies',
              subtitle: 'Road logistics partners & truck operators',
              icon: <Truck size={18} color={COLORS.brand600} />,
              createLabel: 'New Transporter',
              searchPlaceholder: 'Search transporter name or GST ID...',
            }
          : {
              title: 'Customers, Suppliers & Transporters',
              subtitle: 'All business partners',
              icon: <Building2 size={18} color={COLORS.brand600} />,
              createLabel: 'New Party',
              searchPlaceholder: 'Search parties...',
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
              fetchRows(true);
            }}
          />
        }
      >
        <ModuleHeader
          title={meta.title}
          subtitle={meta.subtitle}
          icon={meta.icon}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={meta.searchPlaceholder}
          primaryActionLabel={meta.createLabel}
          onPrimaryAction={() => {
            resetForm();
            setCreateOpen(true);
          }}
          onRefresh={() => fetchRows()}
          filters={
            mode === 'customer' && masters.countries.length > 0
              ? [
                  {
                    label: 'Country',
                    value: subFilter,
                    onChange: setSubFilter,
                    options: [
                      { label: 'All', value: '' },
                      ...masters.countries.map((c) => ({
                        label: c.name,
                        value: String(c.id),
                      })),
                    ],
                  },
                ]
              : mode === 'supplier'
                ? [
                    {
                      label: 'City / Origin',
                      value: subFilter,
                      onChange: setSubFilter,
                      options: [
                        { label: 'All Cities', value: '' },
                        ...[...new Set(rows.map((s) => s.default_city).filter(Boolean))].map((c) => ({
                          label: String(c),
                          value: String(c),
                        })),
                      ],
                    },
                  ]
                : mode === 'all'
                ? [
                    {
                      label: 'Type',
                      value: subFilter,
                      onChange: setSubFilter,
                      options: [
                        { label: 'All', value: '' },
                        { label: 'Customers', value: 'customer' },
                        { label: 'Suppliers', value: 'supplier' },
                        { label: 'Transporters', value: 'transporter' },
                      ],
                    },
                  ]
                : undefined
          }
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : rows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No {mode} records found.</Text>
          </View>
        ) : (
          rows.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{p.name}</Text>
                  <Text style={styles.meta}>
                    {p.code || p.party_type} · {p.country_name || p.default_city || 'India'}
                    {p.default_state ? `, ${p.default_state}` : ''}
                  </Text>
                </View>
                <StatusBadge status={p.status || 'Active'} />
              </View>

              <View style={styles.detailGrid}>
                {(mode === 'transporter' || p.party_type === 'transporter') && p.transporter_id_gst ? (
                  <Text style={styles.detailText}>Transporter ID: {p.transporter_id_gst}</Text>
                ) : p.gstin || p.tax_id ? (
                  <Text style={styles.detailText}>GST / Tax ID: {p.gstin || p.tax_id}</Text>
                ) : null}
                {p.mobile || p.default_mobile ? (
                  <Text style={styles.detailText}>Phone: {p.mobile || p.default_mobile}</Text>
                ) : null}
                {p.email || p.default_email ? (
                  <Text style={styles.detailText}>Email: {p.email || p.default_email}</Text>
                ) : null}
                {p.pan ? <Text style={styles.detailText}>PAN: {p.pan}</Text> : null}
                {p.currency_code || p.incoterm_code ? (
                  <Text style={styles.detailText}>
                    {[
                      p.currency_code ? `Currency: ${p.currency_code}` : null,
                      p.incoterm_code ? `Incoterm: ${p.incoterm_code}` : null,
                      `Credit: ${Number(p.credit_limit || 0).toLocaleString()}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                ) : null}
                {mode === 'transporter' ? (
                  <TouchableOpacity
                    onPress={() => onNavigate?.('vehicles', { transporter_id: p.id })}
                    style={styles.fleetLink}
                  >
                    <ExternalLink size={13} color={COLORS.brand700} />
                    <Text style={styles.fleetLinkText}>
                      Fleet Vehicles ({p.total_vehicles ?? 0}) — View Vehicles
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={styles.cardFooter}>
                <RecordActions
                  resource="parties"
                  id={p.id}
                  name={p.name}
                  module="parties"
                  onChanged={() => fetchRows(true)}
                />
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title={meta.createLabel}
      >
        {mode === 'all' ? (
          <SelectField
            label="Party Type"
            required
            value={form.party_type}
            options={[
              { label: 'Customer / Buyer', value: 'customer' },
              { label: 'Supplier / Mandi', value: 'supplier' },
              { label: 'Transporter', value: 'transporter' },
            ]}
            onChange={(v) => setForm({ ...form, party_type: v })}
          />
        ) : null}

        <InputField
          label="Legal / Firm Name"
          required
          value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })}
          placeholder="e.g. Al-Futtaim Trading LLC"
        />

        {(mode === 'customer' || form.party_type === 'customer') ? (
          <>
            <SelectField
              label="Country"
              value={form.country_id}
              options={masters.countries.map((c) => ({ label: c.name, value: c.id }))}
              onChange={(v) => setForm({ ...form, country_id: v })}
            />
            <SelectField
              label="Preferred Currency"
              value={form.currency_id}
              options={masters.currencies.map((c) => ({
                label: `${c.code} - ${c.name}`,
                value: c.id,
              }))}
              onChange={(v) => setForm({ ...form, currency_id: v })}
            />
            <SelectField
              label="Incoterm"
              value={form.incoterm_id}
              options={masters.incoterms.map((i) => ({ label: i.code, value: i.id }))}
              onChange={(v) => setForm({ ...form, incoterm_id: v })}
            />
            <SelectField
              label="Payment Term"
              value={form.payment_term_id}
              options={masters.paymentTerms.map((t) => ({ label: t.name, value: t.id }))}
              onChange={(v) => setForm({ ...form, payment_term_id: v })}
            />
            <InputField
              label="Credit Limit"
              keyboardType="decimal-pad"
              value={form.credit_limit}
              onChangeText={(v) => setForm({ ...form, credit_limit: v })}
              placeholder="0"
            />
          </>
        ) : null}

        <InputField
          label={
            (mode === 'transporter' || (mode === 'all' && form.party_type === 'transporter'))
              ? 'Transporter ID / GSTIN'
              : 'GSTIN / Tax ID'
          }
          value={
            (mode === 'transporter' || (mode === 'all' && form.party_type === 'transporter'))
              ? form.transporter_id_gst
              : form.gstin
          }
          onChangeText={(v) =>
            setForm(
              (mode === 'transporter' || (mode === 'all' && form.party_type === 'transporter'))
                ? { ...form, transporter_id_gst: v, gstin: v }
                : { ...form, gstin: v, tax_id: v },
            )
          }
          placeholder="24ABCDE1234F1Z5"
        />
        <InputField
          label="PAN"
          value={form.pan}
          onChangeText={(v) => setForm({ ...form, pan: v })}
          placeholder="ABCDE1234F"
        />
        <InputField
          label="Mobile Number"
          keyboardType="phone-pad"
          value={form.mobile}
          onChangeText={(v) => setForm({ ...form, mobile: v })}
          placeholder="+91 98250 11223"
        />
        <InputField
          label="Email"
          keyboardType="email-address"
          value={form.email}
          onChangeText={(v) => setForm({ ...form, email: v })}
          placeholder="contact@firm.com"
        />
        <InputField
          label="Address"
          value={form.address}
          onChangeText={(v) => setForm({ ...form, address: v })}
          placeholder="Street / APMC Market Yard"
        />
        <InputField
          label="City"
          value={form.city}
          onChangeText={(v) => setForm({ ...form, city: v })}
          placeholder="Surat / Nashik / Dubai"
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

        {(mode !== 'customer' && !(mode === 'all' && form.party_type === 'customer')) ? (
          <>
            <InputField
              label="Bank Name"
              value={form.bank_name}
              onChangeText={(v) => setForm({ ...form, bank_name: v })}
            />
            <InputField
              label="Account Number"
              value={form.account_no}
              onChangeText={(v) => setForm({ ...form, account_no: v })}
            />
            <InputField
              label="IFSC / SWIFT"
              value={form.ifsc_swift}
              onChangeText={(v) => setForm({ ...form, ifsc_swift: v })}
            />
          </>
        ) : null}

        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Save Record" loading={saving} onPress={handleCreate} />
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
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  name: { fontSize: 14, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  detailGrid: { gap: 3 },
  detailText: { fontSize: 12, color: COLORS.slate700 },
  fleetLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
    paddingVertical: 5,
  },
  fleetLinkText: { fontSize: 12, fontWeight: '800', color: COLORS.brand700 },
  cardFooter: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    alignItems: 'flex-end',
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

export default PartiesScreen;

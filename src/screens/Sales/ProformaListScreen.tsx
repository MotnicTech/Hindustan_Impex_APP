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
import { ArrowRight, Download, Globe } from 'lucide-react-native';
import api, { buildAuthenticatedUrl } from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import DocumentItems, { LineItem } from '../../components/common/DocumentItems';
import { DocumentViewerModal } from '../../components/common/DocumentViewerModal';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField, SwitchField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const ProformaListScreen: React.FC = () => {
  const [proformas, setProformas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [masters, setMasters] = useState<any>({});

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');

  const [formData, setFormData] = useState<{
    customer_id: string;
    port_loading_id: string;
    port_discharge_id: string;
    incoterm_id: string;
    currency_id: string;
    exchange_rate: string;
    freight_amount: string;
    insurance_amount: string;
    lc_required: boolean;
    country_origin: string;
    country_destination: string;
    terms_conditions: string;
    items: LineItem[];
  }>({
    customer_id: '',
    port_loading_id: '',
    port_discharge_id: '',
    incoterm_id: '',
    currency_id: '',
    exchange_rate: '',
    freight_amount: '',
    insurance_amount: '',
    lc_required: false,
    country_origin: 'India',
    country_destination: '',
    terms_conditions: '',
    items: [{}],
  });

  const fetchProformas = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/sales/proformas', { params: { search, status: statusFilter } });
      if (res.data?.success) setProformas(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load proformas');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchProformas();
  }, [fetchProformas]);

  useEffect(() => {
    Promise.all([api.get('/masters/all'), api.get('/parties?type=customer'), api.get('/products')])
      .then(([mRes, cRes, prRes]) => {
        setMasters({
          ...(mRes.data?.data || {}),
          customers: cRes.data?.data || [],
          products: prRes.data?.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!formData.customer_id) {
      notify.error('Please select a buyer / consignee');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/sales/proformas', formData);
      if (res.data?.success) {
        notify.success(res.data.message || 'Proforma Invoice created');
        setCreateOpen(false);
        setFormData({
          customer_id: '',
          port_loading_id: '',
          port_discharge_id: '',
          incoterm_id: '',
          currency_id: '',
          exchange_rate: '',
          freight_amount: '',
          insurance_amount: '',
          lc_required: false,
          country_origin: 'India',
          country_destination: '',
          terms_conditions: '',
          items: [{}],
        });
        fetchProformas(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleConvertToSO = (pi: any) => {
    Alert.alert(
      'Convert to Sales Order',
      `Convert accepted Proforma Invoice ${pi.pi_no} into a confirmed Sales Order?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Convert',
          onPress: async () => {
            try {
              const res = await api.post(`/sales/proformas/${pi.id}/convert-to-so`);
              notify.success(res.data?.message || 'Converted to Sales Order');
              fetchProformas(true);
            } catch (err: any) {
              notify.error(err?.response?.data?.message || 'Conversion failed');
            }
          },
        },
      ],
    );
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
              fetchProformas(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Proforma Invoices (PI)"
          subtitle="Export quotations, PDFs & one-click Sales Order conversion"
          icon={<Globe size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search PI number, buyer or destination..."
          primaryActionLabel="New PI"
          onPrimaryAction={() => setCreateOpen(true)}
          onRefresh={() => fetchProformas()}
          filters={[
            {
              label: 'Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: 'All', value: '' },
                { label: 'Draft', value: 'Draft' },
                { label: 'Sent', value: 'Sent' },
                { label: 'Accepted', value: 'Accepted' },
                { label: 'Converted to SO', value: 'Converted to SO' },
              ],
            },
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : proformas.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No proforma invoices found.</Text>
          </View>
        ) : (
          proformas.map((pi) => (
            <View key={pi.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.piNo}>{pi.pi_no}</Text>
                  <Text style={styles.meta}>
                    {pi.customer_name || 'Buyer'} · {pi.country_destination || 'Export'}
                  </Text>
                  <Text style={styles.meta}>
                    {pi.port_loading_name || 'POL'} → {pi.port_discharge_name || 'POD'} ·{' '}
                    {pi.incoterm_code || 'FOB'}
                  </Text>
                </View>
                <StatusBadge status={pi.status} />
              </View>

              <Text style={styles.amount}>
                {pi.currency_code || 'USD'} {parseFloat(pi.total || 0).toLocaleString()}
                {pi.lc_required ? ' · LC Required' : ''}
              </Text>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={() => {
                    setPdfTitle(`Proforma ${pi.pi_no}`);
                    setPdfUrl(buildAuthenticatedUrl(`/sales/proformas/${pi.id}/pdf`));
                  }}
                  style={styles.pillBtn}
                >
                  <Download size={13} color={COLORS.brand700} />
                  <Text style={styles.pillText}>View PDF</Text>
                </TouchableOpacity>
                {['Draft', 'Sent', 'Accepted'].includes(pi.status) && Number(pi.total) > 0 ? (
                  <TouchableOpacity
                    onPress={() => handleConvertToSO(pi)}
                    style={[styles.pillBtn, styles.pillEmerald]}
                  >
                    <ArrowRight size={13} color={COLORS.emerald700} />
                    <Text style={styles.pillTextEmerald}>Convert to SO</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={styles.cardFooter}>
                <RecordActions
                  resource="proformas"
                  id={pi.id}
                  name={pi.pi_no}
                  module="sales"
                  disableEdit={!['Draft', 'Sent', 'Accepted'].includes(pi.status)}
                  disableDelete={!['Draft', 'Sent', 'Accepted', 'Cancelled'].includes(pi.status)}
                  onChanged={() => fetchProformas(true)}
                />
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Proforma Invoice"
      >
        <SelectField
          label="Buyer / Consignee"
          required
          value={formData.customer_id}
          options={(masters.customers || []).map((c: any) => ({
            label: `${c.name}${c.country_name ? ` · ${c.country_name}` : ''}`,
            value: String(c.id),
          }))}
          onChange={(v) => setFormData({ ...formData, customer_id: v })}
        />
        <SelectField
          label="Port of Loading"
          value={formData.port_loading_id}
          options={(masters.ports || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setFormData({ ...formData, port_loading_id: v })}
        />
        <SelectField
          label="Port of Discharge"
          value={formData.port_discharge_id}
          options={(masters.ports || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setFormData({ ...formData, port_discharge_id: v })}
        />
        <SelectField
          label="Incoterm"
          value={formData.incoterm_id}
          options={(masters.incoterms || []).map((i: any) => ({ label: i.code, value: String(i.id) }))}
          onChange={(v) => setFormData({ ...formData, incoterm_id: v })}
        />
        <SelectField
          label="Currency"
          value={formData.currency_id}
          options={(masters.currencies || []).map((c: any) => ({
            label: `${c.code} - ${c.name}`,
            value: String(c.id),
          }))}
          onChange={(v) => {
            const rate = (masters.exchangeRates || []).find(
              (r: any) => String(r.currency_id) === String(v),
            );
            setFormData({
              ...formData,
              currency_id: v,
              exchange_rate: rate?.rate_to_inr ? String(rate.rate_to_inr) : formData.exchange_rate,
            });
          }}
        />
        <InputField
          label="Exchange Rate to INR"
          keyboardType="decimal-pad"
          value={formData.exchange_rate}
          onChangeText={(v) => setFormData({ ...formData, exchange_rate: v })}
        />
        <InputField
          label="Freight Amount"
          keyboardType="decimal-pad"
          value={formData.freight_amount}
          onChangeText={(v) => setFormData({ ...formData, freight_amount: v })}
        />
        <InputField
          label="Insurance Amount"
          keyboardType="decimal-pad"
          value={formData.insurance_amount}
          onChangeText={(v) => setFormData({ ...formData, insurance_amount: v })}
        />
        <InputField
          label="Origin Country"
          value={formData.country_origin}
          onChangeText={(v) => setFormData({ ...formData, country_origin: v })}
        />
        <InputField
          label="Destination Country"
          value={formData.country_destination}
          onChangeText={(v) => setFormData({ ...formData, country_destination: v })}
          placeholder="United Arab Emirates"
        />
        <SwitchField
          label="Letter of Credit (LC) Required"
          value={formData.lc_required}
          onChange={(v) => setFormData({ ...formData, lc_required: v })}
        />
        <DocumentItems
          items={formData.items}
          showTax={false}
          showHsCode
          showDescription
          onChange={(items) => setFormData({ ...formData, items })}
          products={masters.products || []}
          uoms={masters.uoms || []}
        />
        <InputField
          label="Terms & Conditions"
          multiline
          value={formData.terms_conditions}
          onChangeText={(v) => setFormData({ ...formData, terms_conditions: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Create PI" loading={saving} onPress={handleCreate} />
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
  piNo: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  amount: { fontSize: 14, fontWeight: '900', color: COLORS.brand700 },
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
  pillEmerald: { backgroundColor: COLORS.emerald50, borderColor: COLORS.emerald200 },
  pillText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },
  pillTextEmerald: { fontSize: 11, fontWeight: '800', color: COLORS.emerald700 },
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

export default ProformaListScreen;

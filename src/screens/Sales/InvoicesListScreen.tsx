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
import { Download, FileText } from 'lucide-react-native';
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

export const InvoicesListScreen: React.FC = () => {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [masters, setMasters] = useState<any>({});

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');

  const [formData, setFormData] = useState<{
    customer_id: string;
    so_id: string;
    currency_id: string;
    exchange_rate: string;
    invoice_type: string;
    freight: string;
    amount_in_words: string;
    meis_reward_info: string;
    items: LineItem[];
  }>({
    customer_id: '',
    so_id: '',
    currency_id: '',
    exchange_rate: '1',
    invoice_type: 'export',
    freight: '',
    amount_in_words: '',
    meis_reward_info: '',
    items: [{}],
  });

  const fetchInvoices = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/sales/invoices', {
        params: { search, invoice_type: typeFilter },
      });
      if (res.data?.success) setInvoices(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load invoices');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, typeFilter]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  useEffect(() => {
    Promise.all([
      api.get('/masters/all'),
      api.get('/parties?type=customer'),
      api.get('/products'),
      api.get('/sales/orders'),
    ])
      .then(([mRes, cRes, prRes, soRes]) => {
        setMasters({
          ...(mRes.data?.data || {}),
          customers: cRes.data?.data || [],
          products: prRes.data?.data || [],
          orders: soRes.data?.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const handleSelectSO = async (soId: string) => {
    setFormData((f) => ({ ...f, so_id: soId, customer_id: '', currency_id: '', exchange_rate: '1', items: [{}] }));
    if (!soId) return;
    try {
      const res = await api.get(`/sales/orders/${soId}`);
      if (res.data?.success && res.data.data) {
        const so = res.data.data;
        const rate = (masters.exchangeRates || []).find(
          (r: any) => String(r.currency_id) === String(so.currency_id),
        );
        setFormData((f) => ({
          ...f,
          so_id: soId,
          customer_id: String(so.customer_id || ''),
          currency_id: String(so.currency_id || ''),
          exchange_rate: so.exchange_rate ? String(so.exchange_rate) : rate?.rate_to_inr ? String(rate.rate_to_inr) : '1',
          freight: so.freight_amount ? String(so.freight_amount) : f.freight,
          items:
            (so.items || []).length > 0
              ? so.items.map((it: any) => ({
                  product_id: it.product_id,
                  grade_id: it.grade_id,
                  uom_id: it.uom_id,
                  hs_code: it.hs_code,
                  description: it.description,
                  qty: it.remaining_qty ?? it.qty,
                  rate: it.rate,
                  tax_percent: it.tax_percent ?? 0,
                }))
              : [{}],
        }));
      }
    } catch {
      // ignore
    }
  };

  const handleCreate = async () => {
    if (!formData.customer_id) {
      notify.error('Buyer / Consignee is required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/sales/invoices', formData);
      if (res.data?.success) {
        notify.success(res.data.message || 'Invoice created');
        setCreateOpen(false);
        setFormData({
          customer_id: '',
          so_id: '',
          currency_id: '',
          exchange_rate: '1',
          invoice_type: 'export',
          freight: '',
          amount_in_words: '',
          meis_reward_info: '',
          items: [{}],
        });
        fetchInvoices(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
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
              fetchInvoices(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Commercial & Local Invoices"
          subtitle="Export commercial invoices, local GST bills & PDF generation"
          icon={<FileText size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search invoice number or customer..."
          primaryActionLabel="New Invoice"
          onPrimaryAction={() => setCreateOpen(true)}
          onRefresh={() => fetchInvoices()}
          filters={[
            {
              label: 'Type',
              value: typeFilter,
              onChange: setTypeFilter,
              options: [
                { label: 'All', value: '' },
                { label: 'Export Commercial', value: 'export' },
                { label: 'Local GST', value: 'local' },
              ],
            },
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : invoices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No invoices found.</Text>
          </View>
        ) : (
          invoices.map((inv) => {
            const total = parseFloat(inv.total || 0);
            const paid = parseFloat(inv.paid_amount || 0);
            const due = Math.max(0, total - paid);
            return (
              <View key={inv.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.invNo}>{inv.invoice_no}</Text>
                    <Text style={styles.meta}>
                      {inv.customer_name || 'Customer'} · {(inv.invoice_type || 'export').toUpperCase()}
                    </Text>
                  </View>
                  <StatusBadge status={inv.status} />
                </View>

                <View style={styles.amtRow}>
                  <Text style={styles.total}>
                    {inv.currency_code || ''} {total.toLocaleString()}
                  </Text>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.paid}>
                      Paid: {inv.currency_code || ''} {paid.toLocaleString()}
                    </Text>
                    <Text style={styles.due}>
                      Due: {inv.currency_code || ''} {due.toLocaleString()}
                    </Text>
                  </View>
                </View>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    onPress={() => {
                      setPdfTitle(`Invoice ${inv.invoice_no}`);
                      setPdfUrl(buildAuthenticatedUrl(`/sales/invoices/${inv.id}/pdf`));
                    }}
                    style={styles.pillBtn}
                  >
                    <Download size={13} color={COLORS.brand700} />
                    <Text style={styles.pillText}>Download / View PDF</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.cardFooter}>
                  <RecordActions
                    resource="invoices"
                    id={inv.id}
                    name={inv.invoice_no}
                    module="sales"
                    disableEdit={!['Draft', 'Issued'].includes(inv.status)}
                    disableDelete={!['Draft', 'Issued', 'Cancelled'].includes(inv.status)}
                    onChanged={() => fetchInvoices(true)}
                  />
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Invoice / Local Bill"
      >
        <SelectField
          label="Invoice Type"
          value={formData.invoice_type}
          options={[
            { label: 'Commercial Export Invoice', value: 'export' },
            { label: 'Local GST Invoice', value: 'local' },
          ]}
          onChange={(v) => {
            const inr = (masters.currencies || []).find((c: any) => c.code === 'INR');
            setFormData({
              ...formData,
              invoice_type: v,
              so_id: '',
              customer_id: '',
              currency_id: v === 'local' && inr ? String(inr.id) : '',
              exchange_rate: '1',
              items: [{}],
            });
          }}
        />
        {formData.invoice_type === 'export' ? (
          <SelectField
            label="Sales Order"
            required
            value={formData.so_id}
            options={(masters.orders || [])
              .filter(
                (o: any) =>
                  String(o.order_type || '').toLowerCase() === 'export' &&
                  Number(o.total) > 0 &&
                  !['Cancelled', 'Closed'].includes(o.status),
              )
              .map((o: any) => ({
                label: `${o.so_no} · ${o.customer_name || ''}`,
                value: String(o.id),
              }))}
            onChange={handleSelectSO}
          />
        ) : null}
        <SelectField
          label="Buyer / Consignee"
          required
          disabled={Boolean(formData.so_id)}
          value={formData.customer_id}
          options={(masters.customers || []).map((c: any) => ({
            label: `${c.name}${c.country_name ? ` · ${c.country_name}` : ''}`,
            value: String(c.id),
          }))}
          onChange={(v) => setFormData({ ...formData, customer_id: v })}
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
              exchange_rate: rate?.rate_to_inr ? String(rate.rate_to_inr) : '1',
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
          label="Freight / Cartage"
          keyboardType="decimal-pad"
          value={formData.freight}
          onChangeText={(v) => setFormData({ ...formData, freight: v })}
        />
        <InputField
          label="Amount in Words"
          value={formData.amount_in_words}
          onChangeText={(v) => setFormData({ ...formData, amount_in_words: v })}
          placeholder="e.g. Rupees Fifty Thousand Only"
        />
        <InputField
          label="Export Incentive Info"
          value={formData.meis_reward_info}
          onChangeText={(v) => setFormData({ ...formData, meis_reward_info: v })}
          placeholder="e.g. RoDTEP Scheme Chapter 07"
        />
        <DocumentItems
          items={formData.items}
          showHsCode
          showDescription
          showPackaging
          onChange={(items) => setFormData({ ...formData, items })}
          products={masters.products || []}
          uoms={masters.uoms || []}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Create Invoice" loading={saving} onPress={handleCreate} />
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
  invNo: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  amtRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  paid: { fontSize: 11, fontWeight: '700', color: COLORS.emerald700 },
  due: { fontSize: 11, fontWeight: '700', color: COLORS.rose600 },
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
  pillText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },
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

export default InvoicesListScreen;

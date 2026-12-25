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
import { DollarSign, Receipt, ShieldCheck } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const PaymentsScreen: React.FC = () => {
  const [tab, setTab] = useState<'payments' | 'lc' | 'cha_bills'>('payments');
  const [payments, setPayments] = useState<any[]>([]);
  const [lcTracker, setLcTracker] = useState<any[]>([]);
  const [chaBills, setChaBills] = useState<any[]>([]);
  const [directionFilter, setDirectionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [masters, setMasters] = useState<any>({});

  const [recordOpen, setRecordOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({
    direction: 'receipt',
    party_id: '',
    payment_type: 'balance',
    amount: '',
    currency_id: '',
    exchange_rate: '',
    mode: 'Bank Transfer (RTGS / Swift)',
    bank: '',
    reference_no: '',
    invoice_id: '',
    po_id: '',
    notes: '',
  });

  const [paidPromptBill, setPaidPromptBill] = useState<any>(null);
  const [paidRef, setPaidRef] = useState('');

  const fetchAll = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const [mainRes, chaRes] = await Promise.all([
        tab === 'payments'
          ? api.get('/payments', { params: { direction: directionFilter } })
          : tab === 'lc'
            ? api.get('/payments/lc-tracker')
            : Promise.resolve({ data: { success: true, data: [] } }),
        api.get('/chas/expenses').catch(() => ({ data: { success: false, data: [] } })),
      ]);
      if (tab === 'payments' && mainRes.data?.success) setPayments(mainRes.data.data || []);
      if (tab === 'lc' && mainRes.data?.success) setLcTracker(mainRes.data.data || []);
      if (chaRes.data?.success) setChaBills(chaRes.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load payments');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab, directionFilter]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    Promise.all([
      api.get('/masters/all'),
      api.get('/parties'),
      api.get('/sales/invoices'),
      api.get('/purchases'),
    ])
      .then(([mRes, pRes, iRes, poRes]) => {
        setMasters({
          currencies: mRes.data?.data?.currencies || [],
          parties: pRes.data?.data || [],
          invoices: iRes.data?.data || [],
          orders: poRes.data?.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const handleRecordPayment = async () => {
    if (!form.party_id || !form.amount || !form.currency_id || !String(form.reference_no || '').trim()) {
      notify.error('Party, Currency, Amount and Reference / UTR No are required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/payments', {
        ...form,
        exchange_rate: form.exchange_rate || '1',
        invoice_id: form.direction === 'receipt' && form.invoice_id ? form.invoice_id : undefined,
        po_id: form.direction === 'payment' && form.po_id ? form.po_id : undefined,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Payment recorded');
        setRecordOpen(false);
        setForm({
          direction: 'receipt',
          party_id: '',
          payment_type: 'balance',
          amount: '',
          currency_id: '',
          exchange_rate: '',
          mode: 'Bank Transfer (RTGS / Swift)',
          bank: '',
          reference_no: '',
          invoice_id: '',
          po_id: '',
          notes: '',
        });
        fetchAll(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyChaBill = async (id: number, status: string, ref?: string) => {
    try {
      const res = await api.post(`/chas/expenses/${id}/verify`, {
        status,
        payment_reference: ref || null,
      });
      notify.success(res.data?.message || `CHA bill ${status}`);
      fetchAll(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Verification failed');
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
          title="Payments, FX & LC Tracker"
          subtitle="Receipts, vendor payouts, Letter of Credit & CHA bill settlements"
          icon={<DollarSign size={18} color={COLORS.brand600} />}
          primaryActionLabel="Record Payment"
          onPrimaryAction={() => setRecordOpen(true)}
          onRefresh={() => fetchAll()}
          filters={
            tab === 'payments'
              ? [
                  {
                    label: 'Direction',
                    value: directionFilter,
                    onChange: setDirectionFilter,
                    options: [
                      { label: 'All', value: '' },
                      { label: 'Receipts', value: 'receipt' },
                      { label: 'Payments', value: 'payment' },
                    ],
                  },
                ]
              : undefined
          }
        />

        <View style={styles.tabRow}>
          {[
            { id: 'payments', label: 'Payments Ledger', icon: DollarSign },
            { id: 'lc', label: 'LC Tracker', icon: ShieldCheck },
            {
              id: 'cha_bills',
              label: `CHA Bills (${chaBills.filter((b) => b.status === 'Pending Verification').length} pending)`,
              icon: Receipt,
            },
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
        ) : tab === 'payments' ? (
          payments.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No payments recorded.</Text>
            </View>
          ) : (
            payments.map((p) => (
              <View key={p.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>
                      {p.payment_no} · {(p.direction || '').toUpperCase()}
                    </Text>
                    <Text style={styles.meta}>
                      {p.party_name} · {p.payment_type} · {p.mode}
                      {p.payment_date ? ` · ${String(p.payment_date).slice(0, 10)}` : ''}
                    </Text>
                  </View>
                  <StatusBadge status={p.status} />
                </View>
                <Text style={styles.amount}>
                  {p.currency_symbol || '$'} {parseFloat(p.amount || 0).toLocaleString()} (₹
                  {parseFloat(p.amount_inr || 0).toLocaleString()})
                </Text>
                {p.reference_no ? (
                  <Text style={styles.meta}>Ref: {p.reference_no}</Text>
                ) : null}
                <View style={styles.cardFooter}>
                  <RecordActions
                    resource="payments"
                    id={p.id}
                    name={p.payment_no}
                    disableDelete={p.status === 'Verified' || Boolean(p.cha_id)}
                    disableEdit={Boolean(p.cha_id)}
                    onChanged={() => fetchAll(true)}
                  />
                </View>
              </View>
            ))
          )
        ) : tab === 'lc' ? (
          lcTracker.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No Letters of Credit tracked.</Text>
            </View>
          ) : (
            lcTracker.map((lc) => (
              <View key={lc.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>
                      {lc.lc_no} · {lc.so_no}
                    </Text>
                    <Text style={styles.meta}>
                      {lc.customer_name} · Bank: {lc.issuing_bank}
                    </Text>
                    <Text style={styles.meta}>
                      Expiry: {lc.expiry_date ? new Date(lc.expiry_date).toLocaleDateString() : '—'}
                      {lc.last_shipment_date
                        ? ` · Last Ship: ${new Date(lc.last_shipment_date).toLocaleDateString()}`
                        : ''}
                    </Text>
                  </View>
                  <StatusBadge status={lc.status} />
                </View>
                <Text style={styles.amount}>
                  {lc.currency_symbol || '$'} {parseFloat(lc.amount || 0).toLocaleString()}
                </Text>
              </View>
            ))
          )
        ) : chaBills.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No CHA expense bills submitted.</Text>
          </View>
        ) : (
          chaBills.map((b) => (
            <View key={b.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>
                    {b.bill_no} · {b.cha_name}
                  </Text>
                  <Text style={styles.meta}>
                    {b.category} · {b.order_no || 'General'}
                    {b.party_name ? ` · ${b.party_name}` : ''}
                    {b.bill_date ? ` · ${String(b.bill_date).slice(0, 10)}` : ''}
                  </Text>
                </View>
                <StatusBadge status={b.status} />
              </View>
              <Text style={styles.amount}>₹ {Number(b.amount || 0).toLocaleString()}</Text>
              {b.document_name ? (
                <Text style={styles.meta}>Bill File: {b.document_name}</Text>
              ) : null}
              {b.payment_reference ? (
                <Text style={styles.meta}>UTR: {b.payment_reference}</Text>
              ) : null}
              <View style={styles.btnRow}>
                {b.status === 'Pending Verification' ? (
                  <>
                    <PrimaryButton
                      title="Verify"
                      variant="emerald"
                      onPress={() => handleVerifyChaBill(b.id, 'Verified')}
                    />
                    <PrimaryButton
                      title="Reject"
                      variant="rose"
                      onPress={() => handleVerifyChaBill(b.id, 'Rejected')}
                    />
                  </>
                ) : null}
                {b.status === 'Verified' ? (
                  <PrimaryButton
                    title="Mark Paid"
                    onPress={() => {
                      setPaidPromptBill(b);
                      setPaidRef('');
                    }}
                  />
                ) : null}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal isOpen={recordOpen} onClose={() => setRecordOpen(false)} title="Record Payment / Receipt">
        <SelectField
          label="Direction"
          value={form.direction}
          options={[
            { label: 'Incoming Receipt (Buyer)', value: 'receipt' },
            { label: 'Outgoing Payment (Supplier/Vendor)', value: 'payment' },
          ]}
          onChange={(v) => setForm({ ...form, direction: v, invoice_id: '', po_id: '' })}
        />
        <SelectField
          label="Party"
          required
          value={form.party_id}
          options={(masters.parties || []).map((p: any) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setForm({ ...form, party_id: v, invoice_id: '', po_id: '' })}
        />
        <SelectField
          label="Payment Type"
          value={form.payment_type}
          options={['advance', 'balance', 'freight', 'duty', 'expense'].map((x) => ({
            label: x,
            value: x,
          }))}
          onChange={(v) => setForm({ ...form, payment_type: v })}
        />
        <InputField
          label="Amount"
          required
          keyboardType="decimal-pad"
          value={form.amount}
          onChangeText={(v) => setForm({ ...form, amount: v })}
        />
        <SelectField
          label="Currency"
          required
          value={form.currency_id}
          options={(masters.currencies || []).map((c: any) => ({
            label: `${c.code} - ${c.name}`,
            value: String(c.id),
          }))}
          onChange={(v) => {
            const c = (masters.currencies || []).find((item: any) => String(item.id) === String(v));
            setForm({
              ...form,
              currency_id: v,
              exchange_rate: c?.code === 'INR' ? '1' : form.exchange_rate,
            });
          }}
        />
        <InputField
          label="Exchange Rate (to INR)"
          keyboardType="decimal-pad"
          value={form.exchange_rate}
          onChangeText={(v) => setForm({ ...form, exchange_rate: v })}
          placeholder="84.5"
        />
        <Text style={styles.meta}>
          Equivalent INR: ₹
          {(
            (parseFloat(form.amount) || 0) * (parseFloat(form.exchange_rate) || 1)
          ).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
        </Text>
        <InputField
          label="Bank Name"
          value={form.bank}
          onChangeText={(v) => setForm({ ...form, bank: v })}
          placeholder="HDFC / SBI / AD Bank"
        />
        <InputField
          label="Mode"
          value={form.mode}
          onChangeText={(v) => setForm({ ...form, mode: v })}
        />
        <InputField
          label="Reference / UTR / Swift No"
          required
          value={form.reference_no}
          onChangeText={(v) => setForm({ ...form, reference_no: v })}
        />
        {form.direction === 'receipt' ? (
          <SelectField
            label="Link Invoice (Optional)"
            value={form.invoice_id}
            options={(masters.invoices || [])
              .filter(
                (i: any) =>
                  (!form.party_id || String(i.customer_id) === String(form.party_id)) &&
                  !['Cancelled', 'Draft'].includes(i.status) &&
                  Number(i.total || 0) - Number(i.paid_amount || 0) > 0,
              )
              .map((i: any) => ({
                label: `${i.invoice_no} · Due ${Math.max(0, Number(i.total || 0) - Number(i.paid_amount || 0)).toLocaleString()}`,
                value: String(i.id),
              }))}
            onChange={(v) => {
              const inv = (masters.invoices || []).find((i: any) => String(i.id) === String(v));
              const due = inv ? Math.max(0, Number(inv.total || 0) - Number(inv.paid_amount || 0)) : 0;
              const curr = (masters.currencies || []).find(
                (c: any) => String(c.id) === String(inv?.currency_id),
              );
              setForm({
                ...form,
                invoice_id: v,
                payment_type: v ? 'balance' : form.payment_type,
                amount: inv && due > 0 ? String(due) : form.amount,
                currency_id: inv?.currency_id ? String(inv.currency_id) : form.currency_id,
                exchange_rate: curr?.code === 'INR' ? '1' : inv?.exchange_rate ? String(inv.exchange_rate) : form.exchange_rate,
              });
            }}
          />
        ) : (
          <SelectField
            label="Link Purchase Order (Optional)"
            value={form.po_id}
            options={(masters.orders || [])
              .filter(
                (o: any) =>
                  (!form.party_id || String(o.supplier_id) === String(form.party_id)) &&
                  ['Approved', 'Sent', 'Partially Received', 'Received'].includes(o.status) &&
                  Number(o.total || 0) - Number(o.paid_amount || 0) > 0,
              )
              .map((o: any) => ({
                label: `${o.po_no} · Due ${Math.max(0, Number(o.total || 0) - Number(o.paid_amount || 0)).toLocaleString()}`,
                value: String(o.id),
              }))}
            onChange={(v) => {
              const po = (masters.orders || []).find((o: any) => String(o.id) === String(v));
              const due = po ? Math.max(0, Number(po.total || 0) - Number(po.paid_amount || 0)) : 0;
              const curr = (masters.currencies || []).find(
                (c: any) => String(c.id) === String(po?.currency_id),
              );
              setForm({
                ...form,
                po_id: v,
                payment_type: v ? 'balance' : form.payment_type,
                amount: po && due > 0 ? String(due) : form.amount,
                currency_id: po?.currency_id ? String(po.currency_id) : form.currency_id,
                exchange_rate: curr?.code === 'INR' ? '1' : po?.exchange_rate ? String(po.exchange_rate) : form.exchange_rate,
              });
            }}
          />
        )}
        <InputField
          label="Notes"
          multiline
          value={form.notes}
          onChangeText={(v) => setForm({ ...form, notes: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setRecordOpen(false)} />
          <PrimaryButton title="Save Entry" loading={saving} onPress={handleRecordPayment} />
        </View>
      </Modal>

      <Modal
        isOpen={Boolean(paidPromptBill)}
        onClose={() => setPaidPromptBill(null)}
        title={`Mark Paid · ${paidPromptBill?.bill_no || ''}`}
      >
        <InputField
          label="UTR / Payment Reference"
          required
          value={paidRef}
          onChangeText={setPaidRef}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setPaidPromptBill(null)} />
          <PrimaryButton
            title="Confirm Paid"
            onPress={() => {
              if (!paidRef.trim()) {
                notify.error('Payment reference is required');
                return;
              }
              const bill = paidPromptBill;
              setPaidPromptBill(null);
              handleVerifyChaBill(bill.id, 'Paid', paidRef.trim());
            }}
          />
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
    gap: 7,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  title: { fontSize: 14, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  amount: { fontSize: 14, fontWeight: '900', color: COLORS.brand700 },
  btnRow: { flexDirection: 'row', gap: 8 },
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

export default PaymentsScreen;

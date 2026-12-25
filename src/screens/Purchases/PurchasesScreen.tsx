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
import { CheckCircle, Download, Eye, PackagePlus, ShoppingCart, XCircle } from 'lucide-react-native';
import api, { buildAuthenticatedUrl } from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import DocumentItems, { LineItem } from '../../components/common/DocumentItems';
import { DocumentViewerModal } from '../../components/common/DocumentViewerModal';
import Modal from '../../components/common/Modal';
import { DatePickerField, InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const PurchasesScreen: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [masters, setMasters] = useState<any>({});

  const [createOpen, setCreateOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [grnOpen, setGrnOpen] = useState(false);
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedPO, setSelectedPO] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');

  const [formData, setFormData] = useState<{
    supplier_id: string;
    sales_order_id?: string;
    currency_id: string;
    exchange_rate: string;
    expected_date: string;
    notes: string;
    items: LineItem[];
  }>({
    supplier_id: '',
    sales_order_id: '',
    currency_id: '',
    exchange_rate: '1',
    expected_date: '',
    notes: '',
    items: [{}],
  });

  const [grnWarehouseId, setGrnWarehouseId] = useState('');
  const [grnQty, setGrnQty] = useState<Record<string, { received_qty?: string; rejected_qty?: string }>>({});

  const fetchOrders = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/purchases', { params: { search, status: statusFilter } });
      if (res.data?.success) setOrders(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load purchases');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter]);

  const fetchMasters = useCallback(async () => {
    try {
      const [mRes, pRes, prRes, soRes] = await Promise.all([
        api.get('/masters/all'),
        api.get('/parties?type=supplier'),
        api.get('/products'),
        api.get('/sales/orders'),
      ]);
      const mData = mRes.data?.data || {};
      setMasters({
        ...mData,
        suppliers: pRes.data?.data || [],
        products: prRes.data?.data || [],
        orders: soRes.data?.data || [],
      });
      if (mData.warehouses?.length > 0 && !grnWarehouseId) {
        setGrnWarehouseId(String(mData.warehouses[0].id));
      }
      const inr = (mData.currencies || []).find((c: any) => c.code === 'INR') || mData.currencies?.[0];
      if (inr) {
        setFormData((prev) => (prev.currency_id ? prev : { ...prev, currency_id: String(inr.id), exchange_rate: '1' }));
      }
    } catch {
      // ignore
    }
  }, [grnWarehouseId]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    fetchMasters();
  }, [fetchMasters]);

  const handleCreatePO = async () => {
    if (!formData.supplier_id) {
      notify.error('Please select a supplier');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/purchases', {
        ...formData,
        sales_order_id: formData.sales_order_id || undefined,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Purchase Order created');
        setCreateOpen(false);
        const inr = (masters.currencies || []).find((c: any) => c.code === 'INR') || masters.currencies?.[0];
        setFormData({
          supplier_id: '',
          sales_order_id: '',
          currency_id: inr ? String(inr.id) : '',
          exchange_rate: '1',
          expected_date: '',
          notes: '',
          items: [{}],
        });
        fetchOrders(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (id: number, action: 'approve' | 'reject') => {
    if (action === 'reject') {
      setRejectTargetId(id);
      setRejectReason('');
      return;
    }

    try {
      const res = await api.post(`/purchases/${id}/approve`, { action: 'approve' });
      notify.success(res.data?.message || 'PO approved');
      fetchOrders(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Action failed');
    }
  };

  const submitReject = async () => {
    if (!rejectTargetId) return;
    try {
      setSaving(true);
      const res = await api.post(`/purchases/${rejectTargetId}/approve`, {
        action: 'reject',
        reject_reason: rejectReason.trim() || 'Rejected via Mobile ERP',
      });
      notify.success(res.data?.message || 'PO rejected');
      setRejectTargetId(null);
      fetchOrders(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (po: any, forGrn = false) => {
    try {
      const res = await api.get(`/purchases/${po.id}`);
      if (res.data?.success) {
        setSelectedPO(res.data.data);
        setGrnQty({});
        if (forGrn) setGrnOpen(true);
        else setDetailOpen(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load PO details');
    }
  };

  const handleCreateGrn = async () => {
    if (!selectedPO || !grnWarehouseId) return;
    try {
      setSaving(true);
      const received_items = Object.entries(grnQty)
        .map(([po_item_id, v]) => ({
          po_item_id,
          received_qty: v.received_qty || 0,
          rejected_qty: v.rejected_qty || 0,
        }))
        .filter((v) => Number(v.received_qty) > 0 || Number(v.rejected_qty) > 0);
      const res = await api.post(`/purchases/${selectedPO.id}/grn`, {
        warehouse_id: grnWarehouseId,
        received_items,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'GRN Stock IN recorded');
        setGrnOpen(false);
        fetchOrders(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'GRN failed');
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
              fetchOrders(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Purchase Orders (PO & GRN)"
          subtitle="Mandi & farmer procurement, approvals and warehouse Stock-IN"
          icon={<ShoppingCart size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search PO number or supplier..."
          primaryActionLabel="New PO"
          onPrimaryAction={() => setCreateOpen(true)}
          onRefresh={() => fetchOrders()}
          filters={[
            {
              label: 'Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: 'All', value: '' },
                { label: 'Pending Approval', value: 'Pending Approval' },
                { label: 'Approved', value: 'Approved' },
                { label: 'Sent', value: 'Sent' },
                { label: 'Partially Received', value: 'Partially Received' },
                { label: 'Received', value: 'Received' },
                { label: 'Rejected', value: 'Rejected' },
              ],
            },
          ]}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No purchase orders found.</Text>
          </View>
        ) : (
          orders.map((po) => (
            <View key={po.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.poNo}>{po.po_no}</Text>
                  <Text style={styles.meta}>
                    {po.supplier_name || 'Supplier'} · Expected:{' '}
                    {po.expected_date ? String(po.expected_date).slice(0, 10) : '—'}
                  </Text>
                </View>
                <StatusBadge status={po.status} />
              </View>

              <Text style={styles.amount}>
                {po.currency_code || 'INR'} {parseFloat(po.total || 0).toLocaleString()}
              </Text>

              <View style={styles.actionBar}>
                <TouchableOpacity onPress={() => openDetail(po, false)} style={styles.pillBtn}>
                  <Eye size={13} color={COLORS.brand700} />
                  <Text style={styles.pillText}>View</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setPdfTitle(`PO ${po.po_no}`);
                    setPdfUrl(buildAuthenticatedUrl(`/purchases/${po.id}/pdf`));
                  }}
                  style={styles.pillBtn}
                >
                  <Download size={13} color={COLORS.slate700} />
                  <Text style={styles.pillTextDark}>PDF</Text>
                </TouchableOpacity>
                {isSuperAdmin && po.status === 'Pending Approval' ? (
                  <>
                    <TouchableOpacity
                      onPress={() => handleApprove(po.id, 'approve')}
                      style={[styles.pillBtn, styles.pillEmerald]}
                    >
                      <CheckCircle size={13} color={COLORS.emerald700} />
                      <Text style={styles.pillTextEmerald}>Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleApprove(po.id, 'reject')}
                      style={[styles.pillBtn, styles.pillRose]}
                    >
                      <XCircle size={13} color={COLORS.rose700} />
                      <Text style={styles.pillTextRose}>Reject</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
                {['Approved', 'Sent', 'Partially Received'].includes(po.status) ? (
                  <TouchableOpacity
                    onPress={() => openDetail(po, true)}
                    style={[styles.pillBtn, styles.pillEmerald]}
                  >
                    <PackagePlus size={13} color={COLORS.emerald700} />
                    <Text style={styles.pillTextEmerald}>GRN</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={styles.cardFooter}>
                <RecordActions
                  resource="purchases"
                  id={po.id}
                  name={po.po_no}
                  module="purchases"
                  disableEdit={!['Draft', 'Pending Approval', 'Rejected'].includes(po.status)}
                  disableDelete={po.status !== 'Pending Approval'}
                  onChanged={() => fetchOrders(true)}
                />
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Create PO Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Purchase Order"
      >
        <SelectField
          label="Supplier / Mandi Trader"
          required
          value={formData.supplier_id}
          options={(masters.suppliers || []).map((s: any) => ({
            label: s.name,
            value: String(s.id),
            subtitle: s.default_city || s.gstin,
          }))}
          onChange={(v) => setFormData({ ...formData, supplier_id: v })}
        />
        <SelectField
          label="Link Sales Order (Optional)"
          value={formData.sales_order_id}
          options={(masters.orders || [])
            .filter((o: any) => !['Closed', 'Cancelled'].includes(o.status))
            .map((o: any) => ({
              label: `${o.so_no} · ${o.customer_name || ''}`,
              value: String(o.id),
            }))}
          onChange={(v) => setFormData({ ...formData, sales_order_id: v })}
        />
        <SelectField
          label="Currency"
          value={formData.currency_id}
          options={(masters.currencies || []).map((c: any) => ({
            label: `${c.code} · ${c.name}`,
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
        <DatePickerField
          label="Expected Delivery Date"
          value={formData.expected_date}
          onChange={(v) => setFormData({ ...formData, expected_date: v })}
          placeholder="Select expected delivery date"
        />
        <DocumentItems
          items={formData.items}
          onChange={(items) => setFormData({ ...formData, items })}
          products={masters.products || []}
          uoms={masters.uoms || []}
        />
        <InputField
          label="Notes / Quality Specs"
          multiline
          value={formData.notes}
          onChangeText={(v) => setFormData({ ...formData, notes: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Create PO" loading={saving} onPress={handleCreatePO} />
        </View>
      </Modal>

      {/* Detail Modal */}
      <Modal
        isOpen={detailOpen && Boolean(selectedPO)}
        onClose={() => setDetailOpen(false)}
        title={`Purchase Order · ${selectedPO?.po_no || ''}`}
      >
        {selectedPO ? (
          <View style={{ gap: 10 }}>
            <Text style={styles.meta}>
              Supplier: {selectedPO.supplier_name}
              {selectedPO.supplier_mobile ? ` · ${selectedPO.supplier_mobile}` : ''}
            </Text>
            {selectedPO.approved_by_name ? (
              <Text style={styles.meta}>Approved By: {selectedPO.approved_by_name}</Text>
            ) : null}
            {selectedPO.notes ? <Text style={styles.meta}>Notes: {selectedPO.notes}</Text> : null}
            <StatusBadge status={selectedPO.status} />
            {(selectedPO.items || []).map((it: any, idx: number) => (
              <View key={idx} style={styles.lineCard}>
                <Text style={styles.lineTitle}>
                  {it.product_name} {it.grade_name ? `(${it.grade_name})` : ''}
                </Text>
                <Text style={styles.meta}>
                  Qty: {parseFloat(it.qty)} {it.uom_code} · Rate: {it.rate} · Amt: {it.amount}
                </Text>
              </View>
            ))}
            <PrimaryButton
              title="Open / Download PO PDF"
              onPress={() => {
                setPdfTitle(`PO ${selectedPO.po_no}`);
                setPdfUrl(buildAuthenticatedUrl(`/purchases/${selectedPO.id}/pdf`));
              }}
            />
          </View>
        ) : null}
      </Modal>

      {/* GRN Modal */}
      <Modal
        isOpen={grnOpen && Boolean(selectedPO)}
        onClose={() => setGrnOpen(false)}
        title={`Goods Receipt (GRN) · ${selectedPO?.po_no || ''}`}
      >
        {selectedPO ? (
          <View style={{ gap: 10 }}>
            <SelectField
              label="Receiving Warehouse"
              required
              value={grnWarehouseId}
              options={(masters.warehouses || []).map((w: any) => ({
                label: `${w.name} (${w.city})`,
                value: String(w.id),
              }))}
              onChange={setGrnWarehouseId}
            />
            {(selectedPO.items || []).map((line: any) => {
              const remaining = Number((Number(line.qty) - Number(line.received_qty || 0)).toFixed(3));
              if (remaining <= 0) return null;
              return (
                <View key={line.id} style={styles.lineCard}>
                  <Text style={styles.lineTitle}>
                    {line.product_name} {line.grade_name || ''} · Open {remaining} {line.uom_code}
                  </Text>
                  <View style={styles.grid2}>
                    <View style={{ flex: 1 }}>
                      <InputField
                        label="Accepted Qty"
                        keyboardType="decimal-pad"
                        value={grnQty[line.id]?.received_qty}
                        onChangeText={(v) =>
                          setGrnQty((prev) => ({
                            ...prev,
                            [line.id]: { ...prev[line.id], received_qty: v },
                          }))
                        }
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <InputField
                        label="Rejected Qty"
                        keyboardType="decimal-pad"
                        value={grnQty[line.id]?.rejected_qty}
                        onChangeText={(v) =>
                          setGrnQty((prev) => ({
                            ...prev,
                            [line.id]: { ...prev[line.id], rejected_qty: v },
                          }))
                        }
                      />
                    </View>
                  </View>
                </View>
              );
            })}
            <View style={styles.modalBtns}>
              <PrimaryButton title="Cancel" variant="outline" onPress={() => setGrnOpen(false)} />
              <PrimaryButton
                title="Confirm Stock IN"
                variant="emerald"
                loading={saving}
                onPress={handleCreateGrn}
              />
            </View>
          </View>
        ) : null}
      </Modal>

      <DocumentViewerModal
        isOpen={Boolean(pdfUrl)}
        onClose={() => setPdfUrl(null)}
        title={pdfTitle}
        url={pdfUrl}
      />

      <Modal
        isOpen={Boolean(rejectTargetId)}
        onClose={() => setRejectTargetId(null)}
        title="Reject Purchase Order"
      >
        <InputField
          label="Rejection Reason"
          required
          multiline
          value={rejectReason}
          onChangeText={setRejectReason}
          placeholder="Specify reason for rejecting this PO..."
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setRejectTargetId(null)} />
          <PrimaryButton title="Reject PO" variant="rose" loading={saving} onPress={submitReject} />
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
  poNo: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  amount: { fontSize: 14, fontWeight: '900', color: COLORS.brand700 },
  actionBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
  pillRose: { backgroundColor: COLORS.rose50, borderColor: COLORS.rose200 },
  pillText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },
  pillTextDark: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
  pillTextEmerald: { fontSize: 11, fontWeight: '800', color: COLORS.emerald700 },
  pillTextRose: { fontSize: 11, fontWeight: '800', color: COLORS.rose700 },
  cardFooter: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    alignItems: 'flex-end',
  },
  lineCard: {
    backgroundColor: COLORS.slate50,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  lineTitle: { fontSize: 12, fontWeight: '800', color: COLORS.slate800, marginBottom: 4 },
  grid2: { flexDirection: 'row', gap: 8 },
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

export default PurchasesScreen;

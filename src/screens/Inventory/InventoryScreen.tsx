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
import { AlertOctagon, ArrowRightLeft, History, Package, Warehouse } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const InventoryScreen: React.FC = () => {
  const [tab, setTab] = useState<'balances' | 'movements'>('balances');
  const [balances, setBalances] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [whFilter, setWhFilter] = useState('');
  const [masters, setMasters] = useState<{ warehouses: any[]; products: any[] }>({
    warehouses: [],
    products: [],
  });

  const [transferOpen, setTransferOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [transferData, setTransferData] = useState({
    from_wh: '',
    to_wh: '',
    product_id: '',
    grade_id: '',
    qty: '',
    notes: '',
  });

  const [adjustData, setAdjustData] = useState({
    warehouse_id: '',
    product_id: '',
    grade_id: '',
    qty: '',
    reason: 'Wastage / Spoilage',
    notes: '',
  });

  const fetchInventory = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      if (tab === 'balances') {
        const res = await api.get('/inventory/balances');
        if (res.data?.success) setBalances(res.data.data || []);
      } else {
        const res = await api.get('/inventory/movements');
        if (res.data?.success) setMovements(res.data.data || []);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load inventory');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  useEffect(() => {
    Promise.all([api.get('/masters/all'), api.get('/products')])
      .then(([mRes, prRes]) => {
        const whs = mRes.data?.data?.warehouses || [];
        const prods = prRes.data?.data || [];
        setMasters({ warehouses: whs, products: prods });
        setTransferData((p) => ({
          ...p,
          from_wh: whs[0]?.id ? String(whs[0].id) : '',
          to_wh: whs[1]?.id ? String(whs[1].id) : '',
          product_id: prods[0]?.id ? String(prods[0].id) : '',
        }));
        setAdjustData((p) => ({
          ...p,
          warehouse_id: whs[0]?.id ? String(whs[0].id) : '',
          product_id: prods[0]?.id ? String(prods[0].id) : '',
        }));
      })
      .catch(() => {});
  }, []);

  const handleTransfer = async () => {
    try {
      setSaving(true);
      const res = await api.post('/inventory/transfers', {
        from_wh: transferData.from_wh,
        to_wh: transferData.to_wh,
        notes: transferData.notes,
        items: [
          {
            product_id: Number(transferData.product_id),
            grade_id: transferData.grade_id ? Number(transferData.grade_id) : null,
            qty: parseFloat(transferData.qty) || 0,
          },
        ],
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Stock transfer recorded');
        setTransferOpen(false);
        setTransferData((p) => ({ ...p, qty: '', notes: '' }));
        fetchInventory(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Transfer failed');
    } finally {
      setSaving(false);
    }
  };

  const handleAdjust = async () => {
    try {
      setSaving(true);
      const res = await api.post('/inventory/adjustments', {
        ...adjustData,
        warehouse_id: Number(adjustData.warehouse_id),
        product_id: Number(adjustData.product_id),
        grade_id: adjustData.grade_id ? Number(adjustData.grade_id) : null,
        qty: parseFloat(adjustData.qty) || 0,
      });
      if (res.data?.success) {
        notify.success(res.data.message || 'Adjustment saved');
        setAdjustOpen(false);
        setAdjustData((p) => ({ ...p, qty: '', notes: '' }));
        fetchInventory(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Adjustment failed');
    } finally {
      setSaving(false);
    }
  };

  const transferGrades =
    masters.products.find((p) => String(p.id) === String(transferData.product_id))?.grades || [];
  const adjustGrades =
    masters.products.find((p) => String(p.id) === String(adjustData.product_id))?.grades || [];

  const q = search.trim().toLowerCase();
  const visibleBalances = balances.filter(
    (sb) =>
      (!whFilter || String(sb.warehouse_id) === whFilter) &&
      (!q ||
        String(sb.product_name || '').toLowerCase().includes(q) ||
        String(sb.product_sku || '').toLowerCase().includes(q) ||
        String(sb.warehouse_name || '').toLowerCase().includes(q)),
  );
  const visibleMovements = movements.filter(
    (m) =>
      (!whFilter || String(m.warehouse_id) === whFilter) &&
      (!q ||
        String(m.product_name || '').toLowerCase().includes(q) ||
        String(m.reason || '').toLowerCase().includes(q) ||
        String(m.warehouse_name || '').toLowerCase().includes(q)),
  );

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchInventory(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Inventory & Cold Storage"
          subtitle="Warehouse stock balances, transfers & wastage adjustments"
          icon={<Warehouse size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search product, SKU or warehouse..."
          onRefresh={() => fetchInventory()}
          filters={[
            {
              label: 'Warehouse',
              value: whFilter,
              onChange: setWhFilter,
              options: [
                { label: 'All Warehouses', value: '' },
                ...masters.warehouses.map((w) => ({ label: w.name, value: String(w.id) })),
              ],
            },
          ]}
        />

        <View style={styles.actionBar}>
          <PrimaryButton
            title="Transfer Stock"
            variant="slate"
            icon={<ArrowRightLeft size={14} color={COLORS.white} />}
            onPress={() => setTransferOpen(true)}
          />
          <PrimaryButton
            title="Wastage / Adjust"
            variant="rose"
            icon={<AlertOctagon size={14} color={COLORS.white} />}
            onPress={() => setAdjustOpen(true)}
          />
        </View>

        <View style={styles.tabRow}>
          <TouchableOpacity
            onPress={() => setTab('balances')}
            style={[styles.tabBtn, tab === 'balances' && styles.tabBtnActive]}
          >
            <Package size={14} color={tab === 'balances' ? COLORS.brand600 : COLORS.slate500} />
            <Text style={[styles.tabText, tab === 'balances' && styles.tabTextActive]}>
              Balances
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('movements')}
            style={[styles.tabBtn, tab === 'movements' && styles.tabBtnActive]}
          >
            <History size={14} color={tab === 'movements' ? COLORS.brand600 : COLORS.slate500} />
            <Text style={[styles.tabText, tab === 'movements' && styles.tabTextActive]}>
              Movement Ledger
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : tab === 'balances' ? (
          visibleBalances.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No stock recorded yet.</Text>
            </View>
          ) : (
            visibleBalances.map((sb) => {
              const isLow = parseFloat(sb.on_hand_qty || 0) <= parseFloat(sb.reorder_level || 0);
              return (
                <View key={sb.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{sb.product_name}</Text>
                      <Text style={styles.meta}>
                        {sb.product_sku ? `${sb.product_sku} · ` : ''}
                        {sb.warehouse_name} ({sb.warehouse_code}) · {sb.grade_name || 'Standard'}
                      </Text>
                    </View>
                    <StatusBadge status={isLow ? 'Delayed' : 'Active'} />
                  </View>
                  <Text style={styles.qtyText}>
                    On Hand: {parseFloat(sb.on_hand_qty || 0).toLocaleString()} {sb.uom_code || 'kg'} · Reorder:{' '}
                    {parseFloat(sb.reorder_level || 0).toLocaleString()} {sb.uom_code || 'kg'}
                  </Text>
                </View>
              );
            })
          )
        ) : visibleMovements.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No inventory movements recorded.</Text>
          </View>
        ) : (
          visibleMovements.map((m) => (
            <View key={m.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>
                    {m.product_name} ({m.qty > 0 ? `+${m.qty}` : m.qty} {m.uom_code || 'kg'})
                  </Text>
                  <Text style={styles.meta}>
                    {m.warehouse_name} · {m.ref_type} · {m.reason || '—'}
                  </Text>
                </View>
                <StatusBadge status={m.reversed ? 'Cancelled' : 'Verified'} />
              </View>
              {!m.reversed && m.ref_id && ['TRANSFER', 'ADJUST'].includes(m.ref_type) ? (
                <View style={styles.cardFooter}>
                  <RecordActions
                    resource="inventory"
                    id={m.ref_id}
                    name={m.ref_type === 'TRANSFER' ? 'stock transfer' : 'stock adjustment'}
                    endpoint={`/inventory/entries/${m.ref_type === 'TRANSFER' ? 'transfers' : 'adjustments'}/${m.ref_id}`}
                    deleteLabel="Reverse"
                    deletePrompt="Reverse the stock changes and keep the original ledger entry?"
                    onChanged={() => fetchInventory(true)}
                  />
                </View>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      <Modal isOpen={transferOpen} onClose={() => setTransferOpen(false)} title="Inter-Warehouse Transfer">
        <SelectField
          label="Source Warehouse (From)"
          required
          value={transferData.from_wh}
          options={masters.warehouses.map((w) => ({ label: `${w.name} (${w.city})`, value: String(w.id) }))}
          onChange={(v) => setTransferData({ ...transferData, from_wh: v })}
        />
        <SelectField
          label="Destination Warehouse (To)"
          required
          value={transferData.to_wh}
          options={masters.warehouses.map((w) => ({ label: `${w.name} (${w.city})`, value: String(w.id) }))}
          onChange={(v) => setTransferData({ ...transferData, to_wh: v })}
        />
        <SelectField
          label="Product"
          required
          value={transferData.product_id}
          options={masters.products.map((p) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setTransferData({ ...transferData, product_id: v, grade_id: '' })}
        />
        {transferGrades.length > 0 ? (
          <SelectField
            label="Grade (if graded stock)"
            value={transferData.grade_id}
            options={transferGrades.map((g: any) => ({ label: g.name, value: String(g.id) }))}
            onChange={(v) => setTransferData({ ...transferData, grade_id: v })}
          />
        ) : null}
        <InputField
          label="Transfer Qty (kg)"
          required
          keyboardType="decimal-pad"
          value={transferData.qty}
          onChangeText={(v) => setTransferData({ ...transferData, qty: v })}
        />
        <InputField
          label="Transfer Note"
          value={transferData.notes}
          onChangeText={(v) => setTransferData({ ...transferData, notes: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setTransferOpen(false)} />
          <PrimaryButton title="Transfer Stock" loading={saving} onPress={handleTransfer} />
        </View>
      </Modal>

      <Modal isOpen={adjustOpen} onClose={() => setAdjustOpen(false)} title="Wastage / Stock Adjustment">
        <SelectField
          label="Warehouse"
          required
          value={adjustData.warehouse_id}
          options={masters.warehouses.map((w) => ({ label: `${w.name} (${w.city})`, value: String(w.id) }))}
          onChange={(v) => setAdjustData({ ...adjustData, warehouse_id: v })}
        />
        <SelectField
          label="Product"
          required
          value={adjustData.product_id}
          options={masters.products.map((p) => ({ label: p.name, value: String(p.id) }))}
          onChange={(v) => setAdjustData({ ...adjustData, product_id: v, grade_id: '' })}
        />
        {adjustGrades.length > 0 ? (
          <SelectField
            label="Grade (if graded stock)"
            value={adjustData.grade_id}
            options={adjustGrades.map((g: any) => ({ label: g.name, value: String(g.id) }))}
            onChange={(v) => setAdjustData({ ...adjustData, grade_id: v })}
          />
        ) : null}
        <InputField
          label="Quantity (+ Add / - Deduct kg)"
          required
          keyboardType="numbers-and-punctuation"
          value={adjustData.qty}
          onChangeText={(v) => setAdjustData({ ...adjustData, qty: v })}
          placeholder="-50"
        />
        <InputField
          label="Reason"
          required
          value={adjustData.reason}
          onChangeText={(v) => setAdjustData({ ...adjustData, reason: v })}
        />
        <InputField
          label="Notes"
          value={adjustData.notes}
          onChangeText={(v) => setAdjustData({ ...adjustData, notes: v })}
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setAdjustOpen(false)} />
          <PrimaryButton title="Apply Adjustment" variant="rose" loading={saving} onPress={handleAdjust} />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slate50 },
  content: { padding: 12, paddingBottom: 28, gap: 10 },
  actionBar: { flexDirection: 'row', gap: 8 },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    gap: 12,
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
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.slate500 },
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
    gap: 6,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  title: { fontSize: 14, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  qtyText: { fontSize: 13, fontWeight: '800', color: COLORS.brand700 },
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

export default InventoryScreen;

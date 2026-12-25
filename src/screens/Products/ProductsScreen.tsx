import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Package, Plus } from 'lucide-react-native';
import api from '../../services/api/client';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import RecordActions from '../../components/common/RecordActions';
import Modal from '../../components/common/Modal';
import { InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const ProductsScreen: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [uoms, setUoms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newGrade, setNewGrade] = useState('');
  const [form, setForm] = useState<Record<string, any>>({
    name: '',
    category_id: '',
    hs_code: '',
    base_uom_id: '',
    gst_rate: '0',
    reorder_level: '',
    grades: [] as string[],
  });

  const [gradeTarget, setGradeTarget] = useState<any>(null);
  const [extraGradeName, setExtraGradeName] = useState('');

  const fetchProducts = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/products', { params: { search } });
      if (res.data?.success) setProducts(res.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load products');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    api.get('/masters/all').then((res) => {
      if (res.data?.success) {
        setCategories(res.data.data.categories || []);
        setUoms(res.data.data.uoms || []);
      }
    }).catch(() => {});
  }, []);

  const handleAddFormGrade = () => {
    if (!newGrade.trim()) return;
    setForm((prev) => ({ ...prev, grades: [...(prev.grades || []), newGrade.trim()] }));
    setNewGrade('');
  };

  const handleCreate = async () => {
    if (!form.name?.trim()) {
      notify.error('Product name is required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post('/products', form);
      if (res.data?.success) {
        notify.success(res.data.message || 'Product added');
        setCreateOpen(false);
        setForm({
          name: '',
          category_id: '',
          hs_code: '',
          base_uom_id: '',
          gst_rate: '0',
          reorder_level: '',
          grades: [],
        });
        fetchProducts(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleAddExistingGrade = async () => {
    if (!gradeTarget || !extraGradeName.trim()) return;
    try {
      setSaving(true);
      const res = await api.post(`/products/${gradeTarget.id}/grades`, {
        name: extraGradeName.trim(),
      });
      if (res.data?.success) {
        notify.success('Quality grade added');
        setGradeTarget(null);
        setExtraGradeName('');
        fetchProducts(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to add grade');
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
              fetchProducts(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Products & Quality Grades"
          subtitle="Agro & trade commodities, HS codes, GST rates & quality grades"
          icon={<Package size={18} color={COLORS.brand600} />}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search product name or HS code..."
          primaryActionLabel="New Product"
          onPrimaryAction={() => setCreateOpen(true)}
          onRefresh={() => fetchProducts()}
        />

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : products.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No products found.</Text>
          </View>
        ) : (
          products.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{p.name}</Text>
                  <Text style={styles.meta}>
                    {p.sku || '—'} · HS: {p.hs_code || '—'} · GST: {p.gst_rate ?? 0}% · Unit:{' '}
                    {p.uom_code || '—'}
                  </Text>
                  <Text style={styles.meta}>
                    {p.category_name || 'General'} · Stock:{' '}
                    {Number(p.total_stock || 0).toLocaleString()} {p.uom_code || 'kg'} ·{' '}
                    {p.status || 'active'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setGradeTarget(p);
                    setExtraGradeName('');
                  }}
                  style={styles.gradeBtn}
                >
                  <Plus size={12} color={COLORS.brand700} />
                  <Text style={styles.gradeBtnText}>Grade</Text>
                </TouchableOpacity>
              </View>

              {(p.grades || []).length > 0 ? (
                <View style={styles.gradesRow}>
                  {p.grades.map((g: any) => (
                    <View key={g.id} style={styles.gradePill}>
                      <Text style={styles.gradePillText}>{g.name}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.cardFooter}>
                <RecordActions
                  resource="products"
                  id={p.id}
                  name={p.name}
                  module="products"
                  onChanged={() => fetchProducts(true)}
                />
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add New Commodity / Product"
      >
        <InputField
          label="Product Name"
          required
          value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })}
          placeholder="e.g. Nashik Red Onion"
        />
        <SelectField
          label="Category"
          value={form.category_id}
          options={categories.map((c) => ({ label: c.name, value: c.id }))}
          onChange={(v) => setForm({ ...form, category_id: v })}
        />
        <InputField
          label="HS Code"
          value={form.hs_code}
          onChangeText={(v) => setForm({ ...form, hs_code: v })}
          placeholder="07031010"
        />
        <SelectField
          label="Base UOM"
          value={form.base_uom_id}
          options={uoms.map((u) => ({ label: `${u.code} (${u.name})`, value: u.id }))}
          onChange={(v) => setForm({ ...form, base_uom_id: v })}
        />
        <InputField
          label="GST Rate (%)"
          keyboardType="decimal-pad"
          value={form.gst_rate}
          onChangeText={(v) => setForm({ ...form, gst_rate: v })}
        />
        <InputField
          label="Reorder Level"
          keyboardType="decimal-pad"
          value={form.reorder_level}
          onChangeText={(v) => setForm({ ...form, reorder_level: v })}
        />

        <Text style={styles.label}>Quality Grades</Text>
        <View style={styles.addGradeRow}>
          <TextInput
            value={newGrade}
            onChangeText={setNewGrade}
            placeholder="e.g. A-Grade 55mm+"
            placeholderTextColor={COLORS.slate400}
            style={styles.gradeInput}
          />
          <TouchableOpacity onPress={handleAddFormGrade} style={styles.addGradeBtn}>
            <Text style={styles.addGradeBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
        {(form.grades || []).length > 0 ? (
          <View style={styles.gradesRow}>
            {form.grades.map((g: string, i: number) => (
              <View key={i} style={styles.gradePill}>
                <Text style={styles.gradePillText}>{g}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} />
          <PrimaryButton title="Save Product" loading={saving} onPress={handleCreate} />
        </View>
      </Modal>

      <Modal
        isOpen={Boolean(gradeTarget)}
        onClose={() => setGradeTarget(null)}
        title={`Add Grade · ${gradeTarget?.name || ''}`}
      >
        <InputField
          label="Grade Name"
          required
          value={extraGradeName}
          onChangeText={setExtraGradeName}
          placeholder="e.g. Super Export 60mm+"
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setGradeTarget(null)} />
          <PrimaryButton title="Add Grade" loading={saving} onPress={handleAddExistingGrade} />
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
  name: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  meta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  gradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.brand50,
    borderWidth: 1,
    borderColor: COLORS.brand200,
  },
  gradeBtnText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },
  gradesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  gradePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.slate100,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  gradePillText: { fontSize: 11, fontWeight: '700', color: COLORS.slate700 },
  cardFooter: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    alignItems: 'flex-end',
  },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.slate700, marginBottom: 5 },
  addGradeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  gradeInput: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: COLORS.slate900,
  },
  addGradeBtn: {
    backgroundColor: COLORS.slate800,
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: 'center',
  },
  addGradeBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '800' },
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

export default ProductsScreen;

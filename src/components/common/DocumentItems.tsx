import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';
import { COLORS } from '../../constants/theme';
import { InputField, SelectField } from './FormControls';

export interface LineItem {
  product_id?: string | number;
  grade_id?: string | number;
  uom_id?: string | number;
  uom?: string;
  hs_code?: string;
  hsn_code?: string;
  qty?: string | number;
  rate?: string | number;
  taxable_value?: string | number;
  gst_rate?: string | number;
  tax_percent?: string | number;
  bags_boxes?: string | number;
  no_of_packages?: string | number;
  net_weight?: string | number;
  gross_weight?: string | number;
  description?: string;
}

interface DocumentItemsProps {
  items: LineItem[];
  onChange: (items: LineItem[]) => void;
  products: any[];
  uoms?: any[];
  mode?: 'trade' | 'cargo' | 'eway'; // trade has rate/tax, cargo has bags_boxes/qty, eway has hsn/taxable_value/gst_rate
  showTax?: boolean;
  showHsCode?: boolean;
  showDescription?: boolean;
  showPackaging?: boolean;
  lockedOrder?: boolean;
}

export const DocumentItems: React.FC<DocumentItemsProps> = ({
  items,
  onChange,
  products = [],
  uoms = [],
  mode = 'trade',
  showTax = true,
  showHsCode = false,
  showDescription = false,
  showPackaging = false,
  lockedOrder = false,
}) => {
  const safeItems = items.length > 0 ? items : [{}];

  const updateRow = (idx: number, patch: Partial<LineItem>) => {
    const next = [...safeItems];
    next[idx] = { ...next[idx], ...patch };
    if (patch.product_id !== undefined) {
      const prod = products.find((p) => String(p.id) === String(patch.product_id));
      if (prod) {
        if (prod.base_uom_id && !next[idx].uom_id) {
          next[idx].uom_id = prod.base_uom_id;
        }
        const matchedUom = uoms.find((u) => String(u.id) === String(next[idx].uom_id || prod.base_uom_id));
        if (matchedUom?.code) next[idx].uom = matchedUom.code;
        if (prod.hs_code) {
          next[idx].hs_code = prod.hs_code;
          next[idx].hsn_code = prod.hs_code;
        }
        if (prod.gst_rate !== undefined && next[idx].tax_percent === undefined) {
          next[idx].tax_percent = prod.gst_rate;
        }
        if (prod.gst_rate !== undefined && next[idx].gst_rate === undefined) {
          next[idx].gst_rate = prod.gst_rate;
        }
      }
      next[idx].grade_id = '';
    }
    if (patch.uom_id !== undefined) {
      const u = uoms.find((item) => String(item.id) === String(patch.uom_id));
      if (u?.code) next[idx].uom = u.code;
    }
    onChange(next);
  };

  const addRow = () => onChange([...safeItems, {}]);
  const removeRow = (idx: number) => {
    if (safeItems.length <= 1) {
      onChange([{}]);
      return;
    }
    onChange(safeItems.filter((_, i) => i !== idx));
  };

  const totals = safeItems.reduce(
    (acc, it) => {
      const q = Number(it.qty) || 0;
      const r = Number(it.rate) || 0;
      const t = showTax ? Number(it.tax_percent) || 0 : 0;
      const sub = q * r;
      const tax = (sub * t) / 100;
      return {
        subtotal: acc.subtotal + sub,
        tax: acc.tax + tax,
        total: acc.total + sub + tax,
      };
    },
    { subtotal: 0, tax: 0, total: 0 },
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Line Items ({safeItems.length})</Text>
        {!lockedOrder ? (
          <TouchableOpacity onPress={addRow} style={styles.addBtn}>
            <Plus size={13} color={COLORS.brand700} />
            <Text style={styles.addText}>Add Item</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {safeItems.map((it, idx) => {
        const product = products.find((p) => String(p.id) === String(it.product_id || ''));
        const grades = product?.grades || [];
        const lineAmt = (Number(it.qty) || 0) * (Number(it.rate) || 0);

        return (
          <View key={idx} style={styles.itemCard}>
            <View style={styles.itemTop}>
              <Text style={styles.itemBadge}>Item #{idx + 1}</Text>
              {!lockedOrder ? (
                <TouchableOpacity onPress={() => removeRow(idx)}>
                  <Trash2 size={15} color={COLORS.rose600} />
                </TouchableOpacity>
              ) : null}
            </View>

            <SelectField
              label="Product"
              required
              disabled={lockedOrder}
              value={it.product_id}
              options={products.map((p) => ({
                label: p.name,
                value: p.id,
                subtitle: p.hs_code ? `HS: ${p.hs_code}` : undefined,
              }))}
              onChange={(v) => updateRow(idx, { product_id: v })}
            />

            {grades.length > 0 ? (
              <SelectField
                label="Quality Grade"
                disabled={lockedOrder}
                value={it.grade_id}
                options={grades.map((g: any) => ({ label: g.name, value: g.id }))}
                onChange={(v) => updateRow(idx, { grade_id: v })}
              />
            ) : null}

            <View style={styles.grid2}>
              <View style={styles.col}>
                <InputField
                  label="Qty"
                  required
                  keyboardType="decimal-pad"
                  value={it.qty}
                  onChangeText={(v) => updateRow(idx, { qty: v })}
                  placeholder="0.00"
                />
              </View>
              <View style={styles.col}>
                <SelectField
                  label="Unit (UOM)"
                  value={it.uom_id}
                  options={uoms.map((u) => ({
                    label: `${u.code} (${u.name})`,
                    value: u.id,
                  }))}
                  onChange={(v) => updateRow(idx, { uom_id: v })}
                />
              </View>
            </View>

            {mode === 'cargo' ? (
              <InputField
                label="Bags / Boxes"
                keyboardType="numeric"
                value={it.bags_boxes}
                onChangeText={(v) => updateRow(idx, { bags_boxes: v })}
                placeholder="0"
              />
            ) : mode === 'eway' ? (
              <>
                <InputField
                  label="HSN Code"
                  value={it.hsn_code}
                  onChangeText={(v) => updateRow(idx, { hsn_code: v })}
                  placeholder="07031019"
                />
                <View style={styles.grid2}>
                  <View style={styles.col}>
                    <InputField
                      label="Taxable Value (₹)"
                      required
                      keyboardType="decimal-pad"
                      value={it.taxable_value}
                      onChangeText={(v) => updateRow(idx, { taxable_value: v })}
                      placeholder="0.00"
                    />
                  </View>
                  <View style={styles.col}>
                    <InputField
                      label="GST Rate (%)"
                      keyboardType="decimal-pad"
                      value={it.gst_rate}
                      onChangeText={(v) => updateRow(idx, { gst_rate: v })}
                      placeholder="0"
                    />
                  </View>
                </View>
              </>
            ) : (
              <>
                <View style={styles.grid2}>
                  <View style={styles.col}>
                    <InputField
                      label="Rate"
                      required
                      keyboardType="decimal-pad"
                      value={it.rate}
                      onChangeText={(v) => updateRow(idx, { rate: v })}
                      placeholder="0.00"
                    />
                  </View>
                  {showTax ? (
                    <View style={styles.col}>
                      <InputField
                        label="Tax %"
                        keyboardType="decimal-pad"
                        value={it.tax_percent}
                        onChangeText={(v) => updateRow(idx, { tax_percent: v })}
                        placeholder="0"
                      />
                    </View>
                  ) : null}
                </View>
                {showHsCode ? (
                  <InputField
                    label="HS Code"
                    value={it.hs_code}
                    onChangeText={(v) => updateRow(idx, { hs_code: v })}
                    placeholder="e.g. 07031010"
                  />
                ) : null}
                {showPackaging ? (
                  <View style={styles.grid2}>
                    <View style={styles.col}>
                      <InputField
                        label="Packages"
                        keyboardType="numeric"
                        value={it.no_of_packages}
                        onChangeText={(v) => updateRow(idx, { no_of_packages: v })}
                      />
                    </View>
                    <View style={styles.col}>
                      <InputField
                        label="Net / Gross Wt"
                        keyboardType="decimal-pad"
                        value={it.net_weight}
                        onChangeText={(v) => updateRow(idx, { net_weight: v, gross_weight: v })}
                      />
                    </View>
                  </View>
                ) : null}
                {showDescription ? (
                  <InputField
                    label="Description"
                    value={it.description}
                    onChangeText={(v) => updateRow(idx, { description: v })}
                  />
                ) : null}
              </>
            )}

            {mode === 'trade' ? (
              <Text style={styles.lineTotal}>
                Line Amount: {lineAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </Text>
            ) : null}
          </View>
        );
      })}

      {mode === 'trade' ? (
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLine}>
            Subtotal: {totals.subtotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </Text>
          {showTax ? (
            <Text style={styles.summaryLine}>
              Tax: {totals.tax.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </Text>
          ) : null}
          <Text style={styles.summaryTotal}>
            Items Total: {totals.total.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginVertical: 8,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.slate800,
    textTransform: 'uppercase',
  },
  addBtn: {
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
  addText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.brand700,
  },
  itemCard: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    padding: 10,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  itemBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.brand700,
  },
  grid2: {
    flexDirection: 'row',
    gap: 8,
  },
  col: {
    flex: 1,
  },
  lineTotal: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.slate700,
    textAlign: 'right',
  },
  summaryBox: {
    backgroundColor: COLORS.brand50,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.brand200,
    gap: 2,
  },
  summaryLine: {
    fontSize: 11,
    color: COLORS.slate700,
    fontWeight: '600',
    textAlign: 'right',
  },
  summaryTotal: {
    fontSize: 13,
    color: COLORS.brand800,
    fontWeight: '900',
    textAlign: 'right',
  },
});

export default DocumentItems;

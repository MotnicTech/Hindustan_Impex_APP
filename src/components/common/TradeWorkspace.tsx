import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import StatusBadge from './StatusBadge';
import MetricCard from './MetricCard';
import Modal from './Modal';
import { PrimaryButton } from './FormControls';

export const money = (n: any, c = '₹'): string =>
  `${c} ${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const shortDate = (d: any): string =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const OrderLinks: React.FC<{
  row: any;
  onNavigateTab?: (tab: string, id?: number | string) => void;
}> = ({ row, onNavigateTab }) => {
  const parts: Array<{ label: string; route?: string; id?: any }> = [];
  if (row.so_no || row.so_id) parts.push({ label: `SO: ${row.so_no || `#${row.so_id}`}`, route: 'proformas' });
  if (row.po_no || row.po_id) parts.push({ label: `PO: ${row.po_no || `#${row.po_id}`}`, route: 'purchases' });
  if (row.shipment_no || row.shipment_id) {
    parts.push({ label: `SHP: ${row.shipment_no || `#${row.shipment_id}`}`, route: 'shipments', id: row.shipment_id });
  }
  if (row.cha_name) parts.push({ label: `CHA: ${row.cha_name}`, route: 'chas' });
  if (parts.length === 0) return null;

  return (
    <View style={styles.linksRow}>
      {parts.map((p, i) => (
        <TouchableOpacity
          key={`${p.label}-${i}`}
          disabled={!onNavigateTab || !p.route}
          onPress={() => p.route && onNavigateTab?.(p.route, p.id)}
          style={styles.linkPill}
        >
          <Text style={styles.linkPillText}>{p.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

export const FlowStepper: React.FC<{
  steps: string[];
  currentStatus?: string;
}> = ({ steps, currentStatus }) => {
  const idx = steps.findIndex(
    (s) => s.toLowerCase() === String(currentStatus || '').toLowerCase(),
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stepperWrap}>
      {steps.map((step, i) => {
        const done = idx >= 0 ? i <= idx : false;
        const active = idx >= 0 && i === idx;
        return (
          <View key={step} style={styles.stepItem}>
            <View
              style={[
                styles.stepDot,
                done && styles.stepDotDone,
                active && styles.stepDotActive,
              ]}
            >
              <Text style={[styles.stepNum, done && { color: COLORS.white }]}>
                {i + 1}
              </Text>
            </View>
            <Text style={[styles.stepLabel, done && styles.stepLabelDone]}>
              {step}
            </Text>
            {i < steps.length - 1 ? <View style={styles.stepLine} /> : null}
          </View>
        );
      })}
    </ScrollView>
  );
};

export interface TradeWorkspaceProps<T = any> {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  rows: T[];
  loading: boolean;
  stats: Array<{ label: string; value: string | number; subtitle?: string; color?: string }>;
  search: string;
  onSearchChange: (s: string) => void;
  searchPlaceholder: string;
  statusFilter: string;
  statusOptions: string[];
  onStatusFilterChange: (s: string) => void;
  onCreateOpen?: () => void;
  createLabel?: string;
  onRefresh: () => void;
  renderCard: (row: T) => React.ReactNode;
  detailOpen: boolean;
  onDetailClose: () => void;
  detailTitle: string;
  renderDetail: () => React.ReactNode;
}

export function TradeWorkspace<T>({
  title,
  subtitle,
  icon,
  rows,
  loading,
  stats,
  search,
  onSearchChange,
  searchPlaceholder,
  statusFilter,
  statusOptions,
  onStatusFilterChange,
  onCreateOpen,
  createLabel = 'New Order',
  onRefresh,
  renderCard,
  detailOpen,
  onDetailClose,
  detailTitle,
  renderDetail,
}: TradeWorkspaceProps<T>) {
  const [localReady] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const allStatuses = useMemo(() => ['All', ...statusOptions], [statusOptions]);

  const handlePullRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.resolve(onRefresh());
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handlePullRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.titleLine}>
              {icon}
              <Text style={styles.titleText}>{title}</Text>
            </View>
            <Text style={styles.subText}>{subtitle}</Text>
          </View>
          {onCreateOpen ? (
            <View style={styles.btnGroup}>
              <PrimaryButton title={createLabel} onPress={onCreateOpen} />
            </View>
          ) : null}
        </View>

        {/* Stats */}
        {stats.length > 0 ? (
          <View style={styles.statsGrid}>
            {stats.map((st) => (
              <MetricCard
                key={st.label}
                title={st.label}
                value={st.value}
                subtitle={st.subtitle}
                accentColor={st.color || COLORS.slate900}
              />
            ))}
          </View>
        ) : null}

        {/* Search & Status Filters */}
        <View style={styles.filterBox}>
          <TextInput
            value={search}
            onChangeText={onSearchChange}
            placeholder={searchPlaceholder}
            placeholderTextColor={COLORS.slate400}
            style={styles.searchInput}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {allStatuses.map((s) => {
              const active = (s === 'All' && !statusFilter) || s === statusFilter;
              return (
                <TouchableOpacity
                  key={s}
                  onPress={() => onStatusFilterChange(s === 'All' ? '' : s)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{s}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Cards */}
        {loading ? (
          <Text style={styles.emptyText}>Loading records...</Text>
        ) : !localReady || rows.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No records found matching your filter.</Text>
          </View>
        ) : (
          <View style={styles.list}>{rows.map((r, i) => <View key={i}>{renderCard(r)}</View>)}</View>
        )}
      </ScrollView>

      <Modal isOpen={detailOpen} onClose={onDetailClose} title={detailTitle}>
        {renderDetail()}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.slate50,
  },
  scrollContent: {
    padding: 12,
    paddingBottom: 28,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  subText: {
    fontSize: 12.5,
    color: COLORS.slate500,
    marginTop: 2,
  },
  btnGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterBox: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 10,
    gap: 8,
  },
  searchInput: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13.5,
    color: COLORS.slate900,
  },
  chipsRow: {
    gap: 6,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.slate100,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  chipActive: {
    backgroundColor: COLORS.brand600,
    borderColor: COLORS.brand600,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  list: {
    gap: 10,
  },
  emptyBox: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.slate400,
    padding: 12,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  linkPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.brand50,
    borderWidth: 1,
    borderColor: COLORS.brand200,
  },
  linkPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.brand700,
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 6,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: {
    backgroundColor: COLORS.emerald600,
  },
  stepDotActive: {
    backgroundColor: COLORS.brand600,
  },
  stepNum: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.slate600,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.slate500,
  },
  stepLabelDone: {
    color: COLORS.slate900,
    fontWeight: '800',
  },
  stepLine: {
    width: 14,
    height: 2,
    backgroundColor: COLORS.slate300,
  },
});

export { StatusBadge };
export default TradeWorkspace;

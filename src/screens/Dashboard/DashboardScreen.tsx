import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal as RNModal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  // TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import {
  AlertTriangle,
  Anchor,
  Calendar,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  Globe,
  // LayoutDashboard,
  MessageSquare,
  Package,
  // Plus,
  // Search,
  Send,
  Truck,
  Upload,
  Wallet,
  X,
} from 'lucide-react-native';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import StatusBadge from '../../components/common/StatusBadge';
import MetricCard from '../../components/common/MetricCard';
import { notify } from '../../components/common/Toast';
import { AdminRouteKey, RouteFilterState } from '../../types/erp';

interface DashboardScreenProps {
  onNavigate: (route: AdminRouteKey, params?: RouteFilterState) => void;
}

const TIME_RANGE_OPTIONS: Array<{
  value: 'month' | 'quarter' | '12 months';
  label: string;
  desc: string;
}> = [
  { value: 'month', label: 'This Month', desc: 'Current month order volume' },
  { value: 'quarter', label: 'Last Quarter', desc: 'Last 3 months comparison' },
  { value: '12 months', label: '12 Months', desc: 'Full 12-month volume trend' },
];

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ onNavigate }) => {
  const { isSuperAdmin } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<'month' | 'quarter' | '12 months'>('12 months');
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  // const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/dashboard/stats');
      if (res.data?.success) {
        setData(res.data.data);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleQuickApprovePO = async (poId: number) => {
    try {
      setActionLoading(`po-${poId}`);
      const res = await api.post(`/purchases/${poId}/approve`, { action: 'approve' });
      notify.success(res.data?.message || 'Purchase Order approved');
      await fetchDashboard(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to approve PO');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.brand600} />
      </View>
    );
  }

  const kpis = data?.kpis || {};
  const shipmentStatus = data?.shipmentStatus || {};
  const containerStats = data?.containerStats || {};
  const activeShipments: any[] = data?.activeShipments || [];
  const pendingActivities: any[] = data?.pendingActivities || [];

  const statusTotal =
    Object.values(shipmentStatus).reduce((a: number, n: any) => a + (Number(n) || 0), 0) || 1;
  const pctFor = (key: string) => `${Math.round(((Number(shipmentStatus[key]) || 0) * 100) / statusTotal)}%`;

  const filteredShipments = activeShipments;

  const formatShortDate = (dt: any) => {
    if (!dt) return '—';
    try {
      return new Date(dt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    } catch {
      return String(dt);
    }
  };

  const trends: any[] = data?.monthlyTrends || [];
  const chartData = trends.slice(timeRange === 'quarter' ? -3 : timeRange === 'month' ? -1 : -12);
  const maxChartVal = Math.max(
    1,
    ...chartData.map((d) => Math.max(Number(d.imports) || 0, Number(d.exports) || 0)),
  );
  const totalChartImports = chartData.reduce((s, d) => s + (Number(d.imports) || 0), 0);
  const totalChartExports = chartData.reduce((s, d) => s + (Number(d.exports) || 0), 0);
  const activeRangeLabel =
    TIME_RANGE_OPTIONS.find((o) => o.value === timeRange)?.label || '12 Months';

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchDashboard(true);
          }}
        />
      }
    >
      {/* Header & Search (commented out per request)
      <View style={styles.headerRow}>
        <View style={styles.titleLine}>
          <LayoutDashboard size={19} color={COLORS.brand600} />
          <Text style={styles.heading}>Executive Dashboard</Text>
        </View>
        <TouchableOpacity
          onPress={() => onNavigate('exports')}
          style={styles.newOrderBtn}
        >
          <Plus size={14} color={COLORS.white} />
          <Text style={styles.newOrderText}>New Order</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <Search size={16} color={COLORS.slate500} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search active shipments..."
          placeholderTextColor={COLORS.slate500}
          style={styles.searchInput}
        />
      </View>
      */}

      {/* 6 Balanced KPI Cards (2-column grid) */}
      <View style={styles.kpiGrid}>
        <MetricCard
          title="Import Orders"
          value={kpis.importOrders ?? 0}
          subtitle="Import register"
          onPress={() => onNavigate('imports')}
          icon={<Anchor size={15} color={COLORS.brand600} />}
        />
        <MetricCard
          title="Export Orders"
          value={kpis.exportOrders ?? 0}
          subtitle="Export register"
          accentColor={COLORS.accentDark}
          onPress={() => onNavigate('exports')}
          icon={<Globe size={15} color={COLORS.accent} />}
        />
        <MetricCard
          title="Active Shipments"
          value={kpis.activeShipments ?? 0}
          subtitle="Open consignments"
          onPress={() => onNavigate('shipments')}
          icon={<Truck size={15} color={COLORS.accent} />}
        />
        <MetricCard
          title="Pending Customs"
          value={kpis.pendingCustoms ?? 0}
          subtitle="Awaiting OOC release"
          accentColor={COLORS.amber600}
          onPress={() => onNavigate('imports')}
          icon={<AlertTriangle size={15} color={COLORS.amber600} />}
        />
        <MetricCard
          title="Pending POs"
          value={kpis.pendingApprovals ?? 0}
          subtitle="Awaiting approval"
          accentColor={COLORS.amber700}
          onPress={() => onNavigate('purchases')}
          icon={<Clock size={15} color={COLORS.amber600} />}
        />
        <MetricCard
          title="Low Stock Items"
          value={kpis.lowStock ?? 0}
          subtitle="Below reorder level"
          accentColor={COLORS.rose600}
          onPress={() => onNavigate('inventory')}
          icon={<Package size={15} color={COLORS.rose600} />}
        />
      </View>

      {/* Open Receivables Highlight Banner (White Card + Copper Accent) */}
      <TouchableOpacity
        onPress={() => onNavigate('payments')}
        activeOpacity={0.8}
        style={styles.receivablesBanner}
      >
        <View style={styles.receivablesIcon}>
          <Wallet size={17} color={COLORS.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.receivablesLabel}>OPEN RECEIVABLES</Text>
          <Text style={styles.receivablesValue}>
            ₹ {Number(kpis.totalReceivables || 0).toLocaleString('en-IN')}
          </Text>
        </View>
        <Text style={styles.viewLinkText}>Ledger</Text>
        <ChevronRight size={15} color={COLORS.brand600} />
      </TouchableOpacity>

      {/* Imports vs Exports Chart */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Imports vs exports</Text>
            <Text style={styles.cardSub}>Order count volume breakdown</Text>
          </View>
          <TouchableOpacity
            onPress={() => setRangeMenuOpen(true)}
            style={styles.dropdownTrigger}
            activeOpacity={0.8}
          >
            <Calendar size={14} color={COLORS.accent} />
            <Text style={styles.dropdownTriggerText}>{activeRangeLabel}</Text>
            <ChevronDown size={15} color={COLORS.slate600} />
          </TouchableOpacity>
        </View>

        {chartData.length === 0 ? (
          <Text style={styles.emptyChart}>No trend data available yet.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Svg
              width={Math.max(320, chartData.length * 54)}
              height={170}
            >
              {/* Subtle Chart Gridlines */}
              <Line x1={8} y1={32} x2={Math.max(312, chartData.length * 54 - 8)} y2={32} stroke={COLORS.slate100} strokeWidth={1} />
              <Line x1={8} y1={78} x2={Math.max(312, chartData.length * 54 - 8)} y2={78} stroke={COLORS.slate100} strokeWidth={1} />
              <Line x1={8} y1={124} x2={Math.max(312, chartData.length * 54 - 8)} y2={124} stroke={COLORS.slate200} strokeWidth={1} />

              {chartData.map((d, i) => {
                const x = i * 52 + 16;
                const impCount = Number(d.imports) || 0;
                const expCount = Number(d.exports) || 0;
                const impH = impCount > 0 ? Math.max(8, Math.round((impCount / maxChartVal) * 92)) : 3;
                const expH = expCount > 0 ? Math.max(8, Math.round((expCount / maxChartVal) * 92)) : 3;
                return (
                  <React.Fragment key={`${d.month}-${i}`}>
                    {impCount > 0 ? (
                      <SvgText
                        x={x + 7}
                        y={124 - impH - 5}
                        fontSize={10}
                        fontWeight="700"
                        fill={COLORS.brand700}
                        textAnchor="middle"
                      >
                        {impCount}
                      </SvgText>
                    ) : null}
                    <Rect
                      x={x}
                      y={124 - impH}
                      width={14}
                      height={impH}
                      rx={3}
                      fill={impCount > 0 ? COLORS.brand600 : COLORS.slate300}
                    />
                    {expCount > 0 ? (
                      <SvgText
                        x={x + 24}
                        y={124 - expH - 5}
                        fontSize={10}
                        fontWeight="700"
                        fill={COLORS.emerald700}
                        textAnchor="middle"
                      >
                        {expCount}
                      </SvgText>
                    ) : null}
                    <Rect
                      x={x + 17}
                      y={124 - expH}
                      width={14}
                      height={expH}
                      rx={3}
                      fill={expCount > 0 ? COLORS.emerald600 : COLORS.slate300}
                    />
                    <SvgText
                      x={x + 15}
                      y={148}
                      fontSize={11}
                      fontWeight="600"
                      fill={COLORS.slate600}
                      textAnchor="middle"
                    >
                      {String(d.month || '').slice(0, 6)}
                    </SvgText>
                  </React.Fragment>
                );
              })}
            </Svg>
          </ScrollView>
        )}

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.brand600 }]} />
            <Text style={styles.legendText}>Imports ({totalChartImports})</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.emerald600 }]} />
            <Text style={styles.legendText}>Exports ({totalChartExports})</Text>
          </View>
        </View>
      </View>

      {/* Time Range Dropdown Modal */}
      <RNModal
        visible={rangeMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRangeMenuOpen(false)}
      >
        <TouchableOpacity
          style={styles.dropdownBackdrop}
          activeOpacity={1}
          onPress={() => setRangeMenuOpen(false)}
        >
          <View style={styles.dropdownSheet}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownTitle}>Select Volume Period</Text>
              <TouchableOpacity
                onPress={() => setRangeMenuOpen(false)}
                style={styles.dropdownCloseBtn}
              >
                <X size={16} color={COLORS.slate600} />
              </TouchableOpacity>
            </View>
            {TIME_RANGE_OPTIONS.map((opt) => {
              const selected = timeRange === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    setTimeRange(opt.value);
                    setRangeMenuOpen(false);
                  }}
                  style={[styles.dropdownOption, selected && styles.dropdownOptionActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.dropdownOptionLabel,
                        selected && styles.dropdownOptionLabelActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    <Text style={styles.dropdownOptionDesc}>{opt.desc}</Text>
                  </View>
                  {selected ? <Check size={18} color={COLORS.accent} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </RNModal>

      {/* Active Shipments */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Active shipments</Text>
            <Text style={styles.cardSub}>Live consignments with container references</Text>
          </View>
          <TouchableOpacity
            onPress={() => onNavigate('shipments')}
            style={styles.viewLink}
          >
            <Text style={styles.viewLinkText}>Open tracking</Text>
            <ChevronRight size={14} color={COLORS.brand600} />
          </TouchableOpacity>
        </View>

        {filteredShipments.length === 0 ? (
          <Text style={styles.emptyChart}>No active shipments match your search.</Text>
        ) : (
          filteredShipments.map((s, idx) => {
            const isExport = s.direction === 'export' || Boolean(s.export_no);
            const refCode = s.export_no || s.import_no || s.shipment_no;
            const partyName = s.customer_name || s.supplier_name || '—';
            return (
              <TouchableOpacity
                key={s.id || idx}
                onPress={() => onNavigate('shipments', { id: s.id })}
                style={styles.shipmentRow}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.rowTop}>
                    <Text style={styles.refCode}>{refCode}</Text>
                    <View
                      style={[
                        styles.dirBadge,
                        {
                          backgroundColor: isExport ? COLORS.emerald50 : COLORS.brand50,
                          borderColor: isExport ? COLORS.emerald200 : COLORS.brand200,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dirText,
                          { color: isExport ? COLORS.emerald700 : COLORS.brand700 },
                        ]}
                      >
                        {isExport ? 'EXPORT' : 'IMPORT'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.partyName} numberOfLines={1}>
                    {partyName}
                  </Text>
                  <Text style={styles.routeMeta} numberOfLines={1}>
                    {s.port_from_name || 'POL'} → {s.port_to_name || 'POD'}
                    {s.eta ? ` · ETA ${formatShortDate(s.eta)}` : ''}
                  </Text>
                  <Text style={styles.routeSubMeta} numberOfLines={1}>
                    {s.shipment_no}
                    {s.vessel_name ? ` · ${s.vessel_name}` : ''}
                    {s.bl_no ? ` · BL ${s.bl_no}` : ''}
                    {s.container_no ? ` · ${s.container_no}` : ''}
                  </Text>
                </View>
                <StatusBadge status={s.status} />
              </TouchableOpacity>
            );
          })
        )}
      </View>

      {/* Shipment Status Breakdown */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Shipment status</Text>
          <TouchableOpacity onPress={() => onNavigate('shipments')}>
            <Text style={styles.viewLinkText}>View all</Text>
          </TouchableOpacity>
        </View>
        {[
          { key: 'inTransit', label: 'In transit', color: COLORS.brand600 },
          { key: 'atCustoms', label: 'At port', color: COLORS.amber500 },
          { key: 'delivered', label: 'Delivered', color: COLORS.emerald600 },
          { key: 'delayed', label: 'Delayed', color: COLORS.rose600 },
        ].map((item) => (
          <View key={item.key} style={styles.barWrap}>
            <View style={styles.barLabelRow}>
              <Text style={styles.barLabel}>{item.label}</Text>
              <Text style={[styles.barValue, { color: item.color }]}>
                {shipmentStatus[item.key] ?? 0}
              </Text>
            </View>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  { width: pctFor(item.key) as any, backgroundColor: item.color },
                ]}
              />
            </View>
          </View>
        ))}

        <View style={styles.containerFoot}>
          <Text style={styles.containerLabel}>CONTAINERS IN TRANSIT</Text>
          <Text style={styles.containerVal}>
            {containerStats.c40 ?? 0} × 40′ · {containerStats.c20 ?? 0} × 20′ · {containerStats.reefer ?? 0} reefer
          </Text>
        </View>
      </View>

      {/* Pending Activities */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Pending activities</Text>
          <View style={styles.openPill}>
            <Text style={styles.openPillText}>{pendingActivities.length} open</Text>
          </View>
        </View>

        {pendingActivities.length === 0 ? (
          <Text style={styles.emptyChart}>All pending tasks are up to date.</Text>
        ) : (
          pendingActivities.map((act) => {
            const isPO = act.type === 'approve_po';
            const isBL = act.type === 'upload_bl';
            const isCustoms = act.type === 'customs_query';
            const isPI = act.type === 'send_pi';
            return (
              <View key={act.id} style={styles.actRow}>
                <View style={{ flex: 1 }}>
                  <View style={styles.actTitleLine}>
                    {isPO ? <CheckCircle size={13} color={COLORS.amber600} /> : null}
                    {isBL ? <Upload size={13} color={COLORS.brand600} /> : null}
                    {isCustoms ? <MessageSquare size={13} color={COLORS.rose600} /> : null}
                    {isPI ? <Send size={13} color={COLORS.emerald600} /> : null}
                    <Text style={styles.actTitle}>{act.title}</Text>
                  </View>
                  <Text style={styles.actDetail}>{act.detail}</Text>
                </View>

                {isPO && isSuperAdmin ? (
                  <TouchableOpacity
                    disabled={actionLoading === `po-${act.targetId}`}
                    onPress={() => handleQuickApprovePO(act.targetId)}
                    style={[styles.actBtn, { backgroundColor: COLORS.emerald600 }]}
                  >
                    <Text style={styles.actBtnText}>
                      {actionLoading === `po-${act.targetId}` ? '...' : 'Approve'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
                {isBL ? (
                  <TouchableOpacity
                    onPress={() => onNavigate('documents')}
                    style={[styles.actBtn, { backgroundColor: COLORS.brand600 }]}
                  >
                    <Text style={styles.actBtnText}>Upload</Text>
                  </TouchableOpacity>
                ) : null}
                {isCustoms ? (
                  <TouchableOpacity
                    onPress={() => onNavigate('imports')}
                    style={[styles.actBtn, { backgroundColor: COLORS.amber600 }]}
                  >
                    <Text style={styles.actBtnText}>Respond</Text>
                  </TouchableOpacity>
                ) : null}
                {isPI ? (
                  <TouchableOpacity
                    onPress={() => onNavigate('proformas')}
                    style={[styles.actBtn, { backgroundColor: COLORS.indigo600 }]}
                  >
                    <Text style={styles.actBtnText}>Send</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.slate50,
  },
  content: {
    padding: 12,
    paddingBottom: 28,
    gap: 12,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heading: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  newOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.brand600,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
  },
  newOrderText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.slate900,
    paddingVertical: 3,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  receivablesBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  receivablesIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receivablesLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: COLORS.slate600,
  },
  receivablesValue: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.slate900,
    marginTop: 2,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 15,
    gap: 11,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  cardSub: {
    fontSize: 12.5,
    color: COLORS.slate500,
    marginTop: 1,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  dropdownTriggerText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.slate800,
  },
  dropdownBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 20,
  },
  dropdownSheet: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    overflow: 'hidden',
    elevation: 10,
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
  },
  dropdownTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  dropdownCloseBtn: {
    padding: 5,
    borderRadius: 8,
    backgroundColor: COLORS.slate100,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  dropdownOptionActive: {
    backgroundColor: COLORS.accentSoft,
  },
  dropdownOptionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.slate800,
  },
  dropdownOptionLabelActive: {
    color: COLORS.accentDark,
    fontWeight: '900',
  },
  dropdownOptionDesc: {
    fontSize: 12,
    color: COLORS.slate500,
    marginTop: 2,
  },
  emptyChart: {
    fontSize: 13,
    color: COLORS.slate500,
    textAlign: 'center',
    paddingVertical: 14,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12.5,
    color: COLORS.slate700,
    fontWeight: '600',
  },
  viewLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewLinkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.brand600,
  },
  shipmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refCode: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.brand700,
  },
  dirBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  dirText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  partyName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.slate800,
    marginTop: 3,
  },
  routeMeta: {
    fontSize: 12.5,
    color: COLORS.slate600,
    fontWeight: '600',
    marginTop: 2,
  },
  routeSubMeta: {
    fontSize: 12,
    color: COLORS.slate500,
    marginTop: 2,
  },
  barWrap: {
    gap: 5,
  },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  barLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.slate700,
  },
  barValue: {
    fontSize: 13,
    fontWeight: '800',
  },
  barTrack: {
    height: 8,
    backgroundColor: COLORS.slate100,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: 8,
    borderRadius: 999,
  },
  containerFoot: {
    backgroundColor: COLORS.slate50,
    borderRadius: 10,
    padding: 11,
    marginTop: 4,
  },
  containerLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.slate600,
  },
  containerVal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.slate800,
    marginTop: 3,
  },
  openPill: {
    backgroundColor: COLORS.amber100,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  openPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.amber800,
  },
  actRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 11,
    borderRadius: 10,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate100,
  },
  actTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.slate800,
    flexShrink: 1,
  },
  actDetail: {
    fontSize: 12,
    color: COLORS.slate600,
    marginTop: 2,
  },
  actBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  actBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
});

export default DashboardScreen;

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BarChart3, Download } from 'lucide-react-native';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import ModuleHeader from '../../components/common/SearchFilterBar';
import MetricCard from '../../components/common/MetricCard';
import StatusBadge from '../../components/common/StatusBadge';
import { notify } from '../../components/common/Toast';

type ReportTab = 'profit' | 'cha' | 'exports' | 'imports' | 'driver' | 'outstanding' | 'review';

const REPORT_ENDPOINTS: Record<ReportTab, string> = {
  review: '/reports/workflow-review',
  profit: '/reports/profit-per-shipment',
  cha: '/reports/cha-logistics-dashboard',
  exports: '/reports/exports-summary',
  imports: '/reports/imports-summary',
  driver: '/reports/driver-transport',
  outstanding: '/reports/outstanding',
};

export const ReportsHubScreen: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const [reportType, setReportType] = useState<ReportTab>('profit');
  const [data, setData] = useState<any>([]);
  const [chaBills, setChaBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReport = useCallback(async (quiet = false) => {
    try {
      if (!quiet) {
        setLoading(true);
        setData(reportType === 'cha' || reportType === 'outstanding' ? {} : []);
      }
      const [res, billsRes] = await Promise.all([
        api.get(REPORT_ENDPOINTS[reportType]),
        reportType === 'cha'
          ? api.get('/chas/expenses').catch(() => ({ data: { success: false, data: [] } }))
          : Promise.resolve({ data: { success: false, data: [] } }),
      ]);
      if (res.data?.success) setData(res.data.data);
      if (billsRes.data?.success) setChaBills(billsRes.data.data || []);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to generate report');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [reportType]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleShareCsv = async () => {
    const array = Array.isArray(data)
      ? data
      : data?.chaPerformance || [...(data?.receivables || []), ...(data?.payables || [])];
    if (!array || array.length === 0) {
      notify.info('No rows to export');
      return;
    }
    const keys: string[] = Array.from(new Set(array.flatMap((r: any) => Object.keys(r))));
    const csv = [
      keys.join(','),
      ...array.map((r: any) =>
        keys.map((k) => `"${String(r[k] ?? '').replaceAll('"', '""')}"`).join(','),
      ),
    ].join('\n');
    await Share.share({
      title: `Hindustan_Impex_${reportType}.csv`,
      message: csv,
    });
  };

  const fmtInr = (n: any) =>
    `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  const tabs: Array<{ id: ReportTab; label: string }> = [
    ...(isSuperAdmin ? [{ id: 'review' as ReportTab, label: 'Workflow Review' }] : []),
    { id: 'profit', label: 'Landed Cost & Profit' },
    { id: 'cha', label: 'CHA & Finance' },
    { id: 'exports', label: 'Export Summary' },
    { id: 'imports', label: 'Import Duty' },
    { id: 'driver', label: 'Driver & Bhada' },
    { id: 'outstanding', label: 'Outstanding' },
  ];

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchReport(true);
            }}
          />
        }
      >
        <ModuleHeader
          title="Reports & Business Intelligence"
          subtitle="Shipment P&L, CHA performance, duty ledger, transport & outstanding"
          icon={<BarChart3 size={18} color={COLORS.brand600} />}
          onRefresh={() => fetchReport()}
          rightExtra={
            <TouchableOpacity onPress={handleShareCsv} style={styles.csvBtn}>
              <Download size={14} color={COLORS.white} />
              <Text style={styles.csvText}>CSV</Text>
            </TouchableOpacity>
          }
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
          {tabs.map((t) => {
            const active = reportType === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setReportType(t.id)}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={COLORS.brand600} />
        ) : reportType === 'profit' ? (() => {
          const rows = Array.isArray(data) ? data : [];
          const totRev = rows.reduce((s, r) => s + Number(r.revenue_inr || 0), 0);
          const totCost = rows.reduce((s, r) => s + Number(r.totalCost || 0), 0);
          const totCharges = rows.reduce(
            (s, r) =>
              s +
              Number(r.duty_cost_inr || 0) +
              Number(r.freight_cost_inr || 0) +
              Number(r.cha_expense_inr || 0) +
              Number(r.transport_cost_inr || 0),
            0,
          );
          const totProfit = rows.reduce((s, r) => s + Number(r.profit || 0), 0);
          return (
            <View style={{ gap: 10 }}>
              <View style={styles.kpiGrid}>
                <MetricCard title="Export Revenue" value={fmtInr(totRev)} />
                <MetricCard title="Landed Cost" value={fmtInr(totCost)} />
                <MetricCard title="Duty+Frt+CHA+Bhada" value={fmtInr(totCharges)} accentColor={COLORS.accent} />
                <MetricCard title="Net Profit" value={fmtInr(totProfit)} accentColor={COLORS.emerald700} />
              </View>
              {rows.map((r: any, i: number) => (
                <View key={i} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>
                        {r.shipment_no || r.order_no || `Shipment #${i + 1}`}
                      </Text>
                      <Text style={styles.meta}>
                        {r.order_no || '—'} · {r.party_name || '—'} · {(r.direction || '').toUpperCase()}
                        {r.carrier || r.vessel_name ? ` · ${[r.carrier, r.vessel_name].filter(Boolean).join(' · ')}` : ''}
                      </Text>
                    </View>
                    {r.status ? <StatusBadge status={r.status} /> : null}
                  </View>
                  <Text style={styles.meta}>
                    Purchase: {fmtInr(r.purchase_cost_inr)} · Duty: {fmtInr(r.duty_cost_inr)} · Frt/CHA/Tr:{' '}
                    {fmtInr(Number(r.freight_cost_inr || 0) + Number(r.cha_expense_inr || 0) + Number(r.transport_cost_inr || 0))}
                  </Text>
                  <Text style={styles.meta}>
                    Rev: {fmtInr(r.revenue_inr)} · Total Cost: {r.totalCost != null ? fmtInr(r.totalCost) : 'Pending'}
                  </Text>
                  {r.review ? (
                    <Text style={[styles.meta, { color: COLORS.amber700, fontWeight: '700' }]}>
                      Note: {r.review}
                    </Text>
                  ) : (
                    <Text style={[styles.profit, { color: Number(r.profit || 0) >= 0 ? COLORS.emerald700 : COLORS.rose600 }]}>
                      Profit: {r.profit != null ? fmtInr(r.profit) : '—'}
                      {r.profitMarginPercent != null ? ` (${r.profitMarginPercent}%)` : ''}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          );
        })() : reportType === 'outstanding' ? (
          <View style={{ gap: 10 }}>
            <Text style={styles.secHeading}>Receivables ({(data?.receivables || []).length})</Text>
            {(data?.receivables || []).map((r: any, i: number) => (
              <View key={`rec-${i}`} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.title}>{r.customer_name || r.invoice_no}</Text>
                  <Text style={[styles.profit, { color: COLORS.emerald700 }]}>
                    {r.currency_code || 'INR'} {Number(r.due_amount || 0).toLocaleString('en-IN')}
                  </Text>
                </View>
                <Text style={styles.meta}>
                  Invoice: {r.invoice_no} · Total: {Number(r.total || 0).toLocaleString('en-IN')} · Paid: {Number(r.paid_amount || 0).toLocaleString('en-IN')}
                </Text>
              </View>
            ))}
            <Text style={styles.secHeading}>Payables ({(data?.payables || []).length})</Text>
            {(data?.payables || []).map((p: any, i: number) => (
              <View key={`pay-${i}`} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.title}>{p.supplier_name || p.po_no}</Text>
                  <Text style={[styles.profit, { color: COLORS.rose600 }]}>
                    {p.currency_code || 'INR'} {Number(p.due_amount || 0).toLocaleString('en-IN')}
                  </Text>
                </View>
                <Text style={styles.meta}>
                  PO: {p.po_no} · Total: {Number(p.total || 0).toLocaleString('en-IN')} · Paid: {Number(p.paid_amount || 0).toLocaleString('en-IN')}
                </Text>
              </View>
            ))}
          </View>
        ) : reportType === 'cha' ? (
          <View style={{ gap: 10 }}>
            <View style={styles.kpiGrid}>
              <MetricCard
                title="Pending Imports"
                value={data?.pendingImportClearance ?? 0}
                accentColor={COLORS.amber700}
              />
              <MetricCard
                title="Pending Exports"
                value={data?.pendingExportClearance ?? 0}
                accentColor={COLORS.accentDark}
              />
              <MetricCard
                title="Shipment Trips"
                value={`${data?.trips?.shipment_linked_trips || 0}/${data?.trips?.total_trips || 0}`}
              />
              <MetricCard
                title="Delayed Jobs"
                value={(data?.delayedJobs || []).length}
                accentColor={COLORS.rose600}
              />
            </View>
            {(data?.delayedJobs || []).length > 0 ? (
              <>
                <Text style={styles.secHeading}>Delayed Shipments ({data.delayedJobs.length})</Text>
                {data.delayedJobs.map((j: any, i: number) => (
                  <View key={`del-${i}`} style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.title}>{j.shipment_no}</Text>
                      <StatusBadge status={j.status || 'Delayed'} />
                    </View>
                    <Text style={styles.meta}>
                      {j.order_no || '—'} · {j.party_name || '—'}
                    </Text>
                  </View>
                ))}
              </>
            ) : null}
            {(data?.chaPerformance || (Array.isArray(data) ? data : [])).map((c: any, i: number) => (
              <View key={i} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{c.name || c.cha_name}</Text>
                    <Text style={styles.meta}>
                      {c.code || '—'} · Lic: {c.license_no || '—'}
                    </Text>
                  </View>
                  <Text style={[styles.profit, { color: COLORS.brand700 }]}>
                    {fmtInr(c.verified_billed)}
                  </Text>
                </View>
                <Text style={styles.meta}>
                  Imports: {c.cleared_imports ?? 0}/{c.total_imports ?? 0} cleared · Exports: {c.cleared_exports ?? 0}/{c.total_exports ?? 0} cleared
                </Text>
              </View>
            ))}
            {chaBills.length > 0 ? (
              <>
                <Text style={styles.secHeading}>CHA Expense Bills ({chaBills.length})</Text>
                {chaBills.map((b: any) => (
                  <View key={b.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.title}>{b.bill_no} · {b.cha_name}</Text>
                        <Text style={styles.meta}>{b.category} · {b.order_no || 'General'}</Text>
                      </View>
                      <StatusBadge status={b.status} />
                    </View>
                    <Text style={styles.profit}>{fmtInr(b.amount)}</Text>
                  </View>
                ))}
              </>
            ) : null}
          </View>
        ) : reportType === 'exports' ? (
          (Array.isArray(data) ? data : []).map((row: any, idx: number) => (
            <View key={idx} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.title}>{row.export_no} · {row.customer_name || 'Buyer'}</Text>
                <StatusBadge status={row.export_status || row.status} />
              </View>
              <Text style={styles.meta}>
                {row.port_loading || 'POL'} → {row.port_discharge || 'POD'} · SB: {row.sb_no || 'Not Filed'}
              </Text>
              <Text style={styles.meta}>
                FOB: {row.fob_value != null ? fmtInr(row.fob_value) : '—'} · Order: {row.so_no || '—'}
              </Text>
            </View>
          ))
        ) : reportType === 'imports' ? (
          (Array.isArray(data) ? data : []).map((row: any, idx: number) => (
            <View key={idx} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.title}>{row.import_no} · {row.supplier_name || 'Supplier'}</Text>
                <StatusBadge status={row.import_status || row.customs_status || row.status} />
              </View>
              <Text style={styles.meta}>
                PO: {row.po_no || '—'} · BoE: {row.boe_no || 'Not Filed'} · Customs: {row.customs_status || '—'}
              </Text>
              <Text style={styles.meta}>
                Assessable: {fmtInr(row.assessable_value)} · Duty: {fmtInr(row.total_duty)}
              </Text>
            </View>
          ))
        ) : reportType === 'driver' ? (
          (Array.isArray(data) ? data : []).map((row: any, idx: number) => (
            <View key={idx} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.title}>{row.trip_no} · {row.vehicle_no || 'Vehicle'}</Text>
                <StatusBadge status={row.status || row.payment_status} />
              </View>
              <Text style={styles.meta}>
                Driver: {row.driver_name || '—'} · {row.from_location || ''} → {row.to_location || ''}
              </Text>
              <Text style={styles.meta}>
                Hire: {fmtInr(row.total_hire)} · Adv: {fmtInr(row.advance_paid)} · Bal: {fmtInr(row.balance)}
              </Text>
            </View>
          ))
        ) : (
          (Array.isArray(data) ? data : []).map((row: any, idx: number) => (
            <View key={idx} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.title}>
                  {row.reference || row.module || `Issue #${idx + 1}`}
                </Text>
                {row.status ? <StatusBadge status={row.status} /> : null}
              </View>
              <Text style={styles.meta}>
                {row.issue || row.review || row.detail || row.party_name || 'Review required'}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slate50 },
  content: { padding: 12, paddingBottom: 28, gap: 10 },
  csvBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.slate800,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  csvText: { color: COLORS.white, fontSize: 11, fontWeight: '800' },
  pillsRow: { gap: 6, paddingBottom: 4 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  pillActive: { backgroundColor: COLORS.brand600, borderColor: COLORS.brand600 },
  pillText: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
  pillTextActive: { color: COLORS.white },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  secHeading: { fontSize: 13, fontWeight: '900', color: COLORS.slate900, marginTop: 4 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 4,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 14, fontWeight: '900', color: COLORS.slate900, flex: 1 },
  meta: { fontSize: 11, color: COLORS.slate600 },
  profit: { fontSize: 13, fontWeight: '900', marginTop: 2 },
});

export default ReportsHubScreen;

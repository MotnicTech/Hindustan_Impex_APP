import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Linking,
  Modal as RNModal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowRight,
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Folder,
  Globe,
  Home,
  Landmark,
  LifeBuoy,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageSquareWarning,
  Paperclip,
  Phone,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Upload,
  UserCircle,
  Wallet,
  X,
} from 'lucide-react-native';
import api, { buildAuthenticatedUrl, buildUploadUrl } from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import StatusBadge from '../../components/common/StatusBadge';
import MetricCard from '../../components/common/MetricCard';
import Modal from '../../components/common/Modal';
import { DocumentViewerModal, FileUploadWebModal } from '../../components/common/DocumentViewerModal';
import { DatePickerField, InputField, PrimaryButton, SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

type ChaNavId =
  | 'dashboard'
  | 'jobs'
  | 'imports'
  | 'exports'
  | 'queries'
  | 'documents'
  | 'expenses'
  | 'payments'
  | 'profile'
  | 'support';

type BottomTabKey = 'dashboard' | 'clearance' | 'queries' | 'billing' | 'profile';

interface ChaPortalScreenProps {
  onExitPreview?: () => void;
}

const EXPENSE_CATEGORIES = [
  'Agency Fee',
  'CFS / Port Charges',
  'Customs Examination',
  'Documentation & Stamp',
  'Transportation / Misc',
];

function fmtDate(dt: any): string {
  if (!dt) return '—';
  try {
    return new Date(dt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(dt);
  }
}

function fmtDateTime(dt: any): string {
  if (!dt) return '—';
  try {
    return new Date(dt).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(dt);
  }
}

function maskAccountNo(acc?: string | null): string {
  if (!acc) return '—';
  const s = String(acc).trim();
  if (s.length <= 4) return s;
  return `${'•'.repeat(Math.min(8, s.length - 4))}${s.slice(-4)}`;
}

function formatCurrency(val: any): string {
  const n = Number(val || 0);
  if (!Number.isFinite(n)) return '₹0';
  return `₹${n.toLocaleString('en-IN')}`;
}

export const ChaPortalScreen: React.FC<ChaPortalScreenProps> = ({ onExitPreview }) => {
  const { user, logout, isSuperAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeNav, setActiveNav] = useState<ChaNavId>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Search & filter state per workspace
  const [clearanceSearch, setClearanceSearch] = useState('');
  const [clearanceFilter, setClearanceFilter] = useState<'all' | 'pending' | 'cleared'>('all');
  const [queryFilter, setQueryFilter] = useState<'all' | 'Pending' | 'Responded' | 'Resolved'>('all');
  const [docSearch, setDocSearch] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | 'import_order' | 'export_order'>('all');

  const [data, setData] = useState<{
    chaProfile: any;
    imports: any[];
    exports: any[];
    documents: any[];
    documentTypes: any[];
    expenses: any[];
    activities: any[];
  }>({
    chaProfile: null,
    imports: [],
    exports: [],
    documents: [],
    documentTypes: [],
    expenses: [],
    activities: [],
  });

  // Job Detail Preview Modal
  const [detailJob, setDetailJob] = useState<{ type: 'Import' | 'Export'; raw: any } | null>(null);

  // Clearance Modals
  const [selectedImport, setSelectedImport] = useState<any>(null);
  const [impForm, setImpForm] = useState<Record<string, any>>({});
  const [selectedExport, setSelectedExport] = useState<any>(null);
  const [expForm, setExpForm] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  // Document Upload Modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadWebOpen, setUploadWebOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState<{
    entity_type: string;
    entity_id: string;
    document_type_id: string;
  }>({ entity_type: 'import_order', entity_id: '', document_type_id: '' });

  // Expense Modals
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseUploadOpen, setExpenseUploadOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState<Record<string, any>>({
    bill_no: '',
    category: 'Agency Fee',
    amount: '',
    bill_date: '',
    entity_type: 'import_order',
    entity_id: '',
    shipment_id: '',
    remarks: '',
  });
  const [paidPromptBill, setPaidPromptBill] = useState<any>(null);
  const [paidRefInput, setPaidRefInput] = useState('');

  // Document Viewer
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerTitle, setViewerTitle] = useState('');

  const fetchPortal = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const res = await api.get('/chas/portal/overview');
      if (res.data?.success) {
        setData(res.data.data);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load CHA Portal');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPortal();
  }, [fetchPortal]);

  // Native Android back button support inside CHA Portal
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (detailJob) {
        setDetailJob(null);
        return true;
      }
      if (activeNav !== 'dashboard') {
        setActiveNav('dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [drawerOpen, detailJob, activeNav]);

  const openUploadForOrder = (entityType = 'import_order', entityId: string | number = '') => {
    const list = entityType === 'import_order' ? data.imports : data.exports;
    const resolvedId = entityId ? String(entityId) : list[0]?.id ? String(list[0].id) : '';
    setUploadForm({
      entity_type: entityType,
      entity_id: resolvedId,
      document_type_id: data.documentTypes[0]?.id ? String(data.documentTypes[0].id) : '',
    });
    setUploadModalOpen(true);
  };

  const openExpenseForOrder = (entityType = 'import_order', entityId: string | number = '') => {
    setExpenseForm({
      bill_no: '',
      category: 'Agency Fee',
      amount: '',
      bill_date: '',
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : '',
      shipment_id: '',
      remarks: '',
    });
    setExpenseModalOpen(true);
  };

  const openImportModal = (imp: any, queryIdOverride = '') => {
    const pendingQ = (imp.queries || []).find((q: any) => q.status === 'Pending');
    setSelectedImport(imp);
    setImpForm({
      action: queryIdOverride ? 'respond' : 'file',
      boe_no: imp.boe_no || '',
      boe_date: imp.boe_date ? String(imp.boe_date).slice(0, 10) : '',
      bl_no: imp.bl_no || '',
      vessel_name: imp.vessel_name || '',
      container_no: imp.container_no || '',
      ooc_reference: imp.ooc_reference || '',
      ooc_date: imp.ooc_date ? String(imp.ooc_date).slice(0, 10) : '',
      query_id: queryIdOverride || (pendingQ?.id ? String(pendingQ.id) : ''),
      query_response: '',
    });
  };

  const handleSaveImport = async () => {
    if (!selectedImport) return;
    if (impForm.action === 'file' && (!impForm.boe_no?.trim() || !impForm.boe_date?.trim())) {
      notify.error('Bill of Entry number and filing date are required');
      return;
    }
    if (impForm.action === 'respond' && (!impForm.query_id || !impForm.query_response?.trim())) {
      notify.error('Select a query and enter your response');
      return;
    }
    if (impForm.action === 'release' && (!impForm.ooc_reference?.trim() || !impForm.ooc_date?.trim())) {
      notify.error('Out of Charge reference and release date are required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post(`/chas/portal/imports/${selectedImport.id}/update`, impForm);
      if (res.data?.success) {
        notify.success(res.data.message || 'Import clearance updated');
        setSelectedImport(null);
        setDetailJob(null);
        fetchPortal(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const openExportModal = (exp: any) => {
    setSelectedExport(exp);
    setExpForm({
      sb_no: exp.sb_no || '',
      sb_date: exp.sb_date ? String(exp.sb_date).slice(0, 10) : '',
      fob_value: exp.fob_value ?? '',
      leo_date: exp.leo_date ? String(exp.leo_date).slice(0, 10) : '',
    });
  };

  const handleSaveExport = async () => {
    if (!selectedExport) return;
    if (!expForm.sb_no?.trim() || !expForm.sb_date?.trim()) {
      notify.error('Shipping Bill number and filing date are required');
      return;
    }
    if (expForm.fob_value === '' || expForm.fob_value === null || expForm.fob_value === undefined) {
      notify.error('FOB value is required');
      return;
    }
    try {
      setSaving(true);
      const res = await api.post(`/chas/portal/exports/${selectedExport.id}/update`, expForm);
      if (res.data?.success) {
        notify.success(res.data.message || 'Export clearance updated');
        setSelectedExport(null);
        setDetailJob(null);
        fetchPortal(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const expenseLegs = useMemo(() => {
    const list = expenseForm.entity_type === 'import_order' ? data.imports : data.exports;
    return list.find((o) => String(o.id) === String(expenseForm.entity_id))?.shipments || [];
  }, [expenseForm.entity_type, expenseForm.entity_id, data.imports, data.exports]);

  const validateExpenseForm = (): boolean => {
    if (!expenseForm.bill_no?.trim() || !expenseForm.amount) {
      notify.error('Bill number and amount are required');
      return false;
    }
    if (isSuperAdmin && !data.chaProfile && !expenseForm.entity_id) {
      notify.error('Select an assigned order in All CHAs preview');
      return false;
    }
    if (expenseForm.entity_id && expenseLegs.length >= 2 && !expenseForm.shipment_id) {
      notify.error('Select the shipment for this order');
      return false;
    }
    return true;
  };

  const resetExpenseForm = () => {
    setExpenseForm({
      bill_no: '',
      category: 'Agency Fee',
      amount: '',
      bill_date: '',
      entity_type: 'import_order',
      entity_id: '',
      shipment_id: '',
      remarks: '',
    });
  };

  const handleCreateExpense = async () => {
    if (!validateExpenseForm()) return;
    try {
      setSaving(true);
      const payload = {
        ...expenseForm,
        shipment_id: expenseForm.shipment_id || (expenseLegs.length === 1 ? String(expenseLegs[0].id) : ''),
        cha_id: isSuperAdmin && data.chaProfile?.id ? data.chaProfile.id : undefined,
      };
      const res = await api.post('/chas/portal/expenses', payload);
      if (res.data?.success) {
        notify.success(res.data.message || 'CHA expense bill submitted');
        setExpenseModalOpen(false);
        resetExpenseForm();
        fetchPortal(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Failed to submit bill');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenExpenseWithAttachment = () => {
    if (!validateExpenseForm()) return;
    setExpenseModalOpen(false);
    setExpenseUploadOpen(true);
  };

  const handleVerifyExpense = async (id: number, status: string, ref?: string) => {
    try {
      const res = await api.post(`/chas/expenses/${id}/verify`, {
        status,
        payment_reference: ref || null,
      });
      if (res.data?.success) {
        notify.success(res.data.message || `Bill marked ${status}`);
        fetchPortal(true);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Verification failed');
    }
  };

  // Derived Datasets & Metrics
  const allQueries = useMemo(
    () =>
      data.imports.flatMap((imp) =>
        (imp.queries || []).map((q: any) => ({
          ...q,
          import_id: imp.id,
          import_no: imp.import_no,
          supplier_name: imp.supplier_name,
          impRef: imp,
        })),
      ),
    [data.imports],
  );

  const openQueriesCount = allQueries.filter((q) => ['Pending', 'Responded'].includes(q.status)).length;
  const pendingReplyCount = allQueries.filter((q) => q.status === 'Pending').length;

  const docOrderKeys = useMemo(
    () => new Set(data.documents.map((d) => `${d.entity_type}:${d.entity_id}`)),
    [data.documents],
  );

  const pendingDocsCount =
    data.imports.filter((i) => !docOrderKeys.has(`import_order:${i.id}`)).length +
    data.exports.filter((e) => !docOrderKeys.has(`export_order:${e.id}`)).length;

  const dutyPendingCount = data.imports.filter(
    (i) => !['Duty paid', 'Exempt', 'Out of charge'].includes(i.customs_status),
  ).length;

  const completedJobsCount =
    data.imports.filter((i) => Boolean(i.ooc_date)).length +
    data.exports.filter((e) => Boolean(e.leo_date)).length;

  const totalBilled = data.expenses.reduce((s, x) => s + Number(x.amount || 0), 0);
  const totalVerified = data.expenses
    .filter((x) => x.status === 'Verified')
    .reduce((s, x) => s + Number(x.amount || 0), 0);
  const totalPaid = data.expenses
    .filter((x) => x.status === 'Paid')
    .reduce((s, x) => s + Number(x.amount || 0), 0);
  const totalPendingVerify = data.expenses
    .filter((x) => x.status === 'Pending Verification')
    .reduce((s, x) => s + Number(x.amount || 0), 0);

  const orderLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    data.imports.forEach((i) => {
      map[`import_order:${i.id}`] = i.import_no;
    });
    data.exports.forEach((e) => {
      map[`export_order:${e.id}`] = e.export_no;
    });
    return map;
  }, [data.imports, data.exports]);

  const combinedJobs = useMemo(
    () =>
      [
        ...data.imports.map((i) => ({
          uid: `imp-${i.id}`,
          id: i.id,
          type: 'Import' as const,
          jobNo: i.import_no,
          party: i.supplier_name,
          chaName: i.cha_name,
          filingRef: i.boe_no ? `BoE: ${i.boe_no}` : 'BoE Pending',
          shipmentRef: (i.shipments || []).map((s: any) => s.shipment_no).join(', '),
          port: `${i.port_loading_name || 'POL'} → ${i.port_discharge_name || 'POD'}`,
          status: i.customs_status || i.status || 'Not filed',
          isCleared: Boolean(i.ooc_date || i.closed_at),
          updatedAt: i.updated_at || i.created_at,
          raw: i,
        })),
        ...data.exports.map((e) => ({
          uid: `exp-${e.id}`,
          id: e.id,
          type: 'Export' as const,
          jobNo: e.export_no,
          party: e.customer_name,
          chaName: e.cha_name,
          filingRef: e.sb_no ? `SB: ${e.sb_no}` : 'SB Pending',
          shipmentRef: (e.shipments || []).map((s: any) => s.shipment_no).join(', '),
          port: `${e.port_loading_name || 'POL'} → ${e.port_discharge_name || e.final_destination || 'POD'}`,
          status: e.sb_status || 'Not filed',
          isCleared: Boolean(e.leo_date || e.closed_at),
          updatedAt: e.updated_at || e.created_at,
          raw: e,
        })),
      ].sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()),
    [data.imports, data.exports],
  );

  // Filtered Lists
  const filteredJobs = useMemo(() => {
    const q = clearanceSearch.trim().toLowerCase();
    return combinedJobs.filter((j) => {
      if (clearanceFilter === 'pending' && j.isCleared) return false;
      if (clearanceFilter === 'cleared' && !j.isCleared) return false;
      if (!q) return true;
      return (
        j.jobNo?.toLowerCase().includes(q) ||
        j.party?.toLowerCase().includes(q) ||
        j.chaName?.toLowerCase().includes(q) ||
        j.port?.toLowerCase().includes(q) ||
        j.shipmentRef?.toLowerCase().includes(q) ||
        j.raw?.boe_no?.toLowerCase().includes(q) ||
        j.raw?.sb_no?.toLowerCase().includes(q)
      );
    });
  }, [combinedJobs, clearanceSearch, clearanceFilter]);

  const filteredImports = useMemo(() => {
    const q = clearanceSearch.trim().toLowerCase();
    return data.imports.filter((imp) => {
      const cleared = Boolean(imp.ooc_date || imp.closed_at);
      if (clearanceFilter === 'pending' && cleared) return false;
      if (clearanceFilter === 'cleared' && !cleared) return false;
      if (!q) return true;
      return (
        imp.import_no?.toLowerCase().includes(q) ||
        imp.supplier_name?.toLowerCase().includes(q) ||
        imp.cha_name?.toLowerCase().includes(q) ||
        imp.boe_no?.toLowerCase().includes(q) ||
        imp.bl_no?.toLowerCase().includes(q) ||
        imp.container_no?.toLowerCase().includes(q)
      );
    });
  }, [data.imports, clearanceSearch, clearanceFilter]);

  const filteredExports = useMemo(() => {
    const q = clearanceSearch.trim().toLowerCase();
    return data.exports.filter((exp) => {
      const cleared = Boolean(exp.leo_date || exp.closed_at);
      if (clearanceFilter === 'pending' && cleared) return false;
      if (clearanceFilter === 'cleared' && !cleared) return false;
      if (!q) return true;
      return (
        exp.export_no?.toLowerCase().includes(q) ||
        exp.customer_name?.toLowerCase().includes(q) ||
        exp.cha_name?.toLowerCase().includes(q) ||
        exp.sb_no?.toLowerCase().includes(q) ||
        exp.so_no?.toLowerCase().includes(q)
      );
    });
  }, [data.exports, clearanceSearch, clearanceFilter]);

  const filteredQueries = useMemo(() => {
    return allQueries.filter((q) => (queryFilter === 'all' ? true : q.status === queryFilter));
  }, [allQueries, queryFilter]);

  const filteredDocuments = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return data.documents.filter((d) => {
      if (docTypeFilter !== 'all' && d.entity_type !== docTypeFilter) return false;
      if (!q) return true;
      const orderNo = orderLabelMap[`${d.entity_type}:${d.entity_id}`] || '';
      return (
        d.title?.toLowerCase().includes(q) ||
        d.file_name?.toLowerCase().includes(q) ||
        d.document_type_name?.toLowerCase().includes(q) ||
        orderNo.toLowerCase().includes(q)
      );
    });
  }, [data.documents, docSearch, docTypeFilter, orderLabelMap]);

  const detailOrderDocs = useMemo(() => {
    if (!detailJob) return [];
    const targetType = detailJob.type === 'Import' ? 'import_order' : 'export_order';
    return data.documents.filter(
      (d) => d.entity_type === targetType && Number(d.entity_id) === Number(detailJob.raw.id),
    );
  }, [detailJob, data.documents]);

  const activeBottomTab: BottomTabKey = useMemo(() => {
    if (activeNav === 'dashboard') return 'dashboard';
    if (['jobs', 'imports', 'exports'].includes(activeNav)) return 'clearance';
    if (activeNav === 'queries') return 'queries';
    if (['expenses', 'payments'].includes(activeNav)) return 'billing';
    if (activeNav === 'profile') return 'profile';
    return 'dashboard';
  }, [activeNav]);

  const pageTitleMap: Record<ChaNavId, string> = {
    dashboard: 'CHA Overview',
    jobs: 'Assigned Jobs',
    imports: 'Import Clearance',
    exports: 'Export Clearance',
    queries: 'Customs Queries',
    documents: 'Customs Documents',
    expenses: 'Expense Bills',
    payments: 'Payment Ledger',
    profile: 'CHA Firm Profile',
    support: 'Operations Support',
  };

  const drawerSections: Array<{
    title: string;
    items: Array<{ id: ChaNavId; label: string; icon: React.ComponentType<any>; badge?: number; alert?: boolean }>;
  }> = [
    {
      title: 'Workspace',
      items: [
        { id: 'dashboard', label: 'Home Overview', icon: Home },
        { id: 'jobs', label: 'All Assigned Jobs', icon: Briefcase, badge: combinedJobs.length },
        { id: 'imports', label: 'Import Clearance (BoE)', icon: Anchor, badge: data.imports.length },
        { id: 'exports', label: 'Export Clearance (SB)', icon: Globe, badge: data.exports.length },
        {
          id: 'queries',
          label: 'Customs Queries',
          icon: MessageSquareWarning,
          badge: openQueriesCount,
          alert: openQueriesCount > 0,
        },
        { id: 'documents', label: 'Documents Vault', icon: Folder, badge: data.documents.length },
      ],
    },
    {
      title: 'Finance & Account',
      items: [
        { id: 'expenses', label: 'Expenses & Bills', icon: Receipt, badge: data.expenses.length },
        { id: 'payments', label: 'Payment Status', icon: CreditCard },
        { id: 'profile', label: 'My CHA Profile', icon: UserCircle },
        { id: 'support', label: 'Operations Support', icon: LifeBuoy },
      ],
    },
  ];

  const renderImportCard = (imp: any) => {
    const pendingQueries = (imp.queries || []).filter((q: any) => q.status === 'Pending');
    const isLocked = Boolean(imp.ooc_date || imp.closed_at);
    return (
      <TouchableOpacity
        key={`imp-${imp.id}`}
        activeOpacity={0.85}
        onPress={() => setDetailJob({ type: 'Import', raw: imp })}
        style={styles.appCard}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.orderIdRow}>
            <View style={[styles.typeBadge, styles.importBadge]}>
              <Anchor size={11} color={COLORS.brand700} />
              <Text style={styles.importBadgeText}>IMPORT</Text>
            </View>
            <Text style={styles.orderNo}>{imp.import_no}</Text>
          </View>
          <StatusBadge status={imp.customs_status || imp.status} />
        </View>

        <View style={styles.partyLineRow}>
          <Text style={styles.partyTitle} numberOfLines={1}>
            {imp.supplier_name || 'Supplier'}
          </Text>
          {!data.chaProfile && imp.cha_name ? (
            <View style={styles.chaOwnerPill}>
              <Text style={styles.chaOwnerText} numberOfLines={1}>
                {imp.cha_name}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.routeStrip}>
          <MapPin size={12} color={COLORS.accent} />
          <Text style={styles.routeText} numberOfLines={1}>
            {imp.port_loading_name || 'POL'} → {imp.port_discharge_name || 'POD'}
          </Text>
          {imp.eta ? <Text style={styles.shipTag}>ETA {fmtDate(imp.eta)}</Text> : null}
        </View>

        {/* Clean 2x2 Key-Value Data Grid */}
        <View style={styles.dataGrid2x2}>
          <View style={styles.dataCell}>
            <Text style={styles.dataCellLabel}>Bill of Entry</Text>
            <Text style={styles.dataCellVal}>
              {imp.boe_no ? `${imp.boe_no}${imp.boe_date ? ` · ${fmtDate(imp.boe_date)}` : ''}` : 'Not Filed'}
            </Text>
          </View>
          <View style={styles.dataCell}>
            <Text style={styles.dataCellLabel}>Total Customs Duty</Text>
            <Text style={styles.dataCellVal}>
              {imp.total_duty ? formatCurrency(imp.total_duty) : '—'}
            </Text>
          </View>
          <View style={styles.dataCell}>
            <Text style={styles.dataCellLabel}>Duty / Challan Status</Text>
            <Text style={styles.dataCellVal}>
              {imp.duty_status || 'Unassessed'}{imp.challan_no ? ` (${imp.challan_no})` : ''}
            </Text>
          </View>
          <View style={styles.dataCell}>
            <Text style={styles.dataCellLabel}>B/L & Container</Text>
            <Text style={styles.dataCellVal} numberOfLines={1}>
              {imp.bl_no || 'No BL'} · {imp.container_no || 'No Cntr'}
            </Text>
          </View>
        </View>

        {(imp.shipments || []).length > 0 ? (
          <View style={styles.chipMetaRow}>
            <Text style={styles.subMetaLabel}>Shipments:</Text>
            <Text style={styles.shipTag}>
              {imp.shipments.map((s: any) => s.shipment_no).join(', ')}
            </Text>
          </View>
        ) : null}

        {pendingQueries.length > 0 ? (
          <TouchableOpacity
            onPress={() => openImportModal(imp, String(pendingQueries[0].id))}
            style={styles.inlineAlertBtn}
          >
            <AlertTriangle size={13} color={COLORS.amber700} />
            <Text style={styles.inlineAlertText} numberOfLines={1}>
              {pendingQueries.length} Pending Customs Query — Tap to respond
            </Text>
            <ChevronRight size={14} color={COLORS.amber700} />
          </TouchableOpacity>
        ) : null}

        <View style={styles.cardActions}>
          <TouchableOpacity
            onPress={() => setDetailJob({ type: 'Import', raw: imp })}
            style={styles.secondaryCardBtn}
          >
            <Eye size={14} color={COLORS.brand700} />
            <Text style={styles.secondaryCardBtnText}>Details</Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={isLocked}
            onPress={() => openImportModal(imp)}
            style={[styles.primaryCardBtn, isLocked && styles.btnDisabled]}
          >
            <FileCheck2 size={14} color={COLORS.white} />
            <Text style={styles.primaryCardBtnText}>
              {isLocked ? 'OOC Cleared' : 'Update BoE'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => openUploadForOrder('import_order', imp.id)}
            style={styles.iconActionBtn}
            accessibilityLabel="Upload import document"
          >
            <Upload size={15} color={COLORS.brand700} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const renderExportCard = (exp: any) => {
    const isLocked = Boolean(exp.closed_at);
    return (
      <TouchableOpacity
        key={`exp-${exp.id}`}
        activeOpacity={0.85}
        onPress={() => setDetailJob({ type: 'Export', raw: exp })}
        style={styles.appCard}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.orderIdRow}>
            <View style={[styles.typeBadge, styles.exportBadge]}>
              <Globe size={11} color={COLORS.emerald700} />
              <Text style={styles.exportBadgeText}>EXPORT</Text>
            </View>
            <Text style={styles.orderNo}>{exp.export_no}</Text>
          </View>
          <StatusBadge status={exp.sb_status || 'Not filed'} />
        </View>

        <View style={styles.partyLineRow}>
          <Text style={styles.partyTitle} numberOfLines={1}>
            {exp.customer_name || 'Buyer'}
          </Text>
          {!data.chaProfile && exp.cha_name ? (
            <View style={styles.chaOwnerPill}>
              <Text style={styles.chaOwnerText} numberOfLines={1}>
                {exp.cha_name}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.routeStrip}>
          <MapPin size={12} color={COLORS.emerald600} />
          <Text style={styles.routeText} numberOfLines={1}>
            {exp.port_loading_name || 'POL'} → {exp.port_discharge_name || exp.final_destination || 'POD'}
          </Text>
          {exp.so_no ? <Text style={styles.shipTag}>SO: {exp.so_no}</Text> : null}
        </View>

        {/* Clean 2x2 Key-Value Data Grid */}
        <View style={styles.dataGrid2x2}>
          <View style={styles.dataCell}>
            <Text style={styles.dataCellLabel}>Shipping Bill</Text>
            <Text style={styles.dataCellVal}>
              {exp.sb_no ? `${exp.sb_no}${exp.sb_date ? ` · ${fmtDate(exp.sb_date)}` : ''}` : 'Not Filed'}
            </Text>
          </View>
          <View style={styles.dataCell}>
            <Text style={styles.dataCellLabel}>FOB Value</Text>
            <Text style={styles.dataCellVal}>
              {exp.fob_value ? Number(exp.fob_value).toLocaleString('en-IN') : '—'}
            </Text>
          </View>
          <View style={styles.dataCell}>
            <Text style={styles.dataCellLabel}>LEO Clearance Date</Text>
            <Text style={styles.dataCellVal}>
              {exp.leo_date ? fmtDate(exp.leo_date) : 'Pending LEO'}
            </Text>
          </View>
          <View style={styles.dataCell}>
            <Text style={styles.dataCellLabel}>Cargo / HS Code</Text>
            <Text style={styles.dataCellVal} numberOfLines={1}>
              {exp.si_hs_code || exp.container_summary || '—'}
            </Text>
          </View>
        </View>

        {(exp.shipments || []).length > 0 ? (
          <View style={styles.chipMetaRow}>
            <Text style={styles.subMetaLabel}>Shipments:</Text>
            <Text style={styles.shipTag}>
              {exp.shipments.map((s: any) => s.shipment_no).join(', ')}
            </Text>
          </View>
        ) : null}

        <View style={styles.cardActions}>
          <TouchableOpacity
            onPress={() => setDetailJob({ type: 'Export', raw: exp })}
            style={styles.secondaryCardBtn}
          >
            <Eye size={14} color={COLORS.brand700} />
            <Text style={styles.secondaryCardBtnText}>Details</Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={isLocked}
            onPress={() => openExportModal(exp)}
            style={[styles.primaryCardBtn, isLocked && styles.btnDisabled]}
          >
            <FileCheck2 size={14} color={COLORS.white} />
            <Text style={styles.primaryCardBtnText}>
              {isLocked ? 'Order Closed' : 'Update SB / LEO'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => openUploadForOrder('export_order', exp.id)}
            style={styles.iconActionBtn}
            accessibilityLabel="Upload export document"
          >
            <Upload size={15} color={COLORS.brand700} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      {/* App Header: Logo on Left, Actions + Hamburger + Copper Avatar on Right */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => setActiveNav('dashboard')}
          style={styles.headerBrand}
          activeOpacity={0.8}
        >
          <Image
            source={require('../../assets/h-logo.png')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <View style={styles.headerCenter}>
            <Text style={styles.headerKicker} numberOfLines={1}>
              CHA PORTAL
            </Text>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {pageTitleMap[activeNav]}
            </Text>
          </View>
        </TouchableOpacity>

        {isSuperAdmin && onExitPreview ? (
          <TouchableOpacity onPress={onExitPreview} style={styles.exitPreviewBtn}>
            <ArrowLeft size={13} color={COLORS.slate700} />
            <Text style={styles.exitPreviewText}>Admin</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          onPress={() => setActiveNav('queries')}
          style={styles.iconHeaderBtn}
          accessibilityLabel="Open customs queries"
        >
          <Bell size={18} color={openQueriesCount > 0 ? COLORS.accent : COLORS.slate700} />
          {openQueriesCount > 0 ? (
            <View style={styles.headerBadgeDot}>
              <Text style={styles.headerBadgeDotText}>
                {openQueriesCount > 9 ? '9+' : openQueriesCount}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setDrawerOpen(true)}
          style={styles.iconHeaderBtn}
          accessibilityLabel="Open CHA navigation menu"
        >
          <Menu size={19} color={COLORS.slate800} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveNav('profile')}
          style={styles.headerAvatar}
          accessibilityLabel="Open CHA Profile"
        >
          <Text style={styles.headerAvatarText}>
            {(data.chaProfile?.name || user?.name || 'C').charAt(0).toUpperCase()}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Scrollable Content (pull down to refresh) */}
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchPortal(true);
            }}
          />
        }
      >
        {loading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.loaderText}>Loading CHA workspace...</Text>
          </View>
        ) : activeNav === 'dashboard' ? (
          <>
            {/* Crisp White & Copper-Accented CHA Identity Card (No Refresh Button) */}
            <View style={styles.heroWhiteCard}>
              <View style={styles.heroAccentStripe} />
              <View style={styles.heroBody}>
                <View style={styles.heroTopRow}>
                  <View style={styles.flexOne}>
                    <View style={styles.heroTagRow}>
                      <ShieldCheck size={13} color={COLORS.accent} />
                      <Text style={styles.heroTag}>
                        {data.chaProfile ? 'LICENSED CUSTOMS BROKER' : 'ADMIN PREVIEW · ALL CHAS'}
                      </Text>
                    </View>
                    <Text style={styles.heroFirmName} numberOfLines={1}>
                      {data.chaProfile?.name || 'All CHA Firms Overview'}
                    </Text>
                    <Text style={styles.heroSub} numberOfLines={1}>
                      {data.chaProfile
                        ? `CBIC Lic: ${data.chaProfile.license_no || '—'} · ICEGATE: ${data.chaProfile.icegate_id || '—'}`
                        : `Previewing ${combinedJobs.length} assigned customs jobs across brokers`}
                    </Text>
                  </View>
                  <StatusBadge status={data.chaProfile?.status || 'Active'} />
                </View>

                <View style={styles.heroStatBar}>
                  <TouchableOpacity
                    onPress={() => setActiveNav('jobs')}
                    style={styles.heroStatItem}
                  >
                    <Text style={styles.heroStatVal}>{combinedJobs.length}</Text>
                    <Text style={styles.heroStatLbl}>Total Jobs</Text>
                  </TouchableOpacity>
                  <View style={styles.heroStatDivider} />
                  <TouchableOpacity
                    onPress={() => setActiveNav('queries')}
                    style={styles.heroStatItem}
                  >
                    <Text
                      style={[
                        styles.heroStatVal,
                        openQueriesCount > 0 && { color: COLORS.amber600 },
                      ]}
                    >
                      {openQueriesCount}
                    </Text>
                    <Text style={styles.heroStatLbl}>Open Queries</Text>
                  </TouchableOpacity>
                  <View style={styles.heroStatDivider} />
                  <TouchableOpacity
                    onPress={() => setActiveNav('jobs')}
                    style={styles.heroStatItem}
                  >
                    <Text style={[styles.heroStatVal, { color: COLORS.emerald700 }]}>
                      {completedJobsCount}
                    </Text>
                    <Text style={styles.heroStatLbl}>Cleared</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Quick App Actions */}
            <View style={styles.quickActionsGrid}>
              <TouchableOpacity
                onPress={() => setActiveNav('imports')}
                style={styles.quickTile}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: COLORS.accentSoft }]}>
                  <Anchor size={18} color={COLORS.accent} />
                </View>
                <Text style={styles.quickTileLabel}>Imports</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setActiveNav('exports')}
                style={styles.quickTile}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: COLORS.emerald50 }]}>
                  <Globe size={18} color={COLORS.emerald700} />
                </View>
                <Text style={styles.quickTileLabel}>Exports</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => openUploadForOrder('import_order', data.imports[0]?.id || '')}
                style={styles.quickTile}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: COLORS.slate100 }]}>
                  <Upload size={18} color={COLORS.brand600} />
                </View>
                <Text style={styles.quickTileLabel}>Upload Doc</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setExpenseModalOpen(true)}
                style={styles.quickTile}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: COLORS.amber50 }]}>
                  <Receipt size={18} color={COLORS.amber700} />
                </View>
                <Text style={styles.quickTileLabel}>Submit Bill</Text>
              </TouchableOpacity>
            </View>

            {/* Action Required Alerts */}
            {(pendingReplyCount > 0 || pendingDocsCount > 0 || dutyPendingCount > 0) ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>Attention Required</Text>
                {pendingReplyCount > 0 ? (
                  <TouchableOpacity
                    onPress={() => setActiveNav('queries')}
                    style={[styles.alertCard, { backgroundColor: COLORS.amber50, borderColor: COLORS.amber200 }]}
                  >
                    <View style={[styles.alertIconBox, { backgroundColor: COLORS.amber100 }]}>
                      <MessageSquareWarning size={16} color={COLORS.amber700} />
                    </View>
                    <View style={styles.flexOne}>
                      <Text style={[styles.alertTitle, { color: COLORS.amber800 }]}>
                        {pendingReplyCount} Pending Customs {pendingReplyCount === 1 ? 'Query' : 'Queries'}
                      </Text>
                      <Text style={[styles.alertSub, { color: COLORS.amber700 }]}>
                        Tap to view and submit technical response
                      </Text>
                    </View>
                    <ChevronRight size={16} color={COLORS.amber700} />
                  </TouchableOpacity>
                ) : null}

                {pendingDocsCount > 0 ? (
                  <TouchableOpacity
                    onPress={() => setActiveNav('documents')}
                    style={[styles.alertCard, { backgroundColor: COLORS.rose50, borderColor: COLORS.rose200 }]}
                  >
                    <View style={[styles.alertIconBox, { backgroundColor: COLORS.rose100 }]}>
                      <Folder size={16} color={COLORS.rose700} />
                    </View>
                    <View style={styles.flexOne}>
                      <Text style={[styles.alertTitle, { color: COLORS.rose700 }]}>
                        {pendingDocsCount} Jobs Missing Customs Copies
                      </Text>
                      <Text style={[styles.alertSub, { color: COLORS.rose600 }]}>
                        Upload BoE / Shipping Bill / OOC / LEO
                      </Text>
                    </View>
                    <ChevronRight size={16} color={COLORS.rose600} />
                  </TouchableOpacity>
                ) : null}

                {dutyPendingCount > 0 ? (
                  <TouchableOpacity
                    onPress={() => setActiveNav('imports')}
                    style={[styles.alertCard, { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accentBorder }]}
                  >
                    <View style={[styles.alertIconBox, { backgroundColor: COLORS.white }]}>
                      <Anchor size={16} color={COLORS.accent} />
                    </View>
                    <View style={styles.flexOne}>
                      <Text style={[styles.alertTitle, { color: COLORS.slate900 }]}>
                        {dutyPendingCount} Imports Awaiting Duty / OOC
                      </Text>
                      <Text style={[styles.alertSub, { color: COLORS.slate600 }]}>
                        Review BoE assessment & release status
                      </Text>
                    </View>
                    <ChevronRight size={16} color={COLORS.accent} />
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {/* KPI Summary Grid */}
            <View style={styles.kpiGrid}>
              <MetricCard
                title="Imports"
                value={data.imports.length}
                subtitle="BoE Filings"
                icon={<Anchor size={14} color={COLORS.brand600} />}
                onPress={() => setActiveNav('imports')}
              />
              <MetricCard
                title="Exports"
                value={data.exports.length}
                subtitle="Shipping Bills"
                accentColor={COLORS.accentDark}
                icon={<Globe size={14} color={COLORS.accent} />}
                onPress={() => setActiveNav('exports')}
              />
              <MetricCard
                title="Pending Verify"
                value={formatCurrency(totalPendingVerify)}
                subtitle="Expense Bills"
                accentColor={COLORS.amber700}
                icon={<Receipt size={14} color={COLORS.amber600} />}
                onPress={() => setActiveNav('expenses')}
              />
              <MetricCard
                title="Paid Settled"
                value={formatCurrency(totalPaid)}
                subtitle={`Payable ${formatCurrency(totalVerified)}`}
                accentColor={COLORS.emerald700}
                icon={<Wallet size={14} color={COLORS.emerald600} />}
                onPress={() => setActiveNav('payments')}
              />
            </View>

            {/* Recent Assigned Jobs (Tap to view full preview) */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionCardTitle}>Recent Assigned Jobs</Text>
                <TouchableOpacity onPress={() => setActiveNav('jobs')} style={styles.seeAllBtn}>
                  <Text style={styles.seeAllText}>View All</Text>
                  <ArrowRight size={13} color={COLORS.accent} />
                </TouchableOpacity>
              </View>

              {combinedJobs.length === 0 ? (
                <Text style={styles.emptyText}>No jobs assigned to this CHA account yet.</Text>
              ) : (
                combinedJobs.slice(0, 6).map((job) => (
                  <TouchableOpacity
                    key={job.uid}
                    onPress={() => setDetailJob({ type: job.type, raw: job.raw })}
                    style={styles.recentJobRow}
                  >
                    <View
                      style={[
                        styles.recentTypeDot,
                        { backgroundColor: job.type === 'Import' ? COLORS.brand600 : COLORS.emerald600 },
                      ]}
                    />
                    <View style={styles.flexOne}>
                      <View style={styles.recentJobTop}>
                        <Text style={styles.recentJobNo}>{job.jobNo}</Text>
                        <Text style={styles.recentJobType}>{job.type}</Text>
                        <Text style={styles.recentFilingRef} numberOfLines={1}>
                          {job.filingRef}
                        </Text>
                      </View>
                      <Text style={styles.recentJobMeta} numberOfLines={1}>
                        {job.party || 'Party'} · {job.port}
                      </Text>
                    </View>
                    <StatusBadge status={job.status} />
                  </TouchableOpacity>
                ))
              )}
            </View>

            {/* Activity Timeline */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.rowCenterGap6}>
                  <Clock size={15} color={COLORS.accent} />
                  <Text style={styles.sectionCardTitle}>Recent Activity</Text>
                </View>
                <Text style={styles.countMeta}>{data.activities.length} logs</Text>
              </View>
              {data.activities.length === 0 ? (
                <Text style={styles.emptyText}>No recent activity logged yet.</Text>
              ) : (
                data.activities.slice(0, 8).map((act) => (
                  <View key={act.id} style={styles.timelineRow}>
                    <View style={styles.timelineDot} />
                    <View style={styles.flexOne}>
                      <Text style={styles.timelineText}>{act.details || act.action}</Text>
                      <Text style={styles.timelineMeta}>
                        {act.actor_name || 'System'} · {fmtDateTime(act.created_at)}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        ) : activeNav === 'jobs' || activeNav === 'imports' || activeNav === 'exports' ? (
          <>
            {/* Segmented Switch: All Jobs | Imports | Exports */}
            <View style={styles.segmentBar}>
              {(
                [
                  { id: 'jobs', label: `All (${combinedJobs.length})` },
                  { id: 'imports', label: `Imports (${data.imports.length})` },
                  { id: 'exports', label: `Exports (${data.exports.length})` },
                ] as Array<{ id: ChaNavId; label: string }>
              ).map((seg) => {
                const active = activeNav === seg.id;
                return (
                  <TouchableOpacity
                    key={seg.id}
                    onPress={() => setActiveNav(seg.id)}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {seg.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Search & Status Pills */}
            <View style={styles.searchBar}>
              <Search size={15} color={COLORS.slate400} />
              <TextInput
                value={clearanceSearch}
                onChangeText={setClearanceSearch}
                placeholder="Search order no, party, CHA, BoE/SB, container..."
                placeholderTextColor={COLORS.slate400}
                style={styles.searchInput}
              />
              {clearanceSearch ? (
                <TouchableOpacity onPress={() => setClearanceSearch('')}>
                  <X size={15} color={COLORS.slate400} />
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.filterPillsRow}>
              {(
                [
                  { id: 'all', label: 'All Status' },
                  { id: 'pending', label: 'In Progress' },
                  { id: 'cleared', label: 'OOC / LEO Cleared' },
                ] as const
              ).map((f) => {
                const active = clearanceFilter === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    onPress={() => setClearanceFilter(f.id)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {activeNav === 'jobs' ? (
              filteredJobs.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Briefcase size={24} color={COLORS.slate300} />
                  <Text style={styles.emptyText}>No matching assigned jobs.</Text>
                </View>
              ) : (
                filteredJobs.map((job) =>
                  job.type === 'Import' ? renderImportCard(job.raw) : renderExportCard(job.raw),
                )
              )
            ) : activeNav === 'imports' ? (
              filteredImports.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Anchor size={24} color={COLORS.slate300} />
                  <Text style={styles.emptyText}>No matching import orders.</Text>
                </View>
              ) : (
                filteredImports.map(renderImportCard)
              )
            ) : filteredExports.length === 0 ? (
              <View style={styles.emptyCard}>
                <Globe size={24} color={COLORS.slate300} />
                <Text style={styles.emptyText}>No matching export orders.</Text>
              </View>
            ) : (
              filteredExports.map(renderExportCard)
            )}
          </>
        ) : activeNav === 'queries' ? (
          <>
            <View style={styles.filterPillsRow}>
              {(['all', 'Pending', 'Responded', 'Resolved'] as const).map((st) => {
                const active = queryFilter === st;
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setQueryFilter(st)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {st === 'all' ? `All (${allQueries.length})` : st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {filteredQueries.length === 0 ? (
              <View style={styles.emptyCard}>
                <CheckCircle2 size={26} color={COLORS.emerald600} />
                <Text style={styles.emptyText}>No customs queries in this category.</Text>
              </View>
            ) : (
              filteredQueries.map((q: any) => (
                <View key={q.id} style={styles.appCard}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.flexOne}>
                      <Text style={styles.orderNo}>{q.import_no}</Text>
                      <Text style={styles.subMeta}>
                        {q.supplier_name} · Raised {fmtDate(q.raised_on)}
                      </Text>
                    </View>
                    <StatusBadge status={q.status} />
                  </View>

                  <View style={styles.queryBox}>
                    <Text style={styles.queryBoxLabel}>CUSTOMS QUERY</Text>
                    <Text style={styles.queryBoxBody}>{q.query_text}</Text>
                  </View>

                  {q.response_text ? (
                    <View style={styles.responseBox}>
                      <Text style={styles.responseBoxLabel}>CHA TECHNICAL RESPONSE</Text>
                      <Text style={styles.queryBoxBody}>{q.response_text}</Text>
                    </View>
                  ) : null}

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      onPress={() => setDetailJob({ type: 'Import', raw: q.impRef })}
                      style={styles.secondaryCardBtn}
                    >
                      <Eye size={14} color={COLORS.brand700} />
                      <Text style={styles.secondaryCardBtnText}>View Order</Text>
                    </TouchableOpacity>
                    {q.status === 'Pending' ? (
                      <TouchableOpacity
                        onPress={() => openImportModal(q.impRef, String(q.id))}
                        style={styles.primaryCardBtn}
                      >
                        <MessageSquareWarning size={14} color={COLORS.white} />
                        <Text style={styles.primaryCardBtnText}>Respond Now</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </>
        ) : activeNav === 'documents' ? (
          <>
            <PrimaryButton
              title="Upload Customs Document (BoE / SB / OOC / LEO)"
              icon={<Upload size={15} color={COLORS.white} />}
              onPress={() => openUploadForOrder('import_order', data.imports[0]?.id || '')}
            />

            <View style={styles.searchBar}>
              <Search size={15} color={COLORS.slate400} />
              <TextInput
                value={docSearch}
                onChangeText={setDocSearch}
                placeholder="Search document name, type, order no..."
                placeholderTextColor={COLORS.slate400}
                style={styles.searchInput}
              />
            </View>

            <View style={styles.filterPillsRow}>
              {(
                [
                  { id: 'all', label: `All (${data.documents.length})` },
                  { id: 'import_order', label: 'Import Docs' },
                  { id: 'export_order', label: 'Export Docs' },
                ] as const
              ).map((f) => {
                const active = docTypeFilter === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    onPress={() => setDocTypeFilter(f.id)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {filteredDocuments.length === 0 ? (
              <View style={styles.emptyCard}>
                <Folder size={26} color={COLORS.slate300} />
                <Text style={styles.emptyText}>No customs documents found.</Text>
              </View>
            ) : (
              filteredDocuments.map((doc) => {
                const orderNo =
                  orderLabelMap[`${doc.entity_type}:${doc.entity_id}`] ||
                  `${doc.entity_type} #${doc.entity_id}`;
                return (
                  <View key={doc.id} style={styles.appCard}>
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.docIconWrap}>
                        <FileText size={18} color={COLORS.accent} />
                      </View>
                      <View style={styles.flexOne}>
                        <Text style={styles.partyTitle} numberOfLines={1}>
                          {doc.title || doc.file_name}
                        </Text>
                        <Text style={styles.subMeta}>
                          {orderNo} · {doc.document_type_name || 'Customs Document'}
                        </Text>
                        <Text style={styles.subMeta}>
                          By {doc.uploaded_by_name || 'System'} · {fmtDate(doc.uploaded_at)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setViewerTitle(doc.title || doc.file_name);
                          setViewerUrl(buildAuthenticatedUrl(`/documents/${doc.id}/download`));
                        }}
                        style={styles.viewDocBtn}
                      >
                        <Download size={14} color={COLORS.brand700} />
                        <Text style={styles.viewDocText}>View</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        ) : activeNav === 'expenses' || activeNav === 'payments' ? (
          <>
            {/* Segmented Billing Toggle */}
            <View style={styles.segmentBar}>
              <TouchableOpacity
                onPress={() => setActiveNav('expenses')}
                style={[styles.segmentBtn, activeNav === 'expenses' && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, activeNav === 'expenses' && styles.segmentTextActive]}>
                  Expense Bills ({data.expenses.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveNav('payments')}
                style={[styles.segmentBtn, activeNav === 'payments' && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, activeNav === 'payments' && styles.segmentTextActive]}>
                  Payment Ledger
                </Text>
              </TouchableOpacity>
            </View>

            {/* Clean White Financial Summary Card */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.rowCenterGap6}>
                  <Wallet size={16} color={COLORS.accent} />
                  <Text style={styles.sectionCardTitle}>Billing & Payment Summary</Text>
                </View>
                <Text style={styles.walletTotalWhite}>{formatCurrency(totalBilled)}</Text>
              </View>
              <View style={styles.dataGrid2x2}>
                <View style={[styles.dataCell, styles.cellAmber]}>
                  <Text style={styles.dataCellLabel}>Pending Verification</Text>
                  <Text style={[styles.dataCellVal, { color: COLORS.amber700 }]}>
                    {formatCurrency(totalPendingVerify)}
                  </Text>
                </View>
                <View style={[styles.dataCell, styles.cellCopper]}>
                  <Text style={styles.dataCellLabel}>Verified Payable</Text>
                  <Text style={[styles.dataCellVal, { color: COLORS.accentDark }]}>
                    {formatCurrency(totalVerified)}
                  </Text>
                </View>
                <View style={[styles.dataCell, styles.cellEmerald]}>
                  <Text style={styles.dataCellLabel}>Total Paid</Text>
                  <Text style={[styles.dataCellVal, { color: COLORS.emerald700 }]}>
                    {formatCurrency(totalPaid)}
                  </Text>
                </View>
                <View style={styles.dataCell}>
                  <Text style={styles.dataCellLabel}>Total Bills</Text>
                  <Text style={styles.dataCellVal}>{data.expenses.length} bills</Text>
                </View>
              </View>
            </View>

            {activeNav === 'expenses' ? (
              <PrimaryButton
                title="Submit New CHA Expense Bill"
                icon={<Plus size={15} color={COLORS.white} />}
                onPress={() => openExpenseForOrder('import_order', '')}
              />
            ) : null}

            {data.expenses.length === 0 ? (
              <View style={styles.emptyCard}>
                <Receipt size={26} color={COLORS.slate300} />
                <Text style={styles.emptyText}>No CHA expense bills submitted yet.</Text>
              </View>
            ) : (
              data.expenses.map((ex) => (
                <View key={ex.id} style={styles.appCard}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.flexOne}>
                      <Text style={styles.orderNo}>{ex.bill_no}</Text>
                      <Text style={styles.subMeta}>
                        {ex.category} · {ex.order_no || 'General'} · {fmtDate(ex.bill_date)}
                      </Text>
                      {!data.chaProfile && ex.cha_name ? (
                        <Text style={styles.subMeta}>CHA: {ex.cha_name}</Text>
                      ) : null}
                    </View>
                    <View style={styles.billAmountCol}>
                      <Text style={styles.amountBig}>{formatCurrency(ex.amount)}</Text>
                      <StatusBadge status={ex.status} />
                    </View>
                  </View>

                  {ex.remarks ? <Text style={styles.bodyText}>{ex.remarks}</Text> : null}

                  {ex.verified_by_name ? (
                    <Text style={styles.subMeta}>
                      Verified by {ex.verified_by_name}
                      {ex.verified_at ? ` · ${fmtDateTime(ex.verified_at)}` : ''}
                    </Text>
                  ) : null}

                  {ex.payment_reference ? (
                    <View style={styles.utrBanner}>
                      <CheckCircle2 size={13} color={COLORS.emerald700} />
                      <Text style={styles.utrText}>UTR / Ref: {ex.payment_reference}</Text>
                    </View>
                  ) : null}

                  <View style={styles.cardActions}>
                    {ex.document_url ? (
                      <TouchableOpacity
                        onPress={() => {
                          setViewerTitle(ex.bill_no);
                          setViewerUrl(buildUploadUrl(ex.document_url));
                        }}
                        style={styles.secondaryCardBtn}
                      >
                        <Paperclip size={13} color={COLORS.brand700} />
                        <Text style={styles.secondaryCardBtnText}>
                          {ex.document_name || 'View Bill'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {isSuperAdmin && ex.status === 'Pending Verification' ? (
                      <>
                        <PrimaryButton
                          title="Verify"
                          variant="emerald"
                          onPress={() => handleVerifyExpense(ex.id, 'Verified')}
                        />
                        <PrimaryButton
                          title="Reject"
                          variant="rose"
                          onPress={() => handleVerifyExpense(ex.id, 'Rejected')}
                        />
                      </>
                    ) : null}

                    {isSuperAdmin && ex.status === 'Verified' ? (
                      <PrimaryButton
                        title="Mark Paid"
                        onPress={() => {
                          setPaidPromptBill(ex);
                          setPaidRefInput('');
                        }}
                      />
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </>
        ) : activeNav === 'profile' ? (
          data.chaProfile ? (
            <>
              {/* Real CHA Firm Profile */}
              <View style={styles.profileHero}>
                <View style={styles.profileAvatar}>
                  <Building2 size={26} color={COLORS.white} />
                </View>
                <Text style={styles.profileFirm}>{data.chaProfile.name}</Text>
                <Text style={styles.profileCode}>
                  {data.chaProfile.code ? `${data.chaProfile.code} · ` : ''}
                  CBIC Lic: {data.chaProfile.license_no || '—'}
                </Text>
                <StatusBadge status={data.chaProfile.status || 'Active'} />
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionCardTitle}>Licensing & Customs</Text>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>ICEGATE ID</Text>
                  <Text style={styles.infoVal}>{data.chaProfile.icegate_id || '—'}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>License Expiry</Text>
                  <Text style={styles.infoVal}>{fmtDate(data.chaProfile.license_expiry)}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Service Scope</Text>
                  <Text style={styles.infoVal}>{data.chaProfile.service_type || '—'}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>PAN / GSTIN</Text>
                  <Text style={styles.infoVal}>
                    {data.chaProfile.pan || '—'} / {data.chaProfile.gstin || '—'}
                  </Text>
                </View>

                <Text style={[styles.infoKey, styles.marginTop6]}>Assigned Ports</Text>
                <View style={styles.portChipsWrap}>
                  {(data.chaProfile.assigned_ports
                    ? String(data.chaProfile.assigned_ports)
                        .split(',')
                        .map((p) => p.trim())
                        .filter(Boolean)
                    : ['All Indian Ports']
                  ).map((port) => (
                    <View key={port} style={styles.portChip}>
                      <Text style={styles.portChipText}>{port}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionCardTitle}>Contact & Office</Text>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Contact Person</Text>
                  <Text style={styles.infoVal}>{data.chaProfile.contact_person || '—'}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Mobile</Text>
                  <TouchableOpacity
                    disabled={!data.chaProfile.mobile}
                    onPress={() => Linking.openURL(`tel:${data.chaProfile.mobile}`)}
                  >
                    <Text style={[styles.infoVal, data.chaProfile.mobile && styles.linkVal]}>
                      {data.chaProfile.mobile || '—'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Email</Text>
                  <TouchableOpacity
                    disabled={!data.chaProfile.email}
                    onPress={() => Linking.openURL(`mailto:${data.chaProfile.email}`)}
                  >
                    <Text style={[styles.infoVal, data.chaProfile.email && styles.linkVal]}>
                      {data.chaProfile.email || user?.email || '—'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Address</Text>
                  <Text style={[styles.infoVal, styles.addressVal]}>
                    {[
                      data.chaProfile.address,
                      data.chaProfile.city,
                      data.chaProfile.state,
                      data.chaProfile.pincode,
                    ]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </Text>
                </View>
              </View>

              <View style={styles.sectionCard}>
                <View style={styles.rowCenterGap6}>
                  <Landmark size={15} color={COLORS.accent} />
                  <Text style={styles.sectionCardTitle}>Settlement Bank Account</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Bank Name</Text>
                  <Text style={styles.infoVal}>{data.chaProfile.bank_name || '—'}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Account No</Text>
                  <Text style={styles.infoVal}>{maskAccountNo(data.chaProfile.account_no)}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>IFSC Code</Text>
                  <Text style={styles.infoVal}>{data.chaProfile.ifsc_code || '—'}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Payment Terms</Text>
                  <Text style={styles.infoVal}>{data.chaProfile.payment_terms || '—'}</Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() =>
                  Alert.alert('Logout', 'Sign out of CHA Customs Portal?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Logout', style: 'destructive', onPress: () => logout() },
                  ])
                }
                style={styles.profileLogoutBtn}
                activeOpacity={0.8}
              >
                <LogOut size={18} color={COLORS.white} />
                <Text style={styles.profileLogoutText}>Logout from Account</Text>
              </TouchableOpacity>
            </>
          ) : (
            /* Super Admin Preview Mode Profile Card */
            <View style={styles.sectionCard}>
              <View style={styles.profileHeroInner}>
                <View style={styles.profileAvatar}>
                  <ShieldCheck size={26} color={COLORS.white} />
                </View>
                <Text style={styles.profileFirm}>All CHAs Preview Mode</Text>
                <Text style={styles.profileCode}>
                  Signed in as {user?.name || 'Super Admin'} ({user?.email || 'Admin'})
                </Text>
                <StatusBadge status="Active" />
              </View>

              <Text style={styles.bodyText}>
                You are previewing the CHA Customs Portal across all assigned Customs Brokers. When a CHA portal user logs in, this tab displays their firm license, ICEGATE ID, assigned ports, contact details, and settlement bank account.
              </Text>

              <View style={styles.dataGrid2x2}>
                <View style={styles.dataCell}>
                  <Text style={styles.dataCellLabel}>Assigned Imports</Text>
                  <Text style={styles.dataCellVal}>{data.imports.length} Orders</Text>
                </View>
                <View style={styles.dataCell}>
                  <Text style={styles.dataCellLabel}>Assigned Exports</Text>
                  <Text style={styles.dataCellVal}>{data.exports.length} Orders</Text>
                </View>
                <View style={styles.dataCell}>
                  <Text style={styles.dataCellLabel}>Customs Documents</Text>
                  <Text style={styles.dataCellVal}>{data.documents.length} Files</Text>
                </View>
                <View style={styles.dataCell}>
                  <Text style={styles.dataCellLabel}>CHA Expense Bills</Text>
                  <Text style={styles.dataCellVal}>{data.expenses.length} Bills</Text>
                </View>
              </View>

              {isSuperAdmin && onExitPreview ? (
                <PrimaryButton
                  title="Return to Admin ERP"
                  icon={<ArrowLeft size={14} color={COLORS.white} />}
                  onPress={onExitPreview}
                />
              ) : null}

              <TouchableOpacity
                onPress={() =>
                  Alert.alert('Logout', 'Sign out of Hindustan Impex ERP?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Logout', style: 'destructive', onPress: () => logout() },
                  ])
                }
                style={styles.profileLogoutBtn}
                activeOpacity={0.8}
              >
                <LogOut size={18} color={COLORS.white} />
                <Text style={styles.profileLogoutText}>Logout from Account</Text>
              </TouchableOpacity>
            </View>
          )
        ) : (
          /* Support Screen */
          <View style={styles.sectionCard}>
            <View style={styles.supportHeader}>
              <View style={styles.supportIconWrap}>
                <ShieldCheck size={22} color={COLORS.accent} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.sectionCardTitle}>Operations Desk Support</Text>
                <Text style={styles.subMeta}>Hindustan Impex Customs & EXIM Team</Text>
              </View>
            </View>
            <Text style={styles.bodyText}>
              Contact your assigned operations team with the order number (IMP/EXP), filing reference (BoE/SB), and supporting documents. Payment and clearance entries record external customs activity in the ERP.
            </Text>
            <View style={styles.supportActions}>
              <TouchableOpacity
                onPress={() => Linking.openURL('tel:+919825012345')}
                style={[styles.primaryCardBtn, { backgroundColor: COLORS.emerald600 }]}
              >
                <Phone size={14} color={COLORS.white} />
                <Text style={styles.primaryCardBtnText}>Call EXIM Desk</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => Linking.openURL('mailto:operations@hindustanimpex.org')}
                style={styles.secondaryCardBtn}
              >
                <Mail size={14} color={COLORS.brand700} />
                <Text style={styles.secondaryCardBtnText}>Email Desk</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Floating Pill Bottom Tab Navigation Bar (5 Buttons) */}
      <View style={styles.bottomDockWrap}>
        <View style={styles.bottomBar}>
          {(
            [
              { key: 'dashboard', nav: 'dashboard', label: 'Dashboard', icon: Home },
              { key: 'clearance', nav: 'jobs', label: 'Clearance', icon: Briefcase, badge: combinedJobs.length },
              {
                key: 'queries',
                nav: 'queries',
                label: 'Queries',
                icon: MessageSquareWarning,
                badge: openQueriesCount,
                alert: openQueriesCount > 0,
              },
              { key: 'billing', nav: 'expenses', label: 'Billing', icon: Receipt },
              { key: 'profile', nav: 'profile', label: 'Profile', icon: UserCircle },
            ] as Array<{
              key: BottomTabKey;
              nav: ChaNavId;
              label: string;
              icon: React.ComponentType<any>;
              badge?: number;
              alert?: boolean;
            }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeBottomTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveNav(tab.nav)}
                style={styles.bottomTab}
                activeOpacity={0.75}
              >
                <View style={[styles.bottomIconWrap, active && styles.bottomIconWrapActive]}>
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.3 : 1.9}
                    color={active ? COLORS.accent : COLORS.slate600}
                  />
                  {tab.badge && tab.badge > 0 ? (
                    <View style={[styles.bottomBadge, tab.alert && styles.bottomBadgeAlert]}>
                      <Text style={styles.bottomBadgeText}>
                        {tab.badge > 99 ? '99+' : tab.badge}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.bottomLabel, active && styles.bottomLabelActive]} numberOfLines={1}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Slide-out CHA Navigation Drawer */}
      <RNModal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <View style={styles.drawerPanel}>
            <SafeAreaView style={styles.flexOne} edges={['top', 'bottom']}>
              <View style={styles.drawerHeader}>
                <View style={styles.drawerBrandRow}>
                  <Image
                    source={require('../../assets/h-logo.png')}
                    style={styles.drawerLogo}
                    resizeMode="contain"
                  />
                  <View>
                    <Text style={styles.drawerBrandTitle}>HINDUSTAN</Text>
                    <Text style={styles.drawerBrandSub}>CHA PORTAL</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => setDrawerOpen(false)} style={styles.drawerClose}>
                  <X size={18} color={COLORS.slate600} />
                </TouchableOpacity>
              </View>

              <View style={styles.drawerFirmBox}>
                <Text style={styles.drawerFirmKicker}>CUSTOMS BROKER</Text>
                <Text style={styles.drawerFirmName} numberOfLines={1}>
                  {data.chaProfile?.name || 'All CHAs Preview'}
                </Text>
                {data.chaProfile?.license_no ? (
                  <Text style={styles.drawerFirmLic}>Lic: {data.chaProfile.license_no}</Text>
                ) : null}
              </View>

              <ScrollView style={styles.drawerScroll} showsVerticalScrollIndicator={false}>
                {drawerSections.map((sec) => (
                  <View key={sec.title} style={styles.drawerSecBlock}>
                    <Text style={styles.drawerSectionTitle}>{sec.title}</Text>
                    {sec.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeNav === item.id;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          onPress={() => {
                            setDrawerOpen(false);
                            setActiveNav(item.id);
                          }}
                          style={[styles.drawerNavItem, active && styles.drawerNavItemActive]}
                        >
                          <Icon size={16} color={active ? COLORS.brand700 : COLORS.slate400} />
                          <Text style={[styles.drawerNavText, active && styles.drawerNavTextActive]}>
                            {item.label}
                          </Text>
                          {item.badge !== undefined && item.badge > 0 ? (
                            <View
                              style={[
                                styles.drawerBadge,
                                item.alert && { backgroundColor: COLORS.amber100 },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.drawerBadgeText,
                                  item.alert && { color: COLORS.amber800 },
                                ]}
                              >
                                {item.badge}
                              </Text>
                            </View>
                          ) : null}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}

                {isSuperAdmin && onExitPreview ? (
                  <TouchableOpacity
                    onPress={() => {
                      setDrawerOpen(false);
                      onExitPreview();
                    }}
                    style={styles.drawerAdminBtn}
                  >
                    <ArrowLeft size={15} color={COLORS.accentDark} />
                    <Text style={styles.drawerAdminBtnText}>Return to Admin ERP</Text>
                  </TouchableOpacity>
                ) : null}
              </ScrollView>

              <View style={styles.drawerFooter}>
                <View style={styles.headerAvatar}>
                  <Text style={styles.headerAvatarText}>
                    {(user?.name || 'C').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.drawerUserName} numberOfLines={1}>
                    {user?.name || 'CHA User'}
                  </Text>
                  <Text style={styles.drawerUserRole} numberOfLines={1}>
                    {data.chaProfile ? 'CHA Portal' : 'Admin Preview'}
                  </Text>
                </View>
                <TouchableOpacity onPress={logout} style={styles.drawerLogoutBtn}>
                  <LogOut size={16} color={COLORS.rose600} />
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </View>
          <TouchableOpacity
            style={styles.flexOne}
            activeOpacity={1}
            onPress={() => setDrawerOpen(false)}
          />
        </View>
      </RNModal>

      {/* Rich Job Detail Preview Modal */}
      <Modal
        isOpen={Boolean(detailJob)}
        onClose={() => setDetailJob(null)}
        title={
          detailJob
            ? `${detailJob.type} Order · ${detailJob.raw.import_no || detailJob.raw.export_no}`
            : ''
        }
      >
        {detailJob ? (
          <View style={styles.detailWrap}>
            <View style={styles.detailHeaderCard}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.orderIdRow}>
                  <View
                    style={[
                      styles.typeBadge,
                      detailJob.type === 'Import' ? styles.importBadge : styles.exportBadge,
                    ]}
                  >
                    <Text
                      style={
                        detailJob.type === 'Import' ? styles.importBadgeText : styles.exportBadgeText
                      }
                    >
                      {detailJob.type.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.orderNo}>
                    {detailJob.raw.import_no || detailJob.raw.export_no}
                  </Text>
                </View>
                <StatusBadge
                  status={
                    detailJob.type === 'Import'
                      ? detailJob.raw.customs_status || detailJob.raw.status
                      : detailJob.raw.sb_status || 'Not filed'
                  }
                />
              </View>
              <Text style={styles.partyTitle}>
                {detailJob.type === 'Import'
                  ? detailJob.raw.supplier_name
                  : detailJob.raw.customer_name}
              </Text>
              <View style={styles.routeStrip}>
                <MapPin size={12} color={COLORS.accent} />
                <Text style={styles.routeText}>
                  {detailJob.raw.port_loading_name || 'POL'} →{' '}
                  {detailJob.raw.port_discharge_name || detailJob.raw.final_destination || 'POD'}
                </Text>
              </View>
            </View>

            {detailJob.type === 'Import' ? (
              <View style={styles.detailSection}>
                <Text style={styles.detailSectionTitle}>Customs & Cargo Details</Text>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Assigned CHA</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.cha_name || '—'}
                    {detailJob.raw.cha_license_no ? ` (${detailJob.raw.cha_license_no})` : ''}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>BoE No. / Date</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.boe_no || 'Not Filed'} · {fmtDate(detailJob.raw.boe_date)}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Assessable Value</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.assessable_value
                      ? formatCurrency(detailJob.raw.assessable_value)
                      : '—'}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Total Duty / Status</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.total_duty ? formatCurrency(detailJob.raw.total_duty) : '—'} ·{' '}
                    {detailJob.raw.duty_status || 'Unassessed'}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Challan No.</Text>
                  <Text style={styles.infoVal}>{detailJob.raw.challan_no || '—'}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Out of Charge (OOC)</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.ooc_date
                      ? `${fmtDate(detailJob.raw.ooc_date)}${detailJob.raw.ooc_reference ? ` · ${detailJob.raw.ooc_reference}` : ''}`
                      : 'Pending'}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>B/L & Vessel</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.bl_no || '—'} · {detailJob.raw.vessel_name || '—'}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Container / ETA</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.container_no || '—'} · {fmtDate(detailJob.raw.eta)}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.detailSection}>
                <Text style={styles.detailSectionTitle}>Shipping Bill & Cargo Details</Text>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Sales Order</Text>
                  <Text style={styles.infoVal}>{detailJob.raw.so_no || '—'}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Assigned CHA</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.cha_name || '—'}
                    {detailJob.raw.cha_license_no ? ` (${detailJob.raw.cha_license_no})` : ''}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>Shipping Bill / Date</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.sb_no || 'Not Filed'} · {fmtDate(detailJob.raw.sb_date)}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>FOB Value</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.fob_value
                      ? Number(detailJob.raw.fob_value).toLocaleString('en-IN')
                      : '—'}
                  </Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>LEO Date</Text>
                  <Text style={styles.infoVal}>{fmtDate(detailJob.raw.leo_date)}</Text>
                </View>
                <View style={styles.infoPair}>
                  <Text style={styles.infoKey}>HS Code / Container</Text>
                  <Text style={styles.infoVal}>
                    {detailJob.raw.si_hs_code || '—'} · {detailJob.raw.container_summary || '—'}
                  </Text>
                </View>
                {detailJob.raw.cargo_description ? (
                  <View style={styles.infoPair}>
                    <Text style={styles.infoKey}>Cargo</Text>
                    <Text style={[styles.infoVal, styles.addressVal]}>
                      {detailJob.raw.cargo_description}
                    </Text>
                  </View>
                ) : null}
              </View>
            )}

            {/* Customs Queries inside Detail View */}
            {detailJob.type === 'Import' && (detailJob.raw.queries || []).length > 0 ? (
              <View style={styles.detailSection}>
                <Text style={styles.detailSectionTitle}>
                  Customs Queries ({detailJob.raw.queries.length})
                </Text>
                {detailJob.raw.queries.map((q: any) => (
                  <View key={q.id} style={styles.queryBox}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.queryBoxLabel}>RAISED {fmtDate(q.raised_on)}</Text>
                      <StatusBadge status={q.status} />
                    </View>
                    <Text style={styles.queryBoxBody}>{q.query_text}</Text>
                    {q.response_text ? (
                      <Text style={styles.subMeta}>Response: {q.response_text}</Text>
                    ) : null}
                    {q.status === 'Pending' ? (
                      <PrimaryButton
                        title="Respond to Query"
                        onPress={() => openImportModal(detailJob.raw, String(q.id))}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            {/* Linked Documents inside Detail View */}
            <View style={styles.detailSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.detailSectionTitle}>
                  Linked Documents ({detailOrderDocs.length})
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    openUploadForOrder(
                      detailJob.type === 'Import' ? 'import_order' : 'export_order',
                      detailJob.raw.id,
                    )
                  }
                >
                  <Text style={styles.seeAllText}>+ Upload</Text>
                </TouchableOpacity>
              </View>
              {detailOrderDocs.length === 0 ? (
                <Text style={styles.subMeta}>No customs files uploaded for this order yet.</Text>
              ) : (
                detailOrderDocs.map((doc) => (
                  <View key={doc.id} style={styles.detailDocRow}>
                    <FileText size={14} color={COLORS.accent} />
                    <Text style={styles.detailDocName} numberOfLines={1}>
                      {doc.title || doc.file_name}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setViewerTitle(doc.title || doc.file_name);
                        setViewerUrl(buildAuthenticatedUrl(`/documents/${doc.id}/download`));
                      }}
                    >
                      <Text style={styles.seeAllText}>View</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>

            <View style={styles.modalBtns}>
              <PrimaryButton
                title="Submit Bill"
                variant="outline"
                onPress={() => {
                  const targetType =
                    detailJob.type === 'Import' ? 'import_order' : 'export_order';
                  const targetId = detailJob.raw.id;
                  setDetailJob(null);
                  openExpenseForOrder(targetType, targetId);
                }}
              />
              {detailJob.type === 'Import' ? (
                <PrimaryButton
                  title={
                    detailJob.raw.ooc_date || detailJob.raw.closed_at
                      ? 'OOC Cleared'
                      : 'Update BoE / Clearance'
                  }
                  disabled={Boolean(detailJob.raw.ooc_date || detailJob.raw.closed_at)}
                  onPress={() => openImportModal(detailJob.raw)}
                />
              ) : (
                <PrimaryButton
                  title={detailJob.raw.closed_at ? 'Order Closed' : 'Update SB / LEO'}
                  disabled={Boolean(detailJob.raw.closed_at)}
                  onPress={() => openExportModal(detailJob.raw)}
                />
              )}
            </View>
          </View>
        ) : null}
      </Modal>

      {/* Import Clearance Modal */}
      <Modal
        isOpen={Boolean(selectedImport)}
        onClose={() => setSelectedImport(null)}
        title={`Import Clearance · ${selectedImport?.import_no || ''}`}
      >
        <SelectField
          label="Action"
          required
          value={impForm.action}
          options={[
            { label: 'Record filing / cargo', value: 'file' },
            ...((selectedImport?.queries || []).some((q: any) => q.status === 'Pending')
              ? [{ label: 'Record query response', value: 'respond' }]
              : []),
            ...(['Paid', 'Exempt'].includes(selectedImport?.duty_status)
              ? [{ label: 'Record Out of Charge (OOC)', value: 'release' }]
              : []),
          ]}
          onChange={(v) => setImpForm({ ...impForm, action: v })}
        />

        {impForm.action === 'file' ? (
          <>
            <InputField
              label="Bill of Entry Number"
              required
              editable={!selectedImport?.boe_no}
              value={impForm.boe_no}
              onChangeText={(v) => setImpForm({ ...impForm, boe_no: v })}
              placeholder="e.g. BOE-8829104"
            />
            <DatePickerField
              label="Filing Date"
              required
              disabled={Boolean(selectedImport?.boe_date)}
              value={impForm.boe_date}
              onChange={(v) => setImpForm({ ...impForm, boe_date: v })}
              placeholder="Select BoE filing date"
            />
            <InputField
              label="Bill of Lading (BL No)"
              value={impForm.bl_no}
              onChangeText={(v) => setImpForm({ ...impForm, bl_no: v })}
            />
            <InputField
              label="Vessel Name"
              value={impForm.vessel_name}
              onChangeText={(v) => setImpForm({ ...impForm, vessel_name: v })}
            />
            <InputField
              label="Container No"
              value={impForm.container_no}
              onChangeText={(v) => setImpForm({ ...impForm, container_no: v })}
            />
          </>
        ) : impForm.action === 'release' ? (
          <>
            <InputField
              label="Out of Charge Reference"
              required
              value={impForm.ooc_reference}
              onChangeText={(v) => setImpForm({ ...impForm, ooc_reference: v })}
              placeholder="e.g. OOC-INMUN-4412"
            />
            <DatePickerField
              label="Release Date"
              required
              value={impForm.ooc_date}
              onChange={(v) => setImpForm({ ...impForm, ooc_date: v })}
              placeholder="Select OOC release date"
            />
          </>
        ) : (
          <>
            <SelectField
              label="Open Query"
              required
              value={impForm.query_id}
              options={(selectedImport?.queries || [])
                .filter((q: any) => q.status === 'Pending')
                .map((q: any) => ({ label: q.query_text, value: String(q.id) }))}
              onChange={(v) => setImpForm({ ...impForm, query_id: v })}
            />
            <InputField
              label="Technical Response"
              required
              multiline
              value={impForm.query_response}
              onChangeText={(v) => setImpForm({ ...impForm, query_response: v })}
              placeholder="Enter response submitted to customs..."
            />
          </>
        )}

        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setSelectedImport(null)} />
          <PrimaryButton title="Save Update" loading={saving} onPress={handleSaveImport} />
        </View>
      </Modal>

      {/* Export Clearance Modal */}
      <Modal
        isOpen={Boolean(selectedExport)}
        onClose={() => setSelectedExport(null)}
        title={`Export Clearance · ${selectedExport?.export_no || ''}`}
      >
        <InputField
          label="Shipping Bill Number"
          required
          editable={!selectedExport?.sb_no}
          value={expForm.sb_no}
          onChangeText={(v) => setExpForm({ ...expForm, sb_no: v })}
          placeholder="e.g. SB-901244"
        />
        <DatePickerField
          label="Filing Date"
          required
          disabled={Boolean(selectedExport?.sb_date)}
          value={expForm.sb_date}
          onChange={(v) => setExpForm({ ...expForm, sb_date: v })}
          placeholder="Select SB filing date"
        />
        <InputField
          label="FOB Value"
          required
          keyboardType="decimal-pad"
          value={expForm.fob_value}
          onChangeText={(v) => setExpForm({ ...expForm, fob_value: v })}
          placeholder="0.00"
        />
        <DatePickerField
          label="LEO Granted On"
          value={expForm.leo_date}
          onChange={(v) => setExpForm({ ...expForm, leo_date: v })}
          placeholder="Select only after LEO clearance is granted"
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setSelectedExport(null)} />
          <PrimaryButton title="Save Update" loading={saving} onPress={handleSaveExport} />
        </View>
      </Modal>

      {/* Submit CHA Expense Bill */}
      <Modal
        isOpen={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title="Submit CHA Expense Bill"
      >
        <InputField
          label="CHA Bill / Invoice No"
          required
          value={expenseForm.bill_no}
          onChangeText={(v) => setExpenseForm({ ...expenseForm, bill_no: v })}
          placeholder="CHA-BILL-104"
        />
        <SelectField
          label="Expense Category"
          required
          value={expenseForm.category}
          options={EXPENSE_CATEGORIES.map((c) => ({ label: c, value: c }))}
          onChange={(v) => setExpenseForm({ ...expenseForm, category: v })}
        />
        <InputField
          label="Amount (₹)"
          required
          keyboardType="decimal-pad"
          value={expenseForm.amount}
          onChangeText={(v) => setExpenseForm({ ...expenseForm, amount: v })}
          placeholder="0.00"
        />
        <DatePickerField
          label="Bill Date"
          value={expenseForm.bill_date}
          onChange={(v) => setExpenseForm({ ...expenseForm, bill_date: v })}
          placeholder="Select bill date"
        />
        <SelectField
          label="Link Order Type"
          value={expenseForm.entity_type}
          options={[
            { label: 'Import Order', value: 'import_order' },
            { label: 'Export Order', value: 'export_order' },
          ]}
          onChange={(v) =>
            setExpenseForm({ ...expenseForm, entity_type: v, entity_id: '', shipment_id: '' })
          }
        />
        <SelectField
          label="Assigned Order"
          required={isSuperAdmin && !data.chaProfile}
          value={expenseForm.entity_id}
          options={(expenseForm.entity_type === 'import_order' ? data.imports : data.exports).map(
            (o) => ({ label: o.import_no || o.export_no, value: String(o.id) }),
          )}
          onChange={(v) => setExpenseForm({ ...expenseForm, entity_id: v, shipment_id: '' })}
        />
        {expenseForm.entity_id && expenseLegs.length > 0 ? (
          <SelectField
            label="Shipment"
            required={expenseLegs.length > 1}
            value={expenseForm.shipment_id}
            options={expenseLegs.map((s: any) => ({
              label: s.shipment_no,
              value: String(s.id),
            }))}
            onChange={(v) => setExpenseForm({ ...expenseForm, shipment_id: v })}
          />
        ) : null}
        <InputField
          label="Remarks"
          value={expenseForm.remarks}
          onChangeText={(v) => setExpenseForm({ ...expenseForm, remarks: v })}
          placeholder="e.g. CFS gate charges + agency fee"
        />
        <View style={styles.modalBtns}>
          <PrimaryButton
            title="Attach File & Submit"
            variant="outline"
            icon={<Paperclip size={13} color={COLORS.slate700} />}
            onPress={handleOpenExpenseWithAttachment}
          />
          <PrimaryButton title="Submit Bill" loading={saving} onPress={handleCreateExpense} />
        </View>
      </Modal>

      {/* Attach Supporting Bill File & Submit Expense */}
      <FileUploadWebModal
        isOpen={expenseUploadOpen}
        onClose={() => setExpenseUploadOpen(false)}
        title={`Attach Receipt · ${expenseForm.bill_no || 'CHA Bill'}`}
        uploadPath="/chas/portal/expenses"
        extraFields={{
          bill_no: expenseForm.bill_no,
          category: expenseForm.category,
          amount: expenseForm.amount,
          bill_date: expenseForm.bill_date,
          entity_type: expenseForm.entity_id ? expenseForm.entity_type : '',
          entity_id: expenseForm.entity_id,
          shipment_id:
            expenseForm.shipment_id || (expenseLegs.length === 1 ? String(expenseLegs[0].id) : ''),
          remarks: expenseForm.remarks,
          cha_id: isSuperAdmin && data.chaProfile?.id ? String(data.chaProfile.id) : '',
        }}
        onUploaded={() => {
          notify.success('Expense bill with supporting receipt submitted');
          resetExpenseForm();
          fetchPortal(true);
        }}
      />

      {/* Mark Paid UTR Modal */}
      <Modal
        isOpen={Boolean(paidPromptBill)}
        onClose={() => setPaidPromptBill(null)}
        title={`Record Payment Ref · ${paidPromptBill?.bill_no || ''}`}
      >
        <InputField
          label="Actual Payment / UTR Reference"
          required
          value={paidRefInput}
          onChangeText={setPaidRefInput}
          placeholder="HDFC-UTR-99102"
        />
        <View style={styles.modalBtns}>
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setPaidPromptBill(null)} />
          <PrimaryButton
            title="Confirm Paid"
            onPress={() => {
              if (!paidRefInput.trim()) {
                notify.error('Payment reference is required');
                return;
              }
              const bill = paidPromptBill;
              setPaidPromptBill(null);
              handleVerifyExpense(bill.id, 'Paid', paidRefInput.trim());
            }}
          />
        </View>
      </Modal>

      {/* Upload Customs Document Modal */}
      <Modal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload Customs Document"
        noScroll
      >
        <View style={styles.uploadFieldGap}>
          <SelectField
            label="Order Type"
            value={uploadForm.entity_type}
            options={[
              { label: 'Import Order', value: 'import_order' },
              { label: 'Export Order', value: 'export_order' },
            ]}
            onChange={(v) => {
              const list = v === 'import_order' ? data.imports : data.exports;
              setUploadForm({
                ...uploadForm,
                entity_type: v,
                entity_id: list[0]?.id ? String(list[0].id) : '',
              });
            }}
          />
          <SelectField
            label="Select Order"
            required
            value={uploadForm.entity_id}
            options={(uploadForm.entity_type === 'import_order' ? data.imports : data.exports).map(
              (o) => ({
                label: `${o.import_no || o.export_no} · ${o.supplier_name || o.customer_name || ''}`,
                value: String(o.id),
              }),
            )}
            onChange={(v) => setUploadForm({ ...uploadForm, entity_id: v })}
          />
          <SelectField
            label="Document Type"
            value={uploadForm.document_type_id}
            options={data.documentTypes.map((dt) => ({
              label: dt.name,
              value: String(dt.id),
            }))}
            onChange={(v) => setUploadForm({ ...uploadForm, document_type_id: v })}
          />
          <View style={styles.modalBtns}>
            <PrimaryButton title="Cancel" variant="outline" onPress={() => setUploadModalOpen(false)} />
            <PrimaryButton
              title="Choose File & Upload"
              disabled={!uploadForm.entity_id}
              onPress={() => {
                setUploadModalOpen(false);
                setTimeout(() => setUploadWebOpen(true), 150);
              }}
            />
          </View>
        </View>
      </Modal>

      <FileUploadWebModal
        isOpen={uploadWebOpen}
        onClose={() => setUploadWebOpen(false)}
        title="Select Customs File"
        uploadPath="/documents/upload"
        extraFields={uploadForm}
        onUploaded={() => {
          notify.success('Customs document uploaded');
          fetchPortal(true);
        }}
      />

      <DocumentViewerModal
        isOpen={Boolean(viewerUrl)}
        onClose={() => setViewerUrl(null)}
        title={viewerTitle}
        url={viewerUrl}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.slate50 },
  flexOne: { flex: 1 },
  rowCenterGap6: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  marginTop6: { marginTop: 6 },
  uploadFieldGap: { gap: 4 },
  billAmountCol: { alignItems: 'flex-end', gap: 4 },
  addressVal: { flex: 1, textAlign: 'right' },

  header: {
    height: 62,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.slate100,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerBadgeDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: COLORS.rose600,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  headerBadgeDotText: { color: COLORS.white, fontSize: 9, fontWeight: '900' },
  headerBrand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerLogo: { width: 36, height: 36, borderRadius: 8 },
  headerCenter: { flex: 1 },
  headerKicker: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.accent,
  },
  headerTitle: { fontSize: 16.5, fontWeight: '900', color: COLORS.slate900 },
  exitPreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.slate100,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 10,
  },
  exitPreviewText: { fontSize: 11.5, fontWeight: '800', color: COLORS.slate700 },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1.5,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: { color: COLORS.accent, fontSize: 15, fontWeight: '900' },

  mainScroll: { flex: 1 },
  scrollContent: { padding: 12, paddingBottom: 24, gap: 12 },
  loaderWrap: { paddingVertical: 60, alignItems: 'center', gap: 10 },
  loaderText: { fontSize: 12, fontWeight: '700', color: COLORS.slate500 },

  // White + Copper Hero Identity Card
  heroWhiteCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    overflow: 'hidden',
  },
  heroAccentStripe: {
    height: 4,
    backgroundColor: COLORS.accent,
  },
  heroBody: {
    padding: 14,
    gap: 12,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  heroTagRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroTag: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: COLORS.accent,
  },
  heroFirmName: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.slate900,
    marginTop: 3,
  },
  heroSub: { fontSize: 12.5, color: COLORS.slate600, marginTop: 2 },
  heroStatBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.slate50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingVertical: 10,
  },
  heroStatItem: { flex: 1, alignItems: 'center' },
  heroStatVal: { fontSize: 20, fontWeight: '900', color: COLORS.slate900 },
  heroStatLbl: { fontSize: 11.5, fontWeight: '700', color: COLORS.slate600, marginTop: 2 },
  heroStatDivider: { width: 1, height: 26, backgroundColor: COLORS.slate200 },

  // Quick Actions
  quickActionsGrid: { flexDirection: 'row', gap: 8 },
  quickTile: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
  },
  quickIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTileLabel: { fontSize: 12, fontWeight: '800', color: COLORS.slate800, textAlign: 'center' },

  // Alerts
  sectionBlock: { gap: 8 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.slate600,
    paddingHorizontal: 2,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
  },
  alertIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: { fontSize: 14, fontWeight: '800' },
  alertSub: { fontSize: 12, marginTop: 2 },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  // Section Card
  sectionCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionCardTitle: { fontSize: 14, fontWeight: '900', color: COLORS.slate900 },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  seeAllText: { fontSize: 12, fontWeight: '800', color: COLORS.accent },
  countMeta: { fontSize: 11, fontWeight: '700', color: COLORS.slate400 },
  walletTotalWhite: { fontSize: 18, fontWeight: '900', color: COLORS.slate900 },

  recentJobRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  recentTypeDot: { width: 8, height: 8, borderRadius: 4 },
  recentJobTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  recentJobNo: { fontSize: 13, fontWeight: '900', color: COLORS.slate900 },
  recentJobType: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.slate600,
    backgroundColor: COLORS.slate100,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
  },
  recentFilingRef: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.accentDark,
    flexShrink: 1,
  },
  recentJobMeta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },

  // Timeline
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
    marginTop: 5,
  },
  timelineText: { fontSize: 12, fontWeight: '700', color: COLORS.slate800 },
  timelineMeta: { fontSize: 10, color: COLORS.slate400, marginTop: 2 },

  // Segmented Control & Search
  segmentBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.slate200,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: COLORS.white },
  segmentText: { fontSize: 12, fontWeight: '700', color: COLORS.slate600 },
  segmentTextActive: { color: COLORS.slate900, fontWeight: '900' },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.slate900, paddingVertical: 2 },

  filterPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  filterChipActive: { backgroundColor: COLORS.brand600, borderColor: COLORS.brand600 },
  filterChipText: { fontSize: 11, fontWeight: '700', color: COLORS.slate600 },
  filterChipTextActive: { color: COLORS.white },

  // Rich App Cards
  appCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 9,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  orderIdRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  importBadge: { backgroundColor: COLORS.brand100 },
  importBadgeText: { fontSize: 9, fontWeight: '900', color: COLORS.brand700 },
  exportBadge: { backgroundColor: COLORS.emerald100 },
  exportBadgeText: { fontSize: 9, fontWeight: '900', color: COLORS.emerald700 },
  orderNo: { fontSize: 14, fontWeight: '900', color: COLORS.slate900 },
  partyLineRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  partyTitle: { fontSize: 13, fontWeight: '800', color: COLORS.slate800, flex: 1 },
  chaOwnerPill: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    maxWidth: 140,
  },
  chaOwnerText: { fontSize: 10, fontWeight: '800', color: COLORS.accentDark },
  routeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.slate50,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  routeText: { fontSize: 11, fontWeight: '700', color: COLORS.slate700, flex: 1 },
  shipTag: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.accentDark,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  chipMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  subMetaLabel: { fontSize: 11, fontWeight: '700', color: COLORS.slate500 },

  // 2x2 Key-Value Data Grid (Readable without truncation)
  dataGrid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  dataCell: {
    width: '48.8%',
    backgroundColor: COLORS.slate50,
    borderRadius: 10,
    padding: 9,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 2,
  },
  cellAmber: { backgroundColor: COLORS.amber50, borderColor: COLORS.amber200 },
  cellCopper: { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accentBorder },
  cellEmerald: { backgroundColor: COLORS.emerald50, borderColor: COLORS.emerald200 },
  dataCellLabel: { fontSize: 11, fontWeight: '800', color: COLORS.slate500, textTransform: 'uppercase' },
  dataCellVal: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },

  subMeta: { fontSize: 12, color: COLORS.slate500 },
  inlineAlertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber200,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  inlineAlertText: { flex: 1, fontSize: 11, fontWeight: '800', color: COLORS.amber800 },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 2 },
  primaryCardBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.brand600,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  primaryCardBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '800' },
  secondaryCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.slate100,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  secondaryCardBtnText: { color: COLORS.brand700, fontSize: 12, fontWeight: '800' },
  iconActionBtn: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.accentSoft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  btnDisabled: { opacity: 0.5 },

  // Queries
  queryBox: {
    backgroundColor: COLORS.amber50,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.amber200,
    gap: 4,
  },
  queryBoxLabel: { fontSize: 9, fontWeight: '900', color: COLORS.amber700, letterSpacing: 0.6 },
  queryBoxBody: { fontSize: 12, color: COLORS.slate800, fontWeight: '600' },
  responseBox: {
    backgroundColor: COLORS.emerald50,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    gap: 3,
  },
  responseBoxLabel: { fontSize: 9, fontWeight: '900', color: COLORS.emerald700, letterSpacing: 0.6 },

  // Docs
  docIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewDocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.slate100,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  viewDocText: { fontSize: 11, fontWeight: '800', color: COLORS.brand700 },

  // Billing
  amountBig: { fontSize: 15, fontWeight: '900', color: COLORS.slate900 },
  bodyText: { fontSize: 12, color: COLORS.slate700, lineHeight: 18 },
  utrBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.emerald50,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  utrText: { fontSize: 11, fontWeight: '800', color: COLORS.emerald700 },

  // Profile & Support
  profileHero: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
    gap: 6,
  },
  profileHeroInner: { alignItems: 'center', gap: 6, paddingBottom: 6 },
  profileAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.brand600,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  profileFirm: { fontSize: 17, fontWeight: '900', color: COLORS.slate900, textAlign: 'center' },
  profileCode: { fontSize: 12, color: COLORS.slate500, marginBottom: 4, textAlign: 'center' },
  infoPair: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  infoKey: { fontSize: 12.5, fontWeight: '700', color: COLORS.slate500 },
  infoVal: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  profileLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.rose600,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 4,
  },
  profileLogoutText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  linkVal: { color: COLORS.accentDark, textDecorationLine: 'underline' },
  portChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  portChip: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  portChipText: { fontSize: 11, fontWeight: '800', color: COLORS.accentDark },
  supportHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  supportIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportActions: { flexDirection: 'row', gap: 8, marginTop: 4 },

  // Job Detail Modal
  detailWrap: { gap: 12 },
  detailHeaderCard: {
    backgroundColor: COLORS.slate50,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
  },
  detailSection: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
  },
  detailSectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.slate900,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailDocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  detailDocName: { flex: 1, fontSize: 12, fontWeight: '700', color: COLORS.slate800 },

  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 8,
  },
  emptyText: { textAlign: 'center', fontSize: 12, fontWeight: '600', color: COLORS.slate400 },

  // Floating Pill Bottom Navigation Bar
  bottomDockWrap: {
    backgroundColor: COLORS.slate50,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'android' ? 8 : 4,
  },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingVertical: 7,
    paddingHorizontal: 6,
    elevation: 6,
    shadowColor: '#1C1F23',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
  },
  bottomTab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  bottomIconWrap: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    position: 'relative',
  },
  bottomIconWrapActive: { backgroundColor: COLORS.accentSoft },
  bottomBadge: {
    position: 'absolute',
    top: -2,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.slate700,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bottomBadgeAlert: { backgroundColor: COLORS.rose600 },
  bottomBadgeText: { fontSize: 9, fontWeight: '900', color: COLORS.white },
  bottomLabel: { fontSize: 11, fontWeight: '600', color: COLORS.slate600 },
  bottomLabelActive: { color: COLORS.accent, fontWeight: '800' },

  // Drawer
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  drawerPanel: {
    width: 284,
    backgroundColor: COLORS.white,
    borderRightWidth: 1,
    borderRightColor: COLORS.slate200,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  drawerBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  drawerLogo: { width: 38, height: 38 },
  drawerBrandTitle: { fontSize: 15, fontWeight: '900', letterSpacing: 1, color: COLORS.slate900 },
  drawerBrandSub: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4, color: COLORS.accent },
  drawerClose: { padding: 6, borderRadius: 8, backgroundColor: COLORS.slate100 },
  drawerFirmBox: {
    margin: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  drawerFirmKicker: { fontSize: 9, fontWeight: '900', color: COLORS.accent, letterSpacing: 0.7 },
  drawerFirmName: { fontSize: 13, fontWeight: '900', color: COLORS.slate900, marginTop: 2 },
  drawerFirmLic: { fontSize: 10, color: COLORS.slate500, marginTop: 1 },
  drawerScroll: { flex: 1, paddingHorizontal: 12 },
  drawerSecBlock: { marginBottom: 14 },
  drawerSectionTitle: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: COLORS.slate400,
    paddingHorizontal: 8,
    marginBottom: 5,
  },
  drawerNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 2,
  },
  drawerNavItemActive: {
    backgroundColor: COLORS.brand50,
    borderWidth: 1,
    borderColor: COLORS.brand200,
  },
  drawerNavText: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.slate600 },
  drawerNavTextActive: { color: COLORS.brand700, fontWeight: '800' },
  drawerBadge: {
    backgroundColor: COLORS.slate100,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  drawerBadgeText: { fontSize: 10, fontWeight: '800', color: COLORS.slate700 },
  drawerAdminBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    marginBottom: 14,
    padding: 11,
    borderRadius: 10,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  drawerAdminBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.accentDark },
  drawerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
  },
  drawerUserName: { fontSize: 12, fontWeight: '800', color: COLORS.slate900 },
  drawerUserRole: { fontSize: 10, fontWeight: '700', color: COLORS.emerald700 },
  drawerLogoutBtn: { padding: 8, borderRadius: 8, backgroundColor: COLORS.rose50 },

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

export default ChaPortalScreen;

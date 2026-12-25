import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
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
  Camera,
  CheckCircle,
  DollarSign,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Scale,
  Truck,
  XCircle,
} from 'lucide-react-native';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import StatusBadge from '../../components/common/StatusBadge';
import RecordActions from '../../components/common/RecordActions';
import { SelectField } from '../../components/common/FormControls';
import { notify } from '../../components/common/Toast';

export const DriverHomeScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<'trips' | 'payments' | 'help'>('trips');
  const [tripsData, setTripsData] = useState<{ activeTrips: any[]; pastTrips: any[] }>({
    activeTrips: [],
    pastTrips: [],
  });
  const [paymentsData, setPaymentsData] = useState<{
    trips: any[];
    totals: { totalHire: number; totalAdvance: number; totalBalance: number };
  }>({
    trips: [],
    totals: { totalHire: 0, totalAdvance: 0, totalBalance: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [loadingBags, setLoadingBags] = useState<string>('100');
  const [grossWt, setGrossWt] = useState<string>('24500');
  const [tareWt, setTareWt] = useState<string>('9500');
  const [receiverName, setReceiverName] = useState<string>('');
  const [problemText, setProblemText] = useState<string>('');
  const [requestTripId, setRequestTripId] = useState<string>('');

  const fetchDriverData = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const [trRes, payRes] = await Promise.all([
        api.get('/driver/my-trips'),
        api.get('/driver/my-payments'),
      ]);
      if (trRes.data?.success) {
        const d = trRes.data.data;
        setTripsData(d);
        if (d.activeTrips?.length > 0 && !requestTripId) {
          setRequestTripId(String(d.activeTrips[0].id));
        }
      }
      if (payRes.data?.success) {
        setPaymentsData(payRes.data.data);
      }
    } catch (err: any) {
      notify.error(err?.response?.data?.message || 'Failed to load driver portal');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [requestTripId]);

  useEffect(() => {
    fetchDriverData();
  }, [fetchDriverData]);

  const handleRespondTrip = async (tripId: number, action: 'accept' | 'reject') => {
    try {
      const res = await api.post(`/driver/trips/${tripId}/respond`, { action });
      notify.success(res.data?.message || `Trip ${action}ed`);
      fetchDriverData(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message);
    }
  };

  const handleConfirmLoading = async (tripId: number) => {
    try {
      const res = await api.post(`/driver/trips/${tripId}/loading`, {
        loaded_bags: parseInt(loadingBags, 10) || 0,
        loading_photo: '/uploads/driver-loading-proof.jpg',
      });
      notify.success(res.data?.message || 'Loading confirmed');
      fetchDriverData(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message);
    }
  };

  const handleSaveWeighbridge = async (tripId: number, vehicleNo: string) => {
    if (saving) return;
    try {
      setSaving(true);
      const res = await api.post('/weighbridge', {
        slip_no: `WB-${Math.floor(1000 + Math.random() * 9000)}`,
        trip_id: tripId,
        weighbridge_name: 'Highway Kata Scale',
        vehicle_no: vehicleNo,
        material: 'Loaded Commodity',
        gross_wt: parseFloat(grossWt) || 0,
        tare_wt: parseFloat(tareWt) || 0,
        charges: 250,
      });
      notify.success(res.data?.message || 'Weighbridge entry saved');
      fetchDriverData(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (tripId: number, nextStatus: string) => {
    try {
      const res = await api.post(`/driver/trips/${tripId}/update-status`, {
        status: nextStatus,
        note: `Updated via Driver Mobile App`,
      });
      notify.success(res.data?.message || `Marked ${nextStatus}`);
      fetchDriverData(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message);
    }
  };

  const handleCompleteDelivery = async (tripId: number) => {
    try {
      const res = await api.post(`/driver/trips/${tripId}/delivery`, {
        pod_photo: '/uploads/pod-signed.jpg',
        receiver_name: receiverName || 'Consignee Representative',
      });
      notify.success(res.data?.message || 'Delivery completed');
      setReceiverName('');
      fetchDriverData(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message);
    }
  };

  const handleSendProblem = async () => {
    if (!requestTripId || !problemText.trim() || saving) return;
    try {
      setSaving(true);
      const res = await api.post(`/driver/trips/${requestTripId}/requests`, {
        issue_details: problemText.trim(),
      });
      notify.success(res.data?.message || 'Support request submitted');
      setProblemText('');
      fetchDriverData(true);
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.truckBadge}>
            <Truck size={18} color={COLORS.white} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Driver Portal</Text>
            <Text style={styles.headerSub}>
              {user?.name} ({user?.mobile || user?.email})
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => fetchDriverData()} style={styles.hdrBtn}>
            <RefreshCw size={16} color={COLORS.slate300} />
          </TouchableOpacity>
          <TouchableOpacity onPress={logout} style={[styles.hdrBtn, { backgroundColor: '#881337' }]}>
            <LogOut size={16} color={COLORS.rose200} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setTab('trips')}
          style={[styles.tabBtn, tab === 'trips' && styles.tabBtnActive]}
        >
          <Navigation size={14} color={tab === 'trips' ? COLORS.white : COLORS.slate400} />
          <Text style={[styles.tabText, tab === 'trips' && styles.tabTextActive]}>
            My Trips ({tripsData.activeTrips.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('payments')}
          style={[styles.tabBtn, tab === 'payments' && styles.tabBtnAmber]}
        >
          <DollarSign size={14} color={tab === 'payments' ? COLORS.white : COLORS.slate400} />
          <Text style={[styles.tabText, tab === 'payments' && styles.tabTextActive]}>
            Freight / Pay
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('help')}
          style={[styles.tabBtn, tab === 'help' && styles.tabBtnRose]}
        >
          <AlertTriangle size={14} color={tab === 'help' ? COLORS.white : COLORS.slate400} />
          <Text style={[styles.tabText, tab === 'help' && styles.tabTextActive]}>
            Breakdown
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchDriverData(true);
            }}
          />
        }
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.brand500} />
          </View>
        ) : tab === 'trips' ? (
          tripsData.activeTrips.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No active trips assigned right now.</Text>
            </View>
          ) : (
            tripsData.activeTrips.map((trip) => (
              <View key={trip.id} style={styles.tripCard}>
                <View style={styles.tripTop}>
                  <View>
                    <Text style={styles.tripNo}>{trip.trip_no}</Text>
                    <Text style={styles.tripMeta}>
                      {trip.vehicle_no} · {trip.party_name || 'Client'}
                    </Text>
                  </View>
                  <StatusBadge status={trip.status} />
                </View>

                <View style={styles.routeBox}>
                  <Text style={styles.routeText}>
                    From: <Text style={styles.whiteBold}>{trip.from_location}</Text>
                  </Text>
                  <Text style={styles.routeText}>
                    To: <Text style={styles.whiteBold}>{trip.to_location}</Text>
                  </Text>
                </View>

                {trip.status === 'Assigned' ? (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      onPress={() => handleRespondTrip(trip.id, 'accept')}
                      style={[styles.fullActionBtn, { backgroundColor: COLORS.emerald600, flex: 1 }]}
                    >
                      <CheckCircle size={15} color={COLORS.white} />
                      <Text style={styles.actionBtnText}>Accept Trip</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleRespondTrip(trip.id, 'reject')}
                      style={[styles.fullActionBtn, { backgroundColor: COLORS.rose700, paddingHorizontal: 14 }]}
                    >
                      <XCircle size={15} color={COLORS.white} />
                      <Text style={styles.actionBtnText}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {trip.status === 'Accepted' ? (
                  <View style={styles.stepBox}>
                    <Text style={styles.stepTitle}>Step 1: Confirm Cargo Loading</Text>
                    <View style={styles.inlineInputRow}>
                      <TextInput
                        value={loadingBags}
                        onChangeText={setLoadingBags}
                        keyboardType="numeric"
                        style={styles.darkInputSmall}
                      />
                      <Text style={styles.stepSub}>Total Bags / Boxes</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleConfirmLoading(trip.id)}
                      style={[styles.fullActionBtn, { backgroundColor: COLORS.brand600 }]}
                    >
                      <Camera size={15} color={COLORS.white} />
                      <Text style={styles.actionBtnText}>Confirm Loading & Verify</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {['Loaded', 'In Transit'].includes(trip.status) ? (
                  <View style={styles.stepBox}>
                    <Text style={[styles.stepTitle, { color: COLORS.amber200 }]}>
                      Step 2: Enter Weighbridge Gross & Tare Slip
                    </Text>
                    <View style={styles.actionRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.darkLabel}>Gross Weight (kg)</Text>
                        <TextInput
                          value={grossWt}
                          onChangeText={setGrossWt}
                          keyboardType="decimal-pad"
                          style={styles.darkInput}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.darkLabel}>Tare Weight (kg)</Text>
                        <TextInput
                          value={tareWt}
                          onChangeText={setTareWt}
                          keyboardType="decimal-pad"
                          style={styles.darkInput}
                        />
                      </View>
                    </View>
                    <Text style={styles.netCalc}>
                      Calculated Net Weight: {((parseFloat(grossWt) || 0) - (parseFloat(tareWt) || 0)).toLocaleString()} kg
                    </Text>
                    <TouchableOpacity
                      disabled={saving}
                      onPress={() => handleSaveWeighbridge(trip.id, trip.vehicle_no)}
                      style={[styles.fullActionBtn, { backgroundColor: COLORS.amber600 }]}
                    >
                      <Scale size={15} color={COLORS.white} />
                      <Text style={styles.actionBtnText}>Record Weighbridge Entry</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {(trip.weighbridge_slips || []).map((slip: any) => (
                  <View key={slip.id} style={styles.slipItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.slipTitle}>{slip.slip_no}</Text>
                      <Text style={styles.slipSub}>
                        {slip.gross_wt} kg gross · {slip.tare_wt} kg tare
                      </Text>
                    </View>
                    <StatusBadge status={slip.status} />
                    <RecordActions
                      resource="driver-weighbridge"
                      id={slip.id}
                      name={slip.slip_no}
                      allowOwned
                      onChanged={() => fetchDriverData(true)}
                      disableEdit={slip.status === 'Verified'}
                      disableDelete={slip.status === 'Verified'}
                    />
                  </View>
                ))}

                {trip.status === 'Loaded' ? (
                  <TouchableOpacity
                    onPress={() => handleStatusUpdate(trip.id, 'In Transit')}
                    style={[styles.fullActionBtn, { backgroundColor: COLORS.brand600 }]}
                  >
                    <Truck size={15} color={COLORS.white} />
                    <Text style={styles.actionBtnText}>Start Journey (Mark In Transit)</Text>
                  </TouchableOpacity>
                ) : null}

                {trip.status === 'In Transit' ? (
                  <TouchableOpacity
                    onPress={() => handleStatusUpdate(trip.id, 'Reached')}
                    style={[styles.fullActionBtn, { backgroundColor: COLORS.purple600 }]}
                  >
                    <MapPin size={15} color={COLORS.white} />
                    <Text style={styles.actionBtnText}>Arrived at Destination (Mark Reached)</Text>
                  </TouchableOpacity>
                ) : null}

                {trip.status === 'Reached' ? (
                  <TouchableOpacity
                    onPress={() => handleStatusUpdate(trip.id, 'Unloaded')}
                    style={[styles.fullActionBtn, { backgroundColor: COLORS.indigo600 }]}
                  >
                    <CheckCircle size={15} color={COLORS.white} />
                    <Text style={styles.actionBtnText}>Unloading Completed (Mark Unloaded)</Text>
                  </TouchableOpacity>
                ) : null}

                {trip.status === 'Unloaded' ? (
                  <View style={styles.stepBox}>
                    <Text style={[styles.stepTitle, { color: COLORS.emerald200 }]}>
                      Step 3: Complete Delivery & Receipt
                    </Text>
                    <TextInput
                      value={receiverName}
                      onChangeText={setReceiverName}
                      placeholder="Receiver Name / Consignee Representative"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.darkInput}
                    />
                    <TouchableOpacity
                      onPress={() => handleCompleteDelivery(trip.id)}
                      style={[styles.fullActionBtn, { backgroundColor: COLORS.emerald600 }]}
                    >
                      <CheckCircle size={15} color={COLORS.white} />
                      <Text style={styles.actionBtnText}>Confirm Delivery & Sign Off</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            ))
          )
        ) : tab === 'payments' ? (
          <View style={{ gap: 12 }}>
            <View style={styles.ledgerCard}>
              <Text style={styles.ledgerTitle}>Driver Freight Ledger & Balances</Text>
              <View style={styles.ledgerGrid}>
                <View style={styles.ledgerBox}>
                  <Text style={styles.darkLabel}>Total Freight</Text>
                  <Text style={styles.ledgerVal}>
                    ₹{Number(paymentsData.totals?.totalHire || 0).toLocaleString()}
                  </Text>
                </View>
                <View style={styles.ledgerBox}>
                  <Text style={[styles.darkLabel, { color: '#34d399' }]}>Advance Paid</Text>
                  <Text style={[styles.ledgerVal, { color: '#34d399' }]}>
                    ₹{Number(paymentsData.totals?.totalAdvance || 0).toLocaleString()}
                  </Text>
                </View>
                <View style={styles.ledgerBox}>
                  <Text style={[styles.darkLabel, { color: '#fb7185' }]}>Balance Due</Text>
                  <Text style={[styles.ledgerVal, { color: '#fb7185' }]}>
                    ₹{Number(paymentsData.totals?.totalBalance || 0).toLocaleString()}
                  </Text>
                </View>
              </View>
            </View>

            {paymentsData.trips.map((p) => (
              <View key={p.id} style={styles.payRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tripNo}>{p.trip_no}</Text>
                  <Text style={styles.tripMeta}>{p.vehicle_no}</Text>
                  <Text style={styles.routeText}>
                    {p.from_location} → {p.to_location}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.whiteBold}>
                    ₹{parseFloat(p.total_hire || 0).toLocaleString()}
                  </Text>
                  <Text style={{ fontSize: 10, color: '#34d399' }}>
                    Adv: ₹{parseFloat(p.advance_paid || 0).toLocaleString()}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#fb7185' }}>
                    Due: ₹{parseFloat(p.balance || 0).toLocaleString()}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <View style={styles.alertCard}>
              <View style={styles.actionRow}>
                <AlertTriangle size={18} color="#fb7185" />
                <Text style={styles.alertTitle}>Vehicle Breakdown / Emergency Support</Text>
              </View>
              <Text style={styles.stepSub}>
                If the vehicle encounters a breakdown, flat tyre, or inspection delay, submit a support request to head office.
              </Text>
            </View>

            <View style={styles.tripCard}>
              <SelectField
                label="Trip"
                value={requestTripId}
                options={tripsData.activeTrips.map((t) => ({
                  label: `${t.trip_no} (${t.vehicle_no})`,
                  value: String(t.id),
                }))}
                onChange={setRequestTripId}
              />
              <Text style={styles.darkLabel}>Problem Details / Comments:</Text>
              <TextInput
                value={problemText}
                onChangeText={setProblemText}
                multiline
                placeholder="e.g. Clutch plate failure on Mumbai Highway, mechanic dispatched..."
                placeholderTextColor={COLORS.slate400}
                style={[styles.darkInput, { minHeight: 90, textAlignVertical: 'top' }]}
              />
              <TouchableOpacity
                disabled={saving || !requestTripId || !problemText.trim()}
                onPress={handleSendProblem}
                style={[
                  styles.fullActionBtn,
                  { backgroundColor: COLORS.rose600 },
                  (saving || !requestTripId || !problemText.trim()) && { opacity: 0.5 },
                ]}
              >
                <AlertTriangle size={15} color={COLORS.white} />
                <Text style={styles.actionBtnText}>Submit Support Request</Text>
              </TouchableOpacity>
            </View>

            {tripsData.activeTrips.flatMap((trip) =>
              (trip.support_requests || []).map((req: any) => (
                <View key={req.id} style={styles.tripCard}>
                  <View style={styles.tripTop}>
                    <Text style={styles.tripNo}>{trip.trip_no}</Text>
                    <StatusBadge status={req.status} />
                  </View>
                  <Text style={styles.routeText}>{req.details}</Text>
                  <RecordActions
                    resource="driver-requests"
                    id={req.id}
                    name="support request"
                    allowOwned
                    onChanged={() => fetchDriverData(true)}
                    disableEdit={req.status !== 'pending'}
                    disableDelete={req.status !== 'pending'}
                  />
                </View>
              )),
            )}

            <View style={styles.hotlineCard}>
              <View>
                <Text style={styles.whiteBold}>Surat Head Office Hotline:</Text>
                <Text style={{ color: '#34d399', fontWeight: '800', fontSize: 13 }}>
                  +91 98250 12345
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => Linking.openURL('tel:+919825012345')}
                style={[styles.fullActionBtn, { backgroundColor: COLORS.emerald600, paddingHorizontal: 14 }]}
              >
                <Phone size={14} color={COLORS.white} />
                <Text style={styles.actionBtnText}>Call</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.slate900,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.slate800,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate700,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  truckBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.brand600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '900',
  },
  headerSub: {
    color: COLORS.slate400,
    fontSize: 11,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  hdrBtn: {
    padding: 8,
    borderRadius: 9,
    backgroundColor: COLORS.slate700,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 6,
    padding: 10,
    backgroundColor: COLORS.slate950,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate800,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.slate800,
  },
  tabBtnActive: {
    backgroundColor: COLORS.brand600,
  },
  tabBtnAmber: {
    backgroundColor: COLORS.amber600,
  },
  tabBtnRose: {
    backgroundColor: COLORS.rose600,
  },
  tabText: {
    color: COLORS.slate300,
    fontSize: 11,
    fontWeight: '800',
  },
  tabTextActive: {
    color: COLORS.white,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 12,
    paddingBottom: 28,
    gap: 12,
  },
  center: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyCard: {
    backgroundColor: COLORS.slate800,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.slate700,
  },
  emptyText: {
    color: COLORS.slate400,
    fontSize: 13,
  },
  tripCard: {
    backgroundColor: COLORS.slate800,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.slate700,
    gap: 10,
  },
  tripTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  tripNo: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '900',
  },
  tripMeta: {
    color: COLORS.slate400,
    fontSize: 11,
    marginTop: 2,
  },
  routeBox: {
    backgroundColor: COLORS.slate900,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  routeText: {
    color: COLORS.slate300,
    fontSize: 12,
  },
  whiteBold: {
    color: COLORS.white,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
  },
  actionBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  stepBox: {
    backgroundColor: COLORS.slate900,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate700,
    gap: 8,
  },
  stepTitle: {
    color: COLORS.brand200,
    fontSize: 12,
    fontWeight: '800',
  },
  stepSub: {
    color: COLORS.slate300,
    fontSize: 12,
  },
  inlineInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  darkInputSmall: {
    width: 90,
    backgroundColor: COLORS.slate800,
    borderWidth: 1,
    borderColor: COLORS.slate600,
    borderRadius: 8,
    padding: 8,
    color: COLORS.white,
    fontWeight: '800',
    textAlign: 'center',
  },
  darkInput: {
    backgroundColor: COLORS.slate800,
    borderWidth: 1,
    borderColor: COLORS.slate600,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  darkLabel: {
    fontSize: 11,
    color: COLORS.slate400,
    marginBottom: 4,
    fontWeight: '700',
  },
  netCalc: {
    color: '#34d399',
    fontSize: 12,
    fontWeight: '800',
  },
  slipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: COLORS.slate900,
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate700,
  },
  slipTitle: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  slipSub: {
    color: COLORS.slate400,
    fontSize: 11,
  },
  ledgerCard: {
    backgroundColor: COLORS.slate800,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.amber700,
    gap: 10,
  },
  ledgerTitle: {
    color: COLORS.amber200,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  ledgerGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  ledgerBox: {
    flex: 1,
    backgroundColor: COLORS.slate900,
    borderRadius: 10,
    padding: 9,
    alignItems: 'center',
  },
  ledgerVal: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },
  payRow: {
    backgroundColor: COLORS.slate800,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate700,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  alertCard: {
    backgroundColor: '#4c0519',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#881337',
    gap: 6,
  },
  alertTitle: {
    color: '#fda4af',
    fontSize: 14,
    fontWeight: '800',
  },
  hotlineCard: {
    backgroundColor: COLORS.slate800,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate700,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});

export default DriverHomeScreen;

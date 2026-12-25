import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../constants/theme';

const GREEN_STATUSES = new Set([
  'Approved', 'Delivered', 'Verified', 'Active', 'Paid', 'Completed',
  'Accepted', 'Realised', 'OOC', 'Out of charge', 'Cleared', 'Duty paid',
  'LEO Granted', 'Received', 'Closed', 'Empty Returned', 'Exempt', 'Ready',
  'Converted to SO', 'active', 'resolved',
]);

const AMBER_STATUSES = new Set([
  'Pending', 'Pending Approval', 'Draft', 'Assigned', 'Loading', 'Ordered',
  'Filed', 'BoE Filed', 'Pending Verification', 'Assessment', 'pending', 'open',
]);

const BLUE_STATUSES = new Set([
  'In Transit', 'Loaded', 'Sailed', 'Booked', 'Dispatched', 'Confirmed', 'Sent',
]);

const INDIGO_STATUSES = new Set([
  'Partially Paid', 'Partially Received', 'Query', 'Docs Pending', 'Expiring',
  'Balance Due', 'responded',
]);

const ROSE_STATUSES = new Set([
  'Rejected', 'Cancelled', 'Mismatch', 'Expired', 'Delayed', 'disabled',
  'Maintenance',
]);

export const StatusBadge: React.FC<{ status?: string | null }> = ({ status }) => {
  if (!status) return null;
  const s = String(status).trim();

  let bg = COLORS.slate100;
  let border = COLORS.slate200;
  let text = COLORS.slate700;

  if (GREEN_STATUSES.has(s)) {
    bg = COLORS.emerald50;
    border = COLORS.emerald200;
    text = COLORS.emerald700;
  } else if (AMBER_STATUSES.has(s)) {
    bg = COLORS.amber50;
    border = COLORS.amber200;
    text = COLORS.amber700;
  } else if (BLUE_STATUSES.has(s)) {
    bg = COLORS.brand50;
    border = COLORS.brand200;
    text = COLORS.brand700;
  } else if (INDIGO_STATUSES.has(s)) {
    bg = COLORS.indigo50;
    border = COLORS.indigo200;
    text = COLORS.indigo700;
  } else if (ROSE_STATUSES.has(s)) {
    bg = COLORS.rose50;
    border = COLORS.rose200;
    text = COLORS.rose700;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: border }]}>
      <View style={[styles.dot, { backgroundColor: text }]} />
      <Text style={[styles.label, { color: text }]} numberOfLines={1}>
        {s}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.8,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
});

export default StatusBadge;

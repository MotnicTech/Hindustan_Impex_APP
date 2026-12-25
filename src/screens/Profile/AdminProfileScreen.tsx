import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Building2,
  ChevronRight,
  Globe,
  LogOut,
  Mail,
  Phone,
  Settings,
  ShieldCheck,
  UserCircle,
} from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import { getApiBaseUrl } from '../../config/api';
import StatusBadge from '../../components/common/StatusBadge';
import PdfSettingsModal from '../../components/common/PdfSettings';

interface AdminProfileScreenProps {
  onOpenChaPreview?: () => void;
}

export const AdminProfileScreen: React.FC<AdminProfileScreenProps> = ({
  onOpenChaPreview,
}) => {
  const { user, logout, isSuperAdmin, hasPermission } = useAuth();
  const [pdfSettingsOpen, setPdfSettingsOpen] = useState(false);

  const handleConfirmLogout = () => {
    Alert.alert('Logout', 'Sign out of Hindustan Impex ERP?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Identity Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroAccent} />
        <View style={styles.heroBody}>
          <View style={styles.avatarRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {(user?.name || 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.name}>{user?.name || 'ERP User'}</Text>
              <Text style={styles.roleSub}>
                {user?.role_display || user?.roleDisplay || user?.role_name || 'Staff'}
              </Text>
            </View>
            {user?.status ? <StatusBadge status={user.status} /> : null}
          </View>

          <View style={styles.brandStrip}>
            <Image
              source={require('../../assets/h-logo.png')}
              style={styles.brandLogo}
              resizeMode="contain"
            />
            <View style={styles.flexOne}>
              <Text style={styles.brandTitle}>HINDUSTAN IMPEX ERP</Text>
              <Text style={styles.brandSub}>Authorized Enterprise Account</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Account Details */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Account Information</Text>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <UserCircle size={17} color={COLORS.accent} />
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.infoLabel}>Full Name</Text>
            <Text style={styles.infoValue}>{user?.name || '—'}</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Mail size={17} color={COLORS.accent} />
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.infoLabel}>Email Address</Text>
            <Text style={styles.infoValue}>{user?.email || '—'}</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Phone size={17} color={COLORS.accent} />
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.infoLabel}>Mobile Number</Text>
            <Text style={styles.infoValue}>{user?.mobile || '—'}</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Globe size={17} color={COLORS.accent} />
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.infoLabel}>Connected Server</Text>
            <Text style={styles.infoValue} numberOfLines={1}>
              {getApiBaseUrl()}
            </Text>
          </View>
        </View>
      </View>

      {/* Workspace Settings & Portals */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Preferences & Portals</Text>

        {isSuperAdmin || hasPermission('settings', 'edit') ? (
          <TouchableOpacity
            onPress={() => setPdfSettingsOpen(true)}
            style={styles.actionRow}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconBox}>
              <Settings size={17} color={COLORS.brand700} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.actionTitle}>Company & PDF Settings</Text>
              <Text style={styles.actionSub}>Manage company header, bank & GST on PDFs</Text>
            </View>
            <ChevronRight size={18} color={COLORS.slate400} />
          </TouchableOpacity>
        ) : null}

        {isSuperAdmin && onOpenChaPreview ? (
          <TouchableOpacity
            onPress={onOpenChaPreview}
            style={styles.actionRow}
            activeOpacity={0.75}
          >
            <View style={[styles.actionIconBox, { backgroundColor: COLORS.accentSoft }]}>
              <ShieldCheck size={17} color={COLORS.accent} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.actionTitle}>CHA Customs Portal Preview</Text>
              <Text style={styles.actionSub}>Switch view to external customs broker portal</Text>
            </View>
            <ChevronRight size={18} color={COLORS.slate400} />
          </TouchableOpacity>
        ) : null}

        <View style={styles.actionRow}>
          <View style={styles.actionIconBox}>
            <Building2 size={17} color={COLORS.slate600} />
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.actionTitle}>Application Version</Text>
            <Text style={styles.actionSub}>Hindustan Impex Mobile ERP v1.0.1</Text>
          </View>
        </View>
      </View>

      {/* Logout Button Inside Profile */}
      <TouchableOpacity
        onPress={handleConfirmLogout}
        style={styles.logoutBtn}
        activeOpacity={0.8}
      >
        <LogOut size={18} color={COLORS.white} />
        <Text style={styles.logoutText}>Logout from Account</Text>
      </TouchableOpacity>

      <PdfSettingsModal
        isOpen={pdfSettingsOpen}
        onClose={() => setPdfSettingsOpen(false)}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slate50 },
  content: { padding: 14, paddingBottom: 30, gap: 14 },
  flexOne: { flex: 1 },

  heroCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    overflow: 'hidden',
  },
  heroAccent: {
    height: 4,
    backgroundColor: COLORS.accent,
  },
  heroBody: {
    padding: 16,
    gap: 14,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.brand600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '900',
  },
  name: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  roleSub: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accentDark,
    marginTop: 2,
  },
  brandStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.slate50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 10,
  },
  brandLogo: {
    width: 34,
    height: 34,
  },
  brandTitle: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: COLORS.slate900,
  },
  brandSub: {
    fontSize: 12,
    color: COLORS.slate500,
    marginTop: 1,
  },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate500,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.slate900,
    marginTop: 1,
  },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  actionSub: {
    fontSize: 12,
    color: COLORS.slate500,
    marginTop: 1,
  },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.rose600,
    paddingVertical: 14,
    borderRadius: 14,
  },
  logoutText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
});

export default AdminProfileScreen;

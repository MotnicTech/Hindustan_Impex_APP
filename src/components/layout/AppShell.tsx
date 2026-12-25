import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Image,
  Modal as RNModal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Anchor,
  BarChart3,
  Building2,
  Car,
  Container as ContainerIcon,
  DollarSign,
  FileCheck,
  FileText,
  Folder,
  Globe,
  Home,
  LayoutDashboard,
  Menu,
  Package,
  Scale,
  ShieldCheck,
  Ship,
  ShoppingCart,
  Store,
  Truck,
  UserCheck,
  UserCircle,
  Warehouse,
  X,
} from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import { AdminRouteKey, RouteFilterState } from '../../types/erp';

export interface NavItemConfig {
  key: AdminRouteKey;
  label: string;
  permModule: string;
  icon: React.ComponentType<any>;
}

export const NAV_SECTIONS: Array<{ title: string; items: NavItemConfig[] }> = [
  {
    title: 'Trade & ERP',
    items: [
      { key: 'dashboard', label: 'Dashboard', permModule: 'dashboard', icon: LayoutDashboard },
      { key: 'exports', label: 'Exports', permModule: 'exports', icon: Globe },
      { key: 'imports', label: 'Imports', permModule: 'imports', icon: Anchor },
      { key: 'shipments', label: 'Shipments', permModule: 'shipments', icon: Ship },
      { key: 'purchases', label: 'Purchases', permModule: 'purchases', icon: ShoppingCart },
      { key: 'proformas', label: 'Proforma Invoices', permModule: 'sales', icon: FileText },
      { key: 'invoices', label: 'Invoices', permModule: 'sales', icon: FileText },
      { key: 'inventory', label: 'Inventory', permModule: 'inventory', icon: Warehouse },
      { key: 'products', label: 'Products & Grades', permModule: 'products', icon: Package },
      { key: 'customers', label: 'Customers', permModule: 'parties', icon: Building2 },
      { key: 'suppliers', label: 'Suppliers', permModule: 'parties', icon: Store },
    ],
  },
  {
    title: 'Transport & Fleet',
    items: [
      { key: 'transporters', label: 'Transporters', permModule: 'parties', icon: Truck },
      { key: 'vehicles', label: 'Vehicles', permModule: 'trips', icon: Car },
      { key: 'containers', label: 'Containers', permModule: 'shipments', icon: ContainerIcon },
      { key: 'chas', label: 'CHAs', permModule: 'parties', icon: ShieldCheck },
      { key: 'trips', label: 'Trips & Loading', permModule: 'trips', icon: Truck },
      { key: 'weighbridge', label: 'Weighbridge', permModule: 'weighbridge', icon: Scale },
      { key: 'eway-bills', label: 'E-Way Bills', permModule: 'eway', icon: FileCheck },
    ],
  },
  {
    title: 'Admin & MIS',
    items: [
      { key: 'payments', label: 'Payments & LC', permModule: 'payments', icon: DollarSign },
      { key: 'documents', label: 'Documents Vault', permModule: 'documents', icon: Folder },
      { key: 'reports', label: 'Reports & Profit', permModule: 'reports', icon: BarChart3 },
      { key: 'users', label: 'Users & Matrix', permModule: 'users', icon: UserCheck },
      { key: 'profile', label: 'My Profile', permModule: 'dashboard', icon: UserCircle },
    ],
  },
];

const BOTTOM_TABS: Array<{
  key: AdminRouteKey;
  label: string;
  permModule: string;
  icon: React.ComponentType<any>;
}> = [
  { key: 'dashboard', label: 'Dashboard', permModule: 'dashboard', icon: Home },
  { key: 'imports', label: 'Imports', permModule: 'imports', icon: Anchor },
  { key: 'exports', label: 'Exports', permModule: 'exports', icon: Globe },
  { key: 'shipments', label: 'Shipments', permModule: 'shipments', icon: Ship },
  { key: 'profile', label: 'Profile', permModule: 'dashboard', icon: UserCircle },
];

interface AppShellProps {
  currentRoute: AdminRouteKey;
  onNavigate: (route: AdminRouteKey, params?: RouteFilterState) => void;
  onOpenChaPreview?: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentRoute,
  onNavigate,
  onOpenChaPreview,
  children,
}) => {
  const { user, hasPermission, isSuperAdmin } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeItem =
    NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.key === currentRoute) ||
    NAV_SECTIONS[0].items[0];

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (currentRoute !== 'dashboard') {
        onNavigate('dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [drawerOpen, currentRoute, onNavigate]);

  const visibleBottomTabs = BOTTOM_TABS.filter(
    (tab) =>
      tab.key === 'dashboard' ||
      tab.key === 'profile' ||
      isSuperAdmin ||
      hasPermission(tab.permModule, 'view'),
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      {/* Top Navbar: Brand Logo on Left, Hamburger + Profile Avatar on Right */}
      <View style={styles.navbar}>
        <TouchableOpacity
          onPress={() => onNavigate('dashboard')}
          style={styles.headerBrand}
          activeOpacity={0.8}
        >
          <Image
            source={require('../../assets/h-logo.png')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <View style={styles.flexOne}>
            <Text style={styles.navBreadcrumb} numberOfLines={1}>
              HINDUSTAN IMPEX
            </Text>
            <Text style={styles.navTitle} numberOfLines={1}>
              {activeItem?.label || 'Dashboard'}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setDrawerOpen(true)}
          style={styles.headerIconBtn}
          accessibilityLabel="Open navigation menu"
        >
          <Menu size={19} color={COLORS.slate800} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onNavigate('profile')}
          style={styles.profileHeaderBtn}
          accessibilityLabel="Open Profile"
        >
          <Text style={styles.profileHeaderText}>
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      <View style={styles.contentArea}>{children}</View>

      {/* Floating Pill 5-Button Bottom Navigation Bar */}
      <View style={styles.bottomDockWrap}>
        <View style={styles.bottomBar}>
          {visibleBottomTabs.map((tab) => {
            const Icon = tab.icon;
            const active = currentRoute === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => onNavigate(tab.key)}
                style={styles.bottomTab}
                activeOpacity={0.75}
              >
                <View style={[styles.bottomIconWrap, active && styles.bottomIconWrapActive]}>
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.3 : 1.9}
                    color={active ? COLORS.accent : COLORS.slate600}
                  />
                </View>
                <Text
                  style={[styles.bottomLabel, active && styles.bottomLabelActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Navigation Drawer */}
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
                    style={styles.logo}
                    resizeMode="contain"
                  />
                  <View>
                    <Text style={styles.drawerBrandTitle}>HINDUSTAN</Text>
                    <Text style={styles.drawerBrandSub}>IMPEX ERP</Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setDrawerOpen(false)}
                  style={styles.drawerClose}
                >
                  <X size={18} color={COLORS.slate600} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.drawerScroll} showsVerticalScrollIndicator={false}>
                {NAV_SECTIONS.map((sec) => {
                  const visibleItems = sec.items.filter(
                    (it) =>
                      it.key === 'profile' ||
                      isSuperAdmin ||
                      hasPermission(it.permModule, 'view'),
                  );
                  if (visibleItems.length === 0) return null;
                  return (
                    <View key={sec.title} style={styles.sectionBlock}>
                      <Text style={styles.sectionTitle}>{sec.title}</Text>
                      {visibleItems.map((item) => {
                        const Icon = item.icon;
                        const active = currentRoute === item.key;
                        return (
                          <TouchableOpacity
                            key={item.key}
                            onPress={() => {
                              setDrawerOpen(false);
                              onNavigate(item.key);
                            }}
                            style={[styles.navItem, active && styles.navItemActive]}
                          >
                            <Icon
                              size={17}
                              color={active ? COLORS.accent : COLORS.slate400}
                            />
                            <Text
                              style={[
                                styles.navItemText,
                                active && styles.navItemTextActive,
                              ]}
                            >
                              {item.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  );
                })}

                {isSuperAdmin && onOpenChaPreview ? (
                  <TouchableOpacity
                    onPress={() => {
                      setDrawerOpen(false);
                      onOpenChaPreview();
                    }}
                    style={styles.chaPreviewBtn}
                  >
                    <ShieldCheck size={16} color={COLORS.indigo700} />
                    <Text style={styles.chaPreviewText}>Open CHA Portal Preview</Text>
                  </TouchableOpacity>
                ) : null}
              </ScrollView>

              {/* Drawer User Footer -> Opens Profile */}
              <TouchableOpacity
                onPress={() => {
                  setDrawerOpen(false);
                  onNavigate('profile');
                }}
                style={styles.drawerFooter}
                activeOpacity={0.8}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {(user?.name || 'U').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {user?.name || 'User'}
                  </Text>
                  <Text style={styles.userRole} numberOfLines={1}>
                    {user?.role_display || user?.role_name || 'Staff'} · View Profile
                  </Text>
                </View>
              </TouchableOpacity>
            </SafeAreaView>
          </View>
          <TouchableOpacity
            style={styles.drawerBackdropTouch}
            activeOpacity={1}
            onPress={() => setDrawerOpen(false)}
          />
        </View>
      </RNModal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.slate50,
  },
  flexOne: {
    flex: 1,
  },
  navbar: {
    height: 62,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBrand: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerLogo: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  navBreadcrumb: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.accent,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.slate900,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.slate100,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1.5,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileHeaderText: {
    color: COLORS.accent,
    fontSize: 15,
    fontWeight: '900',
  },
  contentArea: {
    flex: 1,
    backgroundColor: COLORS.slate50,
  },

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
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  bottomIconWrap: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  bottomIconWrapActive: {
    backgroundColor: COLORS.accentSoft,
  },
  bottomLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.slate600,
  },
  bottomLabelActive: {
    color: COLORS.accent,
    fontWeight: '800',
  },

  // Drawer
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  drawerPanel: {
    width: 284,
    backgroundColor: COLORS.white,
    borderRightWidth: 1,
    borderRightColor: COLORS.slate200,
  },
  drawerBackdropTouch: {
    flex: 1,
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
  drawerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  drawerBrandTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
    color: '#1C1F23',
  },
  drawerBrandSub: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#C26A2B',
  },
  logo: {
    height: 40,
    width: 40,
  },
  drawerClose: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: COLORS.slate100,
  },
  drawerScroll: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  sectionBlock: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: COLORS.slate400,
    paddingHorizontal: 10,
    marginBottom: 5,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 2,
  },
  navItemActive: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  navItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.slate600,
  },
  navItemTextActive: {
    color: COLORS.accentDark,
    fontWeight: '800',
  },
  chaPreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    marginBottom: 16,
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.indigo50,
    borderWidth: 1,
    borderColor: COLORS.indigo200,
  },
  chaPreviewText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.indigo700,
  },
  drawerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
    backgroundColor: COLORS.slate50,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1.5,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '900',
  },
  userName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  userRole: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.emerald700,
  },
});

export default AppShell;

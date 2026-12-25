import React, { useState } from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ToastContainer } from './src/components/common/Toast';
import AppShell from './src/components/layout/AppShell';
import LoginScreen from './src/screens/Auth/LoginScreen';
import DriverHomeScreen from './src/screens/DriverApp/DriverHomeScreen';
import ChaPortalScreen from './src/screens/CHAs/ChaPortalScreen';
import DashboardScreen from './src/screens/Dashboard/DashboardScreen';
import ExportsScreen from './src/screens/Exports/ExportsScreen';
import ImportsScreen from './src/screens/Imports/ImportsScreen';
import ShipmentsScreen from './src/screens/Shipments/ShipmentsScreen';
import PurchasesScreen from './src/screens/Purchases/PurchasesScreen';
import ProformaListScreen from './src/screens/Sales/ProformaListScreen';
import InvoicesListScreen from './src/screens/Sales/InvoicesListScreen';
import InventoryScreen from './src/screens/Inventory/InventoryScreen';
import ProductsScreen from './src/screens/Products/ProductsScreen';
import PartiesScreen from './src/screens/Parties/PartiesScreen';
import VehiclesScreen from './src/screens/Vehicles/VehiclesScreen';
import ContainersScreen from './src/screens/Containers/ContainersScreen';
import CHAsScreen from './src/screens/CHAs/CHAsScreen';
import TripsScreen from './src/screens/Trips/TripsScreen';
import WeighbridgeScreen from './src/screens/Weighbridge/WeighbridgeScreen';
import EWayBillsScreen from './src/screens/EWayBills/EWayBillsScreen';
import PaymentsScreen from './src/screens/Payments/PaymentsScreen';
import DocumentsHubScreen from './src/screens/Documents/DocumentsHubScreen';
import ReportsHubScreen from './src/screens/Reports/ReportsHubScreen';
import UsersScreen from './src/screens/Users/UsersScreen';
import AdminProfileScreen from './src/screens/Profile/AdminProfileScreen';
import { COLORS } from './src/constants/theme';
import { AdminRouteKey, RouteFilterState } from './src/types/erp';

const RootNavigator: React.FC = () => {
  const { user, loading, isDriver, isCha, isSuperAdmin } = useAuth();
  const [route, setRoute] = useState<AdminRouteKey>('dashboard');
  const [routeParams, setRouteParams] = useState<RouteFilterState>({});
  const [chaPreview, setChaPreview] = useState(false);

  const navigate = (nextRoute: AdminRouteKey, params: RouteFilterState = {}) => {
    setRoute(nextRoute);
    setRouteParams(params);
  };

  if (loading) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.brand600} />
        <Text style={styles.splashText}>Loading Hindustan Impex ERP...</Text>
      </View>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (isDriver) {
    return <DriverHomeScreen />;
  }

  if (isCha || (isSuperAdmin && chaPreview)) {
    return <ChaPortalScreen onExitPreview={() => setChaPreview(false)} />;
  }

  const renderScreen = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardScreen onNavigate={navigate} />;
      case 'exports':
        return <ExportsScreen />;
      case 'imports':
        return <ImportsScreen />;
      case 'shipments':
        return <ShipmentsScreen initialId={routeParams.id} />;
      case 'purchases':
        return <PurchasesScreen />;
      case 'proformas':
        return <ProformaListScreen />;
      case 'invoices':
        return <InvoicesListScreen />;
      case 'inventory':
        return <InventoryScreen />;
      case 'products':
        return <ProductsScreen />;
      case 'customers':
        return <PartiesScreen mode="customer" onNavigate={navigate} />;
      case 'suppliers':
        return <PartiesScreen mode="supplier" onNavigate={navigate} />;
      case 'transporters':
        return <PartiesScreen mode="transporter" onNavigate={navigate} />;
      case 'parties':
        return <PartiesScreen mode="all" onNavigate={navigate} />;
      case 'vehicles':
        return <VehiclesScreen initialTransporterId={routeParams.transporter_id} />;
      case 'containers':
        return <ContainersScreen />;
      case 'chas':
        return <CHAsScreen />;
      case 'trips':
        return <TripsScreen />;
      case 'weighbridge':
        return <WeighbridgeScreen />;
      case 'eway-bills':
        return <EWayBillsScreen />;
      case 'payments':
        return <PaymentsScreen />;
      case 'documents':
        return <DocumentsHubScreen />;
      case 'reports':
        return <ReportsHubScreen />;
      case 'users':
        return <UsersScreen />;
      case 'profile':
        return <AdminProfileScreen onOpenChaPreview={() => setChaPreview(true)} />;
      default:
        return <DashboardScreen onNavigate={navigate} />;
    }
  };

  return (
    <AppShell
      currentRoute={route}
      onNavigate={navigate}
      onOpenChaPreview={() => setChaPreview(true)}
    >
      {renderScreen()}
    </AppShell>
  );
};

export function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <AuthProvider>
        <View style={{ flex: 1 }}>
          <RootNavigator />
          <ToastContainer />
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.slate50,
    gap: 10,
  },
  splashText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate600,
  },
});

export default App;

# Web vs APP Feature Comparison Checklist — Hindustan Impex ERP

Single Source of Truth: `/Users/priyankpatel/Desktop/Hindustan-Impex/Hindustan-Impex/frontend` + `backend`  
Target Mobile App: `/Users/priyankpatel/Desktop/Hindustan-Impex/Hindustan-Impex/APP`

---

## 1. Architecture, Theme & Core Infrastructure

| Area | Web Feature (`frontend/`) | APP Equivalent (`APP/`) | Status |
|---|---|---|---|
| Auth & Session | `POST /api/auth/login`, `GET /api/auth/me`, `localStorage erp_token`, 401 auto-logout | `src/context/AuthContext.tsx` + `AsyncStorage` `erp_token` + 401 auto-logout | Implemented & Verified |
| Live API Configuration | Vite `/api` proxy to Express backend | `src/config/api.ts` defaults to `https://erp.hindustanimpex.org/api` + live URL switcher on Login | Implemented & Verified |
| Role Routing | `super_admin`, `employee`, `driver`, `cha_user` (`cha_id`) | Identical role gating & portal switching in `App.tsx` + `AuthContext.tsx` | Implemented & Verified |
| Brand Theme | Sky-blue `#0284c7`/`#0369a1`/`#075985`, Slate `#0f172a`/`#f8fafc`, white `#ffffff` cards | Matching `src/constants/theme.ts` tokens & native mobile cards | Implemented |
| Navigation Shell | 3 Sidebar sections (`Trade & ERP`, `Transport & Fleet`, `Admin & MIS`) + Drawer | `src/components/layout/AppShell.tsx` drawer sidebar + Android `BackHandler` + active breadcrumbs | Implemented |
| Universal Record Actions | `RecordActions` (`GET/PATCH/DELETE /api/records/:resource/:id`) | `src/components/common/RecordActions.tsx` edit/delete modal with permission & status guards | Implemented & Verified |
| Document Items & Math | `DocumentItems` row builder | `src/components/common/DocumentItems.tsx` with grade/UOM/qty/rate/tax math | Implemented |
| PDF Viewer / Download | Blob/direct `?token=` download | `src/components/common/DocumentViewerModal.tsx` (`WebView` + `?token=` URL & external open) | Implemented |
| PDF / Company Settings | `GET/PUT /api/masters/company?for_pdf=1` | `src/components/common/PdfSettings.tsx` modal | Implemented & Verified |

---

## 2. All 26 Web Modules & Portals Mapped 1:1 in `APP/src/`

| # | Module / Screen | Web File | Backend API Prefix | Implemented APP Screen | Status |
|---|---|---|---|---|---|
| 1 | Login | `Login.jsx` | `/api/auth` | `src/screens/Auth/LoginScreen.tsx` | Implemented & Tested |
| 2 | Executive Dashboard | `Dashboard.jsx` | `/api/dashboard/stats` | `src/screens/Dashboard/DashboardScreen.tsx` | Implemented & Tested |
| 3 | Customers | `CustomersList.jsx` | `/api/parties` | `src/screens/Parties/PartiesScreen.tsx` (`mode="customer"`) | Implemented & Tested |
| 4 | Suppliers | `SuppliersList.jsx` | `/api/parties` | `src/screens/Parties/PartiesScreen.tsx` (`mode="supplier"`) | Implemented & Tested |
| 5 | Transporters | `TransportersList.jsx` | `/api/parties` | `src/screens/Parties/PartiesScreen.tsx` (`mode="transporter"`) | Implemented & Tested |
| 6 | Vehicles & Fleet | `VehiclesList.jsx` | `/api/vehicles` | `src/screens/Vehicles/VehiclesScreen.tsx` | Implemented & Tested |
| 7 | Containers | `ContainersList.jsx` | `/api/containers` | `src/screens/Containers/ContainersScreen.tsx` | Implemented & Tested |
| 8 | CHA Management | `CHAsList.jsx` | `/api/chas` | `src/screens/CHAs/CHAsScreen.tsx` | Implemented & Tested |
| 9 | CHA Portal | `ChaPortal.jsx` | `/api/chas/portal/*` | `src/screens/CHAs/ChaPortalScreen.tsx` | Implemented & Tested |
| 10 | Products & Grades | `ProductsList.jsx` | `/api/products` | `src/screens/Products/ProductsScreen.tsx` | Implemented & Tested |
| 11 | Purchases (PO & GRN) | `PurchasesList.jsx` | `/api/purchases` | `src/screens/Purchases/PurchasesScreen.tsx` | Implemented & Tested |
| 12 | Proforma Invoices | `ProformaList.jsx` | `/api/sales/proformas` | `src/screens/Sales/ProformaListScreen.tsx` | Implemented & Tested |
| 13 | Commercial & Local Invoices | `InvoicesList.jsx` | `/api/sales/invoices` | `src/screens/Sales/InvoicesListScreen.tsx` | Implemented & Tested |
| 14 | Exports & Customs | `ExportsList.jsx` | `/api/exports` | `src/screens/Exports/ExportsScreen.tsx` | Implemented & Tested |
| 15 | Imports & BoE | `ImportsList.jsx` | `/api/imports` | `src/screens/Imports/ImportsScreen.tsx` | Implemented & Tested |
| 16 | Shipments Tracking | `ShipmentsList.jsx` | `/api/shipments` | `src/screens/Shipments/ShipmentsScreen.tsx` | Implemented & Tested |
| 17 | Inventory & Cold Storage | `InventoryList.jsx` | `/api/inventory/*` | `src/screens/Inventory/InventoryScreen.tsx` | Implemented & Tested |
| 18 | Trips & Loading Slips | `TripsList.jsx` | `/api/trips` | `src/screens/Trips/TripsScreen.tsx` | Implemented & Tested |
| 19 | Weighbridge & Tolls | `WeighbridgeList.jsx` | `/api/weighbridge` | `src/screens/Weighbridge/WeighbridgeScreen.tsx` | Implemented & Tested |
| 20 | E-Way Bills | `EWayBillsList.jsx` | `/api/eway` | `src/screens/EWayBills/EWayBillsScreen.tsx` | Implemented & Tested |
| 21 | Payments & LC | `PaymentsList.jsx` | `/api/payments` | `src/screens/Payments/PaymentsScreen.tsx` | Implemented & Tested |
| 22 | Documents Vault | `DocumentsHub.jsx` | `/api/documents` | `src/screens/Documents/DocumentsHubScreen.tsx` | Implemented & Tested |
| 23 | Reports & Analytics | `ReportsHub.jsx` | `/api/reports/*` | `src/screens/Reports/ReportsHubScreen.tsx` | Implemented & Tested |
| 24 | Users & Access Control | `UsersList.jsx` | `/api/users` | `src/screens/Users/UsersScreen.tsx` | Implemented & Tested |
| 25 | Driver Mobile Portal | `DriverHome.jsx` | `/api/driver/*` | `src/screens/DriverApp/DriverHomeScreen.tsx` | Implemented & Tested |
| 26 | Parties Unified | `PartiesList.jsx` | `/api/parties` | `src/screens/Parties/PartiesScreen.tsx` (`mode="all"`) | Implemented & Tested |

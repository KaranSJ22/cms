# Frontend Developer Guide (`frontend/cms-frontend`)

Step-by-step guide for ISRO developers adding new pages, wiring routes and role permissions, and following the feature-slice structure in **CanteenMitra (`cms-frontend`)**.

> **Related Docs:** [Maintainers Guide](maintainers-guide.md) · [Backend Developer Guide](backend-developer-guide.md) · [Feature Integration Guide](feature-integration-guide.md) · [Frontend Architecture](../architecture/frontend-architecture.md) · [Coding Standards](coding-standards.md)

---

## 1. Folder Structure & Where Each File Goes

```text
frontend/cms-frontend/
├── index.html                          # Initial HTML shell & fallback <title>
└── src/
    ├── index.css                       # SINGLE source for Tailwind v4 @theme tokens & .cms-* classes
    ├── config/
    │   ├── siteContent.js              # SINGLE source for branding, nav labels, page titles/badges, status labels
    │   ├── app.config.js               # API base URL, storage keys, re-exported app name
    │   └── axios.js                    # Shared Axios instance (JWT, X-Correlation-ID, 401 redirect)
    ├── components/
    │   ├── common/                     # Reusable UI across features (PageHeader, Modal, ConfirmDialog, StatCard, StatusBadge, SearchInput, ServerPagination)
    │   ├── layout/                     # Shell chrome (ISROHeader.jsx, AppSidebar.jsx + ICON_MAP)
    │   └── ui/                         # Low-level primitives (PrimaryBtn, GhostBtn, DangerBtn, SuccessBtn, FieldLabel, LightInput, PanelInput, SelectField)
    ├── contexts/
    │   └── AuthContext.jsx             # Logged-in user, customer profile, activeCanteenId, login/logout
    ├── hooks/
    │   ├── useAuth.js                  # Access user, customer, activeCanteenId, setActiveCanteenId
    │   └── usePermissions.js           # Role helpers (isAdmin, isCanteenManager, isCanteenAssistant, isCanteenStaff, isCanteenWorker, etc.)
    ├── layouts/
    │   ├── AppLayout.jsx               # Authenticated shell (ISROHeader + AppSidebar + <Outlet />)
    │   ├── AuthLayout.jsx              # Login shell
    │   └── StaffTerminalLayout.jsx     # Full-screen counter terminal shell
    ├── routes/
    │   ├── AppRoutes.jsx               # Lazy page imports + <Route> definitions + <ProtectedRoute>
    │   ├── ProtectedRoute.jsx          # Auth + allowedRoles / requirePermission guard
    │   └── routeConfig.js              # Role-based sidebar tabs + getDefaultTab()
    ├── utils/
    │   ├── roles.js                    # ROLES (SYSADM, CNTMGR, CNTAST, CNTSTF), STAFF_ROLES, canAccessCanteen()
    │   ├── constants.js                # ROLE_META display labels & shared UI constants
    │   ├── date.js / currency.js / formatters.js
    └── features/
        └── <feature>/                  # Self-contained Feature Slice
            ├── api/<feature>Api.js     # Axios calls to backend /api/<feature>
            ├── hooks/use<Feature>.js   # State, data fetching, mutations, canteen scoping
            ├── components/             # Feature-specific modals, tables, filters
            └── pages/<Feature>Page.jsx # Page view wired into AppRoutes.jsx
```

**Rule of thumb:**
- If something belongs to **one domain** (e.g., Grocery API calls, Grocery table, Grocery modal, Grocery page), it stays inside `src/features/<feature>/`.
- If it is **shared across 2+ features**, put UI components in `src/components/common/` or `src/components/ui/`, copy in `src/config/siteContent.js`, and styling in `src/index.css`.

---

## 2. Standard Flow to Add Any New Page

![Frontend Structure Overview](../Diagrams/developers/frontend.png)

*(For editing existing page titles, branding text, Tailwind theme tokens, or status labels without building a new feature, see the [Maintainers Guide](maintainers-guide.md).)*

Follow these 6 ordered steps whenever adding a new page:

1. **API Layer (`src/features/<feature>/api/<feature>Api.js`):** Import `api` from `../../../config/axios`. Never instantiate raw `axios` or build manual auth headers.
2. **State Hook (`src/features/<feature>/hooks/use<Feature>.js`):** Keep `useState`/`useEffect`/mutations out of JSX pages. Read `activeCanteenId` from `useAuth()` when data is canteen-scoped.
3. **Register Copy & Header (`src/config/siteContent.js`):** Add a label in `NAV_CONTENT.TAB_LABELS` and header metadata in `PAGE_HEADERS`.
4. **Build Page & Feature Components (`src/features/<feature>/pages/<Feature>Page.jsx`):**
   - Start the page with `<PageHeader pageKey="<key>" ... />` (automatically loads `title`, `subtitle`, `badge`, and updates `document.title`).
   - Reuse `<PrimaryBtn>`, `<GhostBtn>`, `<DangerBtn>`, `<SuccessBtn>`, `<StatCard>`, `<StatusBadge>`, `<Modal>`, and `.cms-*` CSS classes instead of duplicating raw Tailwind strings.
5. **Wire Route & Guard (`src/routes/AppRoutes.jsx`):** Lazy-load the page and wrap `<Route>` in `<ProtectedRoute allowedRoles={...}>` (or `requirePermission="..."`).
6. **Wire Sidebar Tab (`src/routes/routeConfig.js` & `AppSidebar.jsx`):** Add `{ key, label: T[...], category, icon }` to the appropriate role nav array(s) (`CANTEEN_MANAGER_NAV`, `CANTEEN_ASSISTANT_NAV`, `CANTEEN_STAFF_NAV`, `ADMIN_NAV`, etc.) and ensure `icon` exists in `ICON_MAP` inside `AppSidebar.jsx`.

---

## 3. Worked Example Blueprint (Not Implemented): Grocery Management

Suppose you want to add **Grocery Management** for canteen operators (`CNTSTF`, `CNTAST`, `CNTMGR`), where:
- **Manager (`CNTMGR`)** configures grocery catalog items, approves stock adjustments/purchase requests, and views full audit logs.
- **Assistant (`CNTAST`)** records stock receipts (inward stock) and submits adjustment/replenishment entries.
- **Staff (`CNTSTF`)** views current stock and logs daily kitchen grocery usage/consumption.

### 3.1 Folder & Files to Create

```text
frontend/cms-frontend/src/features/grocery/
├── api/
│   └── groceryApi.js                 # Calls /api/grocery/* endpoints via src/config/axios.js
├── hooks/
│   └── useGrocery.js                 # Loads stock list, handles filters, create/consume/approve mutations
├── components/
│   ├── GroceryStockTable.jsx         # Stock table with role-aware action buttons
│   ├── GroceryUsageModal.jsx         # Staff/Assistant modal to log daily consumption or inward stock
│   └── GroceryItemFormModal.jsx      # Manager modal to add/edit grocery master item & reorder level
└── pages/
    └── GroceryPage.jsx               # Page shell rendered at /grocery
```

### 3.2 Exact Code Conventions for Each File

#### Step A — Add Static Copy in `src/config/siteContent.js`

```js
// Inside NAV_CONTENT.TAB_LABELS:
grocery: 'Grocery & Inventory',

// Inside PAGE_HEADERS:
grocery: {
  tabTitle: 'Grocery & Inventory',
  badge: 'OPERATIONS & INVENTORY',
  badgeVariant: 'orange',
  title: 'Grocery & Kitchen Stock',
  subtitle: 'Track raw ingredients, record daily kitchen consumption, inward stock receipts, and manager approvals.',
},
```

*(If you need a dedicated styling rule shared across grocery cards or low-stock alerts, add `.cms-alert-lowstock` inside `@layer components` in `src/index.css`.)*

#### Step B — API File (`src/features/grocery/api/groceryApi.js`)

```js
import api from '../../../config/axios';

export const groceryApi = {
  getStock: async (canteenId) => {
    const res = await api.get('/grocery', { params: { canteenId } });
    return res.data?.DATA || [];
  },
  createItem: async (payload) => {
    const res = await api.post('/grocery/items', payload);
    return res.data?.DATA;
  },
  logMovement: async (itemId, payload) => {
    const res = await api.post(`/grocery/items/${itemId}/movements`, payload);
    return res.data?.DATA;
  },
  approveAdjustment: async (movementId) => {
    const res = await api.patch(`/grocery/movements/${movementId}/approve`);
    return res.data?.DATA;
  },
};
```

#### Step C — Permission Flags (`src/hooks/usePermissions.js`) *(Optional convenience shortcuts)*

Already available out of the box from `usePermissions()`:
- `perms.isCanteenManager` (`CNTMGR`)
- `perms.isCanteenAssistant` (`CNTAST`)
- `perms.isCanteenStaff` (`CNTSTF`)
- `perms.isCanteenWorker` (any of `CNTMGR`, `CNTAST`, `CNTSTF`)

If desired, add semantic capability flags in `usePermissions.js` so components stay readable:
```js
const canLogGroceryUsage = isCanteenWorker;              // CNTMGR, CNTAST, CNTSTF
const canReceiveGroceryStock = canManageMenu;            // CNTMGR, CNTAST
const canManageGroceryCatalog = isCanteenManager;        // CNTMGR only
```

#### Step D — Page Component (`src/features/grocery/pages/GroceryPage.jsx`)

```jsx
import { CubeIcon, PlusIcon } from '@heroicons/react/24/outline';
import PageHeader from '../../../components/common/PageHeader';
import StatCard from '../../../components/common/StatCard';
import { PrimaryBtn } from '../../../components/ui/Buttons';
import { useAuth } from '../../../hooks/useAuth';
import { usePermissions } from '../../../hooks/usePermissions';
import { useGrocery } from '../hooks/useGrocery';

export default function GroceryPage() {
  const { activeCanteenId } = useAuth();
  const perms = usePermissions();
  const { items, loading, openItemModal, openUsageModal } = useGrocery(activeCanteenId);

  return (
    <div className="space-y-6 font-inter">
      <PageHeader
        pageKey="grocery"
        icon={CubeIcon}
        actions={
          perms.isCanteenManager && (
            <PrimaryBtn onClick={openItemModal} className="w-auto rounded-xl">
              <PlusIcon className="w-4 h-4" />
              Add Grocery Item
            </PrimaryBtn>
          )
        }
      />

      {/* Use .cms-card / StatCard and render GroceryStockTable with role-gated actions:
          - CNTSTF / CNTAST / CNTMGR: "Log Usage" -> openUsageModal(item, 'OUT')
          - CNTAST / CNTMGR: "Add Stock" -> openUsageModal(item, 'IN')
          - CNTMGR only: "Approve Adjustment" / "Edit Item" */}
    </div>
  );
}
```

#### Step E — Wire Routing (`src/routes/AppRoutes.jsx`)

```jsx
// 1. Lazy import
const GroceryPage = lazy(() => import('../features/grocery/pages/GroceryPage'))

// 2. Route inside <ProtectedRoute><AppLayout /></ProtectedRoute>
<Route
  path="/grocery"
  element={
    <ProtectedRoute allowedRoles={STAFF_ROLES}>
      <PageSuspense><GroceryPage /></PageSuspense>
    </ProtectedRoute>
  }
/>
```

#### Step F — Wire Navigation (`src/routes/routeConfig.js` & `src/components/layout/AppSidebar.jsx`)

Add `{ key: 'grocery', label: T.grocery, category: 'operations', icon: 'CubeIcon' }` to:
- `CANTEEN_MANAGER_NAV`
- `CANTEEN_ASSISTANT_NAV`
- `CANTEEN_STAFF_NAV`

*(Note: `CubeIcon` is already imported and registered in `ICON_MAP` in `src/components/layout/AppSidebar.jsx`. If you pick a brand-new Heroicon, add it to `ICON_MAP` in `AppSidebar.jsx` or the sidebar falls back to `Squares2X2Icon`.)*

---

## 4. Verification Before Completing Any Frontend Change

```bash
cd frontend/cms-frontend
npm run lint     # Verify 0 new ESLint errors or hook dependency warnings
npm run build    # Verify Vite + Tailwind v4 compiles @theme, .cms-* rules, and lazy chunks cleanly
```

> **Security Reminder:** Frontend checks (`ProtectedRoute`, `perms.isCanteenManager`) only control UI visibility. Always enforce the real role & canteen-scope checks on the backend routes and services (`authorizeCanteenRoles` / `STAFF_ROLES`).

# Tirtha Kshetra Digital Platform - Project Status

## Current Development Phase
Phase R1 - Trustee Onboarding System (MIGRATED TO REAL PROJECT AND VERIFIED)

---

## Active Project Path
D:\Tirtha Kshetra Digital Platform

No active development should use Codex worktree paths. Previous Phase R1 changes were migrated into the real project folder on 2026-05-17.

---

## Running Services
- Backend API: http://localhost:5000
- Admin Panel: http://localhost:3000/login
- Expo / Mobile Metro: http://localhost:8081

Environment keys verified:
- Backend: PORT=5000
- Admin Panel: NEXT_PUBLIC_API_URL=http://localhost:5000/api
- Mobile: EXPO_PUBLIC_API_URL=http://localhost:5000/api

---

## Phase R1 Completed Features
- Trustee enquiry / verification request submission.
- Super Admin trustee application review API.
- Trustee application status flow: pending, field_verification, approved, rejected.
- Approved trustee account activation through users table.
- Role redirect metadata from backend auth responses.
- Staff login redirects:
  - Super Admin -> /super-admin/dashboard
  - Trustee -> /trustee/dashboard
  - Operator -> /operator/dashboard
- Admin panel trustee verification screen at /trustee-applications.
- Role landing routes for Super Admin, Trustee, and Operator dashboards.
- Sidebar item for Trustee Reviews, visible only to Super Admin.
- Mobile Home trustee enquiry modal wired to dynamic API.
- Backend startup hardened so missing Google OAuth env vars do not crash API startup.
- Admin build hardened by removing network-dependent Google font fetching.
- Lint/runtime fixes applied for real project verification.

---

## Migrated / Modified Files
- .gitignore
- PROJECT_STATUS.md
- backend/config/db.js
- backend/config/passport.js
- backend/controllers/authController.js
- backend/controllers/trusteeApplicationController.js
- backend/index.js
- backend/initDb.js
- backend/migrate_r1.js
- backend/models/trusteeApplicationModel.js
- backend/routes/trusteeApplications.js
- admin-panel/eslint.config.mjs
- admin-panel/src/app/layout.tsx
- admin-panel/src/app/login/page.tsx
- admin-panel/src/app/settings/page.tsx
- admin-panel/src/app/super-admin/dashboard/page.tsx
- admin-panel/src/app/trustee/dashboard/page.tsx
- admin-panel/src/app/operator/dashboard/page.tsx
- admin-panel/src/app/trustee-applications/page.tsx
- admin-panel/src/components/layout/AppLayout.tsx
- admin-panel/src/components/layout/Sidebar.tsx
- admin-panel/src/lib/api.js
- mobile/eslint.config.mjs
- mobile/package.json
- mobile/src/api/services.js
- mobile/src/screens/DonationScreen.js
- mobile/src/screens/HomeScreen.js
- mobile/src/screens/StayBookingScreen.js

Note: backend/controllers/statsController.js already had local modifications in the real project before migration and was not part of Phase R1 migration.

---

## Verification Completed From Real Project
- npm install --legacy-peer-deps completed in backend, admin-panel, and mobile.
- node backend/migrate_r1.js completed successfully.
- node backend/test-rbac.js passed.
- admin-panel npm run build passed.
- admin-panel npm run lint completed with warnings only and 0 errors.
- mobile npm run lint completed with warnings only and 0 errors.
- Backend health check passed: GET http://localhost:5000/
- Admin route check passed: GET http://localhost:3000/login
- Expo route check passed: GET http://localhost:8081
- API smoke test passed:
  - Admin login and /super-admin/dashboard redirect metadata.
  - Trustee login and /trustee/dashboard redirect metadata.
  - Operator login and /operator/dashboard redirect metadata.
  - Trustee enquiry submission.
  - Super Admin trustee application list.
  - Super Admin trustee application review.
  - Existing temples API.
  - Existing aarti API.
  - Existing events API.
  - Existing workflow all-requests API.

---

## Remaining Warnings / Notes
- Admin and mobile lint still report non-blocking warnings from older code such as unused imports and hook dependency warnings.
- npm audit reports existing dependency vulnerabilities; no forced audit fix was applied because that may introduce breaking dependency upgrades.
- MySQL availability depends on local .env values. If DB connection fails, the existing backend mock fallback may be used for development.

---

## Next Phase Objective
Begin Phase R2: multi-tenant isolation hardening.

Priority tasks:
1. Centralize tenant access checks for trustee/operator temple scope.
2. Enforce trustee-only access to own temples/operators/content in query layer.
3. Enforce operator-only access to assigned temples in all content modules.
4. Add audit logging for trustee application review and emergency Super Admin override actions.
5. Extend automated smoke tests for multi-tenant negative cases.

---

## 2026-05-18 - Unified Public Landing + Common Auth Step 1

### Implemented
- Added a modern responsive Expo Web compatible public landing page at `/`.
- Added public informational routes:
  - `/about`
  - `/contact`
  - `/become-trustee`
- Added a public trustee verification request form on `/become-trustee` using the existing trustee application API.
- Converted the Expo web root from splash-first to landing-first while preserving the existing `Splash` screen at `/splash`.
- Integrated the existing mobile login screen into the unified common login flow at `/login`.
- Added role-aware post-login routing:
  - Devotee/User -> `/app/home`
  - Trustee -> `/trustee/dashboard`
  - Operator -> `/operator/dashboard`
  - Super Admin/Admin -> `/super-admin/dashboard`
- Added staff dashboard bridge routing from Expo Web to the existing admin panel dashboard host.
- Added protected-route guards for devotee app screens and staff dashboard paths.

### Routes Added / Updated
- `/` -> Public landing page
- `/about` -> Public about page
- `/contact` -> Public contact page
- `/become-trustee` -> Public trustee onboarding request
- `/login` -> Common login for all roles
- `/app/home`, `/app/explore`, `/app/bookings`, `/app/profile` -> protected devotee tabs
- `/trustee/dashboard`, `/operator/dashboard`, `/super-admin/dashboard` -> protected staff dashboard bridge routes

### Old Architecture Removed / Neglected
- The old splash-first public entry was replaced by the new public landing page.
- Successful login no longer blindly redirects every role into devotee `MainTabs`.
- Duplicate post-login redirect logic in OTP, Google, and auth-success flows was centralized through role-aware routing.
- Existing backend authentication, APIs, role metadata, trustee approval workflow, operator workflow, and super admin dashboards were preserved.

### Current Auth Flow
Landing Page -> Common Login/Register -> Backend Auth -> Role Detection -> Automatic Redirect.

Unauthenticated access to `/app/*`, `/trustee/*`, `/operator/*`, and `/super-admin/*` redirects to `/login`.

### Landing Page Status
- Public-only marketing/previews are implemented.
- Devotee features are not exposed publicly beyond previews and login CTAs.
- Header, hero, platform introduction, featured temples preview, live aarti preview, events preview, why-use-platform, trustee CTA, and footer are implemented.
- Mobile-first responsive layout verified through Expo Web bundling and route checks.

### Verification Completed
- `npm run lint` in `mobile` passed with 0 errors and existing warnings only.
- `npx expo export --platform web` passed.
- `npm test` in `mobile` passed with 0 errors and existing warnings only.
- Expo Web dev server started successfully after allowing Expo CLI network startup checks.
- Browser route checks passed for:
  - `/`
  - `/login`
  - `/about`
  - `/become-trustee`
  - unauthenticated `/app/home` -> `/login`
  - unauthenticated `/trustee/dashboard` -> `/login`

### Remaining Pending Tasks
- Clean up older lint warnings in existing screens when a dedicated cleanup pass is scheduled.
- Verify real credential login redirects against a running backend/database seed for each role.
- Add deeper automated navigation tests once a route test harness is added to the Expo app.

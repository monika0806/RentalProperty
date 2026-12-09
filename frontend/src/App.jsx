import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PropertiesPage from './pages/PropertiesPage';
import UnitsPage from './pages/UnitsPage';
import TenantsPage from './pages/TenantsPage';
import PaymentsPage from './pages/PaymentsPage';
import VacancyReportsPage from './pages/VacancyReportsPage';
import IncomeReportsPage from './pages/IncomeReportsPage';
import OverdueReportsPage from './pages/OverdueReportsPage';
import SqlLabPage from './pages/SqlLabPage';
import SettingsPage from './pages/SettingsPage';
import TenantPortalPage from './pages/TenantPortalPage';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />

              {/* Landlord Administrator Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/properties"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <PropertiesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/units"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <UnitsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/tenants"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <TenantsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/payments"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <PaymentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports/vacancy"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <VacancyReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports/income"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <IncomeReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports/overdue"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <OverdueReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sql-lab"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <SqlLabPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute allowedRole="landlord">
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Tenant Portal Route */}
              <Route
                path="/tenant"
                element={
                  <ProtectedRoute allowedRole="tenant">
                    <TenantPortalPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

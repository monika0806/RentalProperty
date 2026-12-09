import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  DoorOpen,
  Calendar,
  IndianRupee,
  Download,
  Phone,
  Mail,
  MapPin,
  LogOut,
  Sun,
  Moon,
  AlertCircle,
} from 'lucide-react';
import Logo from '../components/Logo';
import StatusBadge from '../components/StatusBadge';
import { CardSkeleton, TableSkeleton } from '../components/SkeletonLoader';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { formatDateDDMMYYYY, formatINR, formatMonthYear, printReceiptWindow } from '../utils/formatters';

export default function TenantPortalPage() {
  const { user, logout, refreshProfile } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    refreshProfile().finally(() => setLoading(false));
  }, [refreshProfile]);

  const handleLogout = async () => {
    await logout();
    showToast('Logged out successfully.', 'info');
    navigate('/login?role=tenant');
  };

  const portal = user?.tenant_portal;
  const tenant = portal?.tenant;
  const payments = portal?.payments || [];
  const latestPayment = payments[0];
  const contact = portal?.landlord_contact;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="bg-[#0B1F3A] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Logo light />
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold transition"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-[#0B1F3A] to-[#13315C] rounded-3xl p-6 sm:p-8 text-white shadow-lg">
          <p className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">Tenant Portal</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold">
            Welcome back, {tenant?.name || user?.full_name}
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            View your lease assignment, monthly rent status, due dates, landlord contact info, and download payment receipts.
          </p>
        </div>

        {loading ? (
          <>
            <CardSkeleton count={4} />
            <TableSkeleton rows={5} />
          </>
        ) : !tenant ? (
          <EmptyState
            title="No Tenant Profile Linked"
            description="Your login account is not linked to an active tenant record. Please contact your landlord."
          />
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                  <span>Assigned Property</span>
                  <Building2 className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                  {tenant.property_name || 'Moved Out'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{tenant.city || 'No active unit'}</p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                  <span>Unit &amp; Monthly Rent</span>
                  <DoorOpen className="w-4 h-4 text-blue-500" />
                </div>
                <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                  {tenant.unit_id ? `#${tenant.unit_id} · ${tenant.unit_type}` : 'Unassigned'}
                </p>
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {tenant.monthly_rent ? `${formatINR(tenant.monthly_rent)} / month` : '—'}
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                  <span>Current Payment Status</span>
                  <Calendar className="w-4 h-4 text-amber-500" />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  {latestPayment ? <StatusBadge status={latestPayment.status} /> : <span className="text-sm">—</span>}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  Next Due: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatDateDDMMYYYY(portal.next_due_date)}</span>
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                  <span>Outstanding Rent</span>
                  <IndianRupee className="w-4 h-4 text-rose-500" />
                </div>
                <p className={`mt-2 text-2xl font-bold ${portal.outstanding_rent > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {formatINR(portal.outstanding_rent)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Move-in: {formatDateDDMMYYYY(tenant.move_in_date)}
                </p>
              </div>
            </div>

            {portal.outstanding_rent > 0 && (
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>
                  You have <strong>{formatINR(portal.outstanding_rent)}</strong> in pending/late rent dues.
                  Please contact your landlord once settled so your receipt can be updated.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Payment History */}
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">My Rent Payment History</h2>
                {payments.length === 0 ? (
                  <EmptyState title="No payment records yet" description="Monthly rent statements will appear here once generated." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-3">Billing Month</th>
                          <th className="py-3 px-3">Due Date</th>
                          <th className="py-3 px-3">Amount</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3 text-right">Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {payments.map((p) => (
                          <tr key={p.payment_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-3 font-medium">{formatMonthYear(p.pay_month)}</td>
                            <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                              {formatDateDDMMYYYY(
                                `${p.pay_month.slice(0, 8)}${String(portal.due_day || 5).padStart(2, '0')}`
                              )}
                            </td>
                            <td className="py-3 px-3 font-semibold">{formatINR(p.amount)}</td>
                            <td className="py-3 px-3">
                              <StatusBadge status={p.status} />
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                onClick={() =>
                                  printReceiptWindow({
                                    payment: p,
                                    tenantName: tenant.name,
                                    phone: tenant.phone,
                                    propertyName: tenant.property_name,
                                    city: tenant.city,
                                    unitType: tenant.unit_type,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition"
                              >
                                <Download className="w-3.5 h-3.5" /> Receipt
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Landlord Contact Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4 h-fit">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Landlord Contact Info</h2>
                <div className="space-y-3 text-sm">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Property Owner / Manager</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {contact?.name || tenant.owner_name || 'Landlord Administration'}
                    </p>
                  </div>
                  {contact?.phone && (
                    <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                      <Phone className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{contact.phone}</span>
                    </div>
                  )}
                  {contact?.email && (
                    <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                      <Mail className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{contact.email}</span>
                    </div>
                  )}
                  {contact?.office_address && (
                    <div className="flex items-start gap-3 text-slate-700 dark:text-slate-300">
                      <MapPin className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{contact.office_address}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  DoorOpen,
  CheckCircle2,
  Home,
  Users,
  IndianRupee,
  Wallet,
  Clock,
  AlertTriangle,
  Percent,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { CardSkeleton, TableSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatINR, formatMonthYear } from '../utils/formatters';

const UNIT_COLORS = ['#3b82f6', '#10b981', '#f97316'];
const PAY_COLORS = ['#10b981', '#f59e0b', '#ef4444'];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/dashboard');
      setData(res.data);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load dashboard data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const summary = data?.summary || {};
  const charts = data?.charts || {};

  const kpiCards = [
    { label: 'Total Properties', value: summary.total_properties ?? 0, icon: Building2, color: 'text-navy-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-200' },
    { label: 'Total Rental Units', value: summary.total_units ?? 0, icon: Home, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300' },
    { label: 'Occupied Units', value: summary.occupied_units ?? 0, icon: CheckCircle2, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-300' },
    { label: 'Vacant Units', value: summary.vacant_units ?? 0, icon: DoorOpen, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300' },
    { label: 'Total Active Tenants', value: summary.active_tenants ?? 0, icon: Users, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-300' },
    { label: 'Monthly Expected Rent', value: formatINR(summary.monthly_expected_rent), icon: IndianRupee, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-300' },
    { label: 'Monthly Collected Rent', value: formatINR(summary.monthly_collected_rent), icon: Wallet, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300' },
    { label: 'Pending Rent', value: formatINR(summary.pending_rent), icon: Clock, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300' },
    { label: 'Late Payments', value: `${summary.late_payments ?? 0} (${formatINR(summary.late_rent)})`, icon: AlertTriangle, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-300' },
    { label: 'Occupancy Percentage', value: `${summary.occupancy_percentage ?? 0}%`, icon: Percent, color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-300' },
  ];

  return (
    <DashboardLayout
      title="Landlord Dashboard"
      subtitle="Live portfolio metrics calculated directly from MySQL queries"
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All metrics, charts, and alerts reflect live relational database state.
          </p>
          <button
            onClick={fetchDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        {loading && !data ? (
          <>
            <CardSkeleton count={8} />
            <TableSkeleton rows={5} />
          </>
        ) : (
          <>
            {/* 10 Real-time Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
              {kpiCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs hover:shadow-md transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {card.label}
                      </span>
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="mt-2.5 text-xl font-bold text-slate-900 dark:text-white truncate">
                      {card.value}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Interactive Charts Row 1 */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Monthly Rental Income Line Chart */}
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Monthly Rental Income Trend
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Collected vs Pending &amp; Late rent across billing months
                    </p>
                  </div>
                  <Link
                    to="/reports/income"
                    className="text-xs font-semibold text-emerald-600 hover:underline inline-flex items-center gap-1"
                  >
                    Full Report <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={charts.monthly_trend || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                      <XAxis dataKey="month_label" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Legend />
                      <Line type="monotone" dataKey="collected" name="Collected (Paid)" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="pending" name="Pending" stroke="#f59e0b" strokeWidth={2} />
                      <Line type="monotone" dataKey="late" name="Late" stroke="#ef4444" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Occupied vs Vacant Units Donut Chart */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Unit Occupancy Split
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Occupied vs Vacant vs Maintenance
                    </p>
                  </div>
                  <Link
                    to="/reports/vacancy"
                    className="text-xs font-semibold text-emerald-600 hover:underline inline-flex items-center gap-1"
                  >
                    Vacancies <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.unit_status || []}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="48%"
                        innerRadius={58}
                        outerRadius={90}
                        paddingAngle={4}
                      >
                        {(charts.unit_status || []).map((entry, idx) => (
                          <Cell key={entry.name} fill={UNIT_COLORS[idx % UNIT_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Interactive Charts Row 2 */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Property-wise Income Bar Chart */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Property-Wise Income</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Current month collected income by property
                </p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.property_ranking || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                      <XAxis dataKey="property_name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Bar dataKey="current_month_income" name="This Month" fill="#0B1F3A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Paid vs Pending vs Late Payment Chart */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Current Month Payment Status</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Paid vs Pending vs Late (amount in ₹)
                </p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.payment_breakdown || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                      <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Bar dataKey="amount" name="Amount (₹)" radius={[8, 8, 0, 0]}>
                        {(charts.payment_breakdown || []).map((entry, idx) => (
                          <Cell key={entry.status} fill={PAY_COLORS[idx % PAY_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Property Income Ranking Chart (RANK()) */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Property Income Ranking (RANK)</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Cumulative Paid income including ₹0 properties
                </p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.property_ranking || []} layout="vertical" margin={{ left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                      <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                      <YAxis type="category" dataKey="property_name" width={110} tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Bar dataKey="total_income" name="Total Collected" fill="#10b981" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Recent Activities & Outstanding Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Rent Activities</h2>
                  <Link to="/payments" className="text-xs font-semibold text-emerald-600 hover:underline">
                    View All
                  </Link>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data?.recent_activities || []).map((act) => (
                    <div key={act.payment_id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">{act.tenant_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {act.property_name || 'Moved Out'} {act.unit_type ? `· ${act.unit_type}` : ''} · {formatMonthYear(act.pay_month)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-semibold text-slate-900 dark:text-white">{formatINR(act.amount)}</span>
                        <StatusBadge status={act.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Outstanding Rent Alerts</h2>
                  <Link to="/reports/overdue" className="text-xs font-semibold text-rose-600 hover:underline">
                    Overdue Report
                  </Link>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data?.outstanding_alerts || []).map((alert) => (
                    <div key={alert.payment_id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">{alert.tenant_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {alert.phone} · {alert.property_name || 'Moved Out'} · {formatMonthYear(alert.pay_month)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-semibold text-rose-600 dark:text-rose-400">{formatINR(alert.amount)}</span>
                        <StatusBadge status={alert.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

import { useEffect, useState } from 'react';
import { Download, Printer, Trophy } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import DashboardLayout from '../layouts/DashboardLayout';
import { CardSkeleton, TableSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { exportToCsv, formatINR, formatMonthYear } from '../utils/formatters';

export default function IncomeReportsPage() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [propertyId, setPropertyId] = useState('');
  const [properties, setProperties] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  useEffect(() => {
    api.get('/properties').then((res) => setProperties(res.data.properties || [])).catch(() => {});
  }, []);

  const fetchIncome = async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/monthly-income', {
        params: { month, property_id: propertyId || undefined },
      });
      setReport(res.data);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load income report.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncome();
  }, [month, propertyId]);

  const summary = report?.summary || {};
  const propIncome = report?.property_income || [];
  const ranking = report?.property_ranking || [];
  const trends = report?.monthly_trends || [];

  return (
    <DashboardLayout
      title="Income Reports"
      subtitle="Monthly collected vs expected rent, Query 2 bar chart, and RANK() property leaderboard"
    >
      <div className="space-y-6">
        {/* Controls */}
        <div className="no-print bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="inc-month" className="text-xs font-semibold text-slate-500 mr-2">Month:</label>
              <input
                id="inc-month"
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label htmlFor="inc-prop" className="text-xs font-semibold text-slate-500 mr-2">Property:</label>
              <select
                id="inc-prop"
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="">All Properties</option>
                {properties.map((p) => (
                  <option key={p.property_id} value={p.property_id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => exportToCsv(`rentease_income_${month}.csv`, propIncome)}
              disabled={propIncome.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" /> Print Report
            </button>
          </div>
        </div>

        {loading && !report ? (
          <>
            <CardSkeleton count={4} />
            <TableSkeleton rows={6} />
          </>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <p className="text-xs text-slate-500">Collected Rent ({formatMonthYear(report?.selected_month)})</p>
                <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {formatINR(summary.collected_rent)}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <p className="text-xs text-slate-500">Expected Occupied Rent</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                  {formatINR(summary.expected_rent)}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <p className="text-xs text-slate-500">Pending Rent</p>
                <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {formatINR(summary.pending_rent)}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <p className="text-xs text-slate-500">Late Rent</p>
                <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
                  {formatINR(summary.late_rent)}
                </p>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <h2 className="text-base font-bold">Property-Wise Monthly Collected Rent (Query 2)</h2>
                <p className="text-xs text-slate-500 mb-4">SUM(), GROUP BY, JOIN on Paid payments</p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={propIncome}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                      <XAxis dataKey="property_name" tick={{ fontSize: 10 }} angle={-18} textAnchor="end" height={55} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Bar dataKey="total_rent_collected" name="Collected Rent" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <h2 className="text-base font-bold">Monthly Income Trends</h2>
                <p className="text-xs text-slate-500 mb-4">Collected vs Pending vs Late over time</p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                      <XAxis dataKey="month_label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Legend />
                      <Line type="monotone" dataKey="collected" name="Collected" stroke="#10b981" strokeWidth={3} />
                      <Line type="monotone" dataKey="pending" name="Pending" stroke="#f59e0b" strokeWidth={2} />
                      <Line type="monotone" dataKey="late" name="Late" stroke="#ef4444" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <h3 className="text-base font-bold mb-3">
                  Property Income Breakdown ({formatMonthYear(report?.selected_month)})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                        <th className="py-2 px-2">Property</th>
                        <th className="py-2 px-2">City</th>
                        <th className="py-2 px-2">Paid Count</th>
                        <th className="py-2 px-2 text-right">Collected</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {propIncome.map((p) => (
                        <tr key={p.property_id}>
                          <td className="py-2.5 px-2 font-semibold">{p.property_name}</td>
                          <td className="py-2.5 px-2">{p.city}</td>
                          <td className="py-2.5 px-2">{p.paid_count}</td>
                          <td className="py-2.5 px-2 text-right font-bold text-emerald-600">
                            {formatINR(p.total_rent_collected)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Property Leaderboard using RANK() */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <h3 className="text-base font-bold mb-1 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  Property Income Leaderboard (Bonus RANK() Query)
                </h3>
                <p className="text-xs text-slate-500 mb-3">
                  Window function RANK() across all properties including ₹0 income
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                        <th className="py-2 px-2">Rank</th>
                        <th className="py-2 px-2">Property</th>
                        <th className="py-2 px-2">City</th>
                        <th className="py-2 px-2 text-right">Cumulative Income</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {ranking.map((r) => (
                        <tr key={r.property_id}>
                          <td className="py-2.5 px-2 font-bold text-emerald-600">#{r.income_rank}</td>
                          <td className="py-2.5 px-2 font-semibold">{r.property_name}</td>
                          <td className="py-2.5 px-2">{r.city}</td>
                          <td className="py-2.5 px-2 text-right font-bold">{formatINR(r.total_income)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

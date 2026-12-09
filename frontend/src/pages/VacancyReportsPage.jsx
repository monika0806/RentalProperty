import { useEffect, useState } from 'react';
import { Download, Search, Building2, DoorOpen } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { TableSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { exportToCsv, formatINR } from '../utils/formatters';

export default function VacancyReportsPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [maxRent, setMaxRent] = useState('22000');
  const [cityFilter, setCityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const { showToast } = useToast();

  const fetchReport = async (rentVal = maxRent, cityVal = cityFilter) => {
    setLoading(true);
    try {
      const res = await api.get('/reports/vacancy', {
        params: {
          max_rent: rentVal || 25000,
          city: cityVal || undefined,
        },
      });
      setReport(res.data);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load vacancy report.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [cityFilter]);

  const vacantUnits = (report?.vacant_units || [])
    .filter((u) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        u.property_name.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.unit_type.toLowerCase().includes(q) ||
        String(u.unit_id).includes(q)
      );
    })
    .sort((a, b) => (sortAsc ? a.monthly_rent - b.monthly_rent : b.monthly_rent - a.monthly_rent));

  const cities = Array.from(new Set((report?.property_occupancy || []).map((p) => p.city))).sort();

  return (
    <DashboardLayout
      title="Vacancy Reports"
      subtitle="Powered directly by SQL view vw_vacant_units, HAVING > 2, LEFT JOIN IS NULL, and 2BHK filtering"
    >
      <div className="space-y-6">
        {loading && !report ? (
          <TableSkeleton rows={8} />
        ) : (
          <>
            {/* Section 1: Vacant Units from vw_vacant_units */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <DoorOpen className="w-5 h-5 text-emerald-500" />
                    All Vacant Units (from <code className="text-xs px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">vw_vacant_units</code>)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Retrieved directly via <code className="text-[11px]">SELECT * FROM vw_vacant_units</code>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter view results..."
                      className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                    />
                  </div>
                  <select
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <option value="">All Cities</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => setSortAsc((s) => !s)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                  >
                    Rent: {sortAsc ? 'Low → High' : 'High → Low'}
                  </button>
                  <button
                    onClick={() => exportToCsv('rentease_vacant_units.csv', vacantUnits)}
                    disabled={vacantUnits.length === 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                </div>
              </div>

              {vacantUnits.length === 0 ? (
                <EmptyState title="No vacant units match" description="Try clearing your search or city filter." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                        <th className="py-2.5 px-3">Unit ID</th>
                        <th className="py-2.5 px-3">Property</th>
                        <th className="py-2.5 px-3">City</th>
                        <th className="py-2.5 px-3">Unit Type</th>
                        <th className="py-2.5 px-3">Monthly Rent</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {vacantUnits.map((u) => (
                        <tr key={u.unit_id}>
                          <td className="py-2.5 px-3 font-semibold">#{u.unit_id}</td>
                          <td className="py-2.5 px-3 font-medium">{u.property_name}</td>
                          <td className="py-2.5 px-3">{u.city}</td>
                          <td className="py-2.5 px-3">{u.unit_type}</td>
                          <td className="py-2.5 px-3 font-bold">{formatINR(u.monthly_rent)}</td>
                          <td className="py-2.5 px-3"><StatusBadge status={u.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Section 2: Vacant 2BHK Under User-Defined Rent (Query 1) & Properties > 2 Vacant (Query 3) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">Vacant 2BHK Under Max Rent (Query 1)</h3>
                    <p className="text-xs text-slate-500">Uses WHERE, AND, ORDER BY monthly_rent ASC</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      value={maxRent}
                      onChange={(e) => setMaxRent(e.target.value)}
                      className="w-28 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                    />
                    <button
                      onClick={() => fetchReport(maxRent, cityFilter)}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Filter
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                        <th className="py-2 px-2">Unit</th>
                        <th className="py-2 px-2">Property</th>
                        <th className="py-2 px-2">City</th>
                        <th className="py-2 px-2">Rent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(report?.vacant_2bhk_under_rent || []).map((u) => (
                        <tr key={u.unit_id}>
                          <td className="py-2 px-2 font-semibold">#{u.unit_id}</td>
                          <td className="py-2 px-2">{u.property_name}</td>
                          <td className="py-2 px-2">{u.city}</td>
                          <td className="py-2 px-2 font-bold text-emerald-600">{formatINR(u.monthly_rent)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
                <div>
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-amber-500" />
                    Properties with &gt; 2 Vacant Units (Query 3)
                  </h3>
                  <p className="text-xs text-slate-500">Uses COUNT(), GROUP BY, HAVING COUNT(u.unit_id) &gt; 2</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                        <th className="py-2 px-2">Property</th>
                        <th className="py-2 px-2">City</th>
                        <th className="py-2 px-2 text-right">Vacant Units</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(report?.properties_over_two_vacant || []).map((p) => (
                        <tr key={p.property_id}>
                          <td className="py-2.5 px-2 font-semibold">{p.property_name}</td>
                          <td className="py-2.5 px-2">{p.city}</td>
                          <td className="py-2.5 px-2 text-right">
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs font-bold">
                              {p.vacant_units_count} vacant
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Section 3: Unassigned Units (Query 5) & Property Occupancy Rates */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
                <h3 className="text-base font-bold">Units With No Assigned Tenant (Query 5)</h3>
                <p className="text-xs text-slate-500">Uses LEFT JOIN Tenant ... WHERE t.tenant_id IS NULL (includes Maintenance)</p>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                        <th className="py-2 px-2">Unit</th>
                        <th className="py-2 px-2">Property</th>
                        <th className="py-2 px-2">Type</th>
                        <th className="py-2 px-2">Rent</th>
                        <th className="py-2 px-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(report?.unassigned_units || []).map((u) => (
                        <tr key={u.unit_id}>
                          <td className="py-2 px-2 font-semibold">#{u.unit_id}</td>
                          <td className="py-2 px-2">{u.property_name}</td>
                          <td className="py-2 px-2">{u.unit_type}</td>
                          <td className="py-2 px-2 font-medium">{formatINR(u.monthly_rent)}</td>
                          <td className="py-2 px-2"><StatusBadge status={u.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
                <h3 className="text-base font-bold">Property-Wise Occupancy Rates</h3>
                <p className="text-xs text-slate-500">Occupancy ratio per property across portfolio</p>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                        <th className="py-2 px-2">Property</th>
                        <th className="py-2 px-2">Occupied / Total</th>
                        <th className="py-2 px-2 text-right">Occupancy %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(report?.property_occupancy || []).map((p) => (
                        <tr key={p.property_id}>
                          <td className="py-2.5 px-2 font-medium">
                            {p.name || p.property_name} <span className="text-xs text-slate-400">({p.city})</span>
                          </td>
                          <td className="py-2.5 px-2">{p.occupied_units} / {p.total_units}</td>
                          <td className="py-2.5 px-2 text-right font-bold text-emerald-600">{p.occupancy_rate}%</td>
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

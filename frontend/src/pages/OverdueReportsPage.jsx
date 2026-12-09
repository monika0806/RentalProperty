import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { TableSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatINR, formatMonthYear } from '../utils/formatters';

export default function OverdueReportsPage() {
  const [data, setData] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentMonthOnly, setCurrentMonthOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [markTarget, setMarkTarget] = useState(null);
  const [updating, setUpdating] = useState(false);

  const { showToast } = useToast();

  const fetchOverdue = async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/overdue', {
        params: {
          status: statusFilter,
          current_month: currentMonthOnly ? 'true' : 'false',
        },
      });
      setData(res.data);
      if (res.data.generated_records > 0) {
        showToast(
          `Generated ${res.data.generated_records} missing monthly rent record(s) before producing report.`,
          'info'
        );
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load overdue report.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverdue();
  }, [statusFilter, currentMonthOnly]);

  const handleMarkPaid = async () => {
    if (!markTarget) return;
    setUpdating(true);
    try {
      await api.put(`/payments/${markTarget.payment_id}`, { status: 'Paid' });
      showToast(`Marked ${markTarget.tenant_name}'s payment as Paid.`, 'success');
      setMarkTarget(null);
      fetchOverdue();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update payment.', 'error');
      setMarkTarget(null);
    } finally {
      setUpdating(false);
    }
  };

  const rows = data?.overdue_payments || [];
  const summary = data?.summary || {};

  return (
    <DashboardLayout
      title="Overdue Rent"
      subtitle="Pending and Late rent tracker (automatically generates missing current-month dues)"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <p className="text-xs text-slate-500">Total Outstanding</p>
            <p className="mt-1.5 text-2xl font-bold text-rose-600 dark:text-rose-400">
              {formatINR(summary.total_outstanding)}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <p className="text-xs text-slate-500">Late Payments Total</p>
            <p className="mt-1.5 text-2xl font-bold text-rose-600">{formatINR(summary.late_amount)}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <p className="text-xs text-slate-500">Pending Payments Total</p>
            <p className="mt-1.5 text-2xl font-bold text-amber-600">{formatINR(summary.pending_amount)}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter overdue status"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="all">Both Pending &amp; Late</option>
              <option value="Late">Late Only</option>
              <option value="Pending">Pending Only</option>
            </select>

            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={currentMonthOnly}
                onChange={(e) => setCurrentMonthOnly(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Current Month Only (Query 6)
            </label>
          </div>

          <button
            onClick={fetchOverdue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh &amp; Sync Dues
          </button>
        </div>

        {loading && !data ? (
          <TableSkeleton rows={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="All rent payments are settled!"
            description="There are zero Pending or Late rent records matching your current filter."
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="py-3 px-3">Tenant Name</th>
                    <th className="py-3 px-3">Phone</th>
                    <th className="py-3 px-3">Property</th>
                    <th className="py-3 px-3">Unit Type</th>
                    <th className="py-3 px-3">Payment Month</th>
                    <th className="py-3 px-3">Outstanding Amount</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r) => (
                    <tr key={r.payment_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-semibold flex items-center gap-2">
                        {r.status === 'Late' && <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />}
                        {r.tenant_name}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{r.phone}</td>
                      <td className="py-3 px-3">{r.property_name}</td>
                      <td className="py-3 px-3">{r.unit_type}</td>
                      <td className="py-3 px-3">{formatMonthYear(r.pay_month)}</td>
                      <td className="py-3 px-3 font-bold text-rose-600 dark:text-rose-400">
                        {formatINR(r.outstanding_amount)}
                      </td>
                      <td className="py-3 px-3"><StatusBadge status={r.status} /></td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => setMarkTarget(r)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark as Paid
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(markTarget)}
        title="Confirm Rent Settlement"
        message={`Mark payment #${markTarget?.payment_id} for '${markTarget?.tenant_name}' (${formatINR(markTarget?.outstanding_amount)}) as Paid? Note: In the 4-table schema, changing a Late status to Paid overwrites the Late enum marker.`}
        confirmLabel="Mark as Paid"
        variant="primary"
        loading={updating}
        onConfirm={handleMarkPaid}
        onCancel={() => setMarkTarget(null)}
      />
    </DashboardLayout>
  );
}

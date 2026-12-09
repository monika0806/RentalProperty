import { useEffect, useState } from 'react';
import { Plus, Search, CalendarPlus, Download, CheckCircle2, X, IndianRupee } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import { TableSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatDateDDMMYYYY, formatINR, formatMonthYear, printReceiptWindow } from '../utils/formatters';

const PAGE_SIZE = 12;

export default function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({});
  const [properties, setProperties] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState({
    property_id: '',
    tenant_id: '',
    month: '',
    status: '',
    search: '',
  });

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({
    tenant_id: '',
    pay_month: new Date().toISOString().slice(0, 7),
    amount: '',
    status: 'Paid',
  });
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  const { showToast } = useToast();

  const fetchLookups = async () => {
    try {
      const [propRes, tenRes] = await Promise.all([
        api.get('/properties'),
        api.get('/tenants', { params: { status: 'all' } }),
      ]);
      setProperties(propRes.data.properties || []);
      setTenants(tenRes.data.tenants || []);
    } catch {
      // Handled silently
    }
  };

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '') params[k] = v;
      });
      const res = await api.get('/payments', { params });
      setPayments(res.data.payments || []);
      setSummary(res.data.summary || {});
      setPage(1);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to fetch payments.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLookups();
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [filters.property_id, filters.tenant_id, filters.month, filters.status]);

  const handleGenerateMonthly = async () => {
    setGenerating(true);
    try {
      const res = await api.post('/payments/generate-monthly', {
        pay_month: filters.month || undefined,
      });
      showToast(res.data.message, 'success');
      fetchPayments();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to generate monthly records.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const openRecordModal = () => {
    const activeTenants = tenants.filter((t) => t.unit_id !== null);
    const first = activeTenants[0] || tenants[0];
    setForm({
      tenant_id: first ? String(first.tenant_id) : '',
      pay_month: new Date().toISOString().slice(0, 7),
      amount: first?.monthly_rent ? String(first.monthly_rent) : '',
      status: 'Paid',
    });
    setFormOpen(true);
  };

  const handleTenantSelect = (tid) => {
    const found = tenants.find((t) => String(t.tenant_id) === String(tid));
    setForm((prev) => ({
      ...prev,
      tenant_id: tid,
      amount: found?.monthly_rent ? String(found.monthly_rent) : prev.amount,
    }));
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!form.tenant_id || !form.pay_month) {
      showToast('Please select a tenant and billing month.', 'error');
      return;
    }
    if (!form.amount || Number(form.amount) <= 0) {
      showToast('Payment amount must be greater than zero.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post('/payments', {
        tenant_id: Number(form.tenant_id),
        pay_month: form.pay_month,
        amount: Number(form.amount),
        status: form.status,
      });
      showToast('Rent payment recorded successfully.', 'success');
      setFormOpen(false);
      fetchPayments();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to record payment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (payment, newStatus) => {
    try {
      await api.put(`/payments/${payment.payment_id}`, { status: newStatus });
      showToast(`Payment #${payment.payment_id} updated to ${newStatus}.`, 'success');
      fetchPayments();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update status.', 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(payments.length / PAGE_SIZE));
  const paginated = payments.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DashboardLayout
      title="Rent Payments"
      subtitle="Generate monthly dues, record payments, track status, and download receipts"
    >
      <div className="space-y-5">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Filtered Collected (Paid)</p>
            <p className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatINR(summary.total_collected)}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Filtered Pending</p>
            <p className="mt-1.5 text-2xl font-bold text-amber-600 dark:text-amber-400">
              {formatINR(summary.total_pending)}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Filtered Late / Outstanding</p>
            <p className="mt-1.5 text-2xl font-bold text-rose-600 dark:text-rose-400">
              {formatINR(summary.total_outstanding)}
            </p>
          </div>
        </div>

        {/* Filters & Actions */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && fetchPayments()}
                  placeholder="Search tenant, phone, property..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <select
                value={filters.property_id}
                onChange={(e) => setFilters({ ...filters, property_id: e.target.value })}
                aria-label="Filter by property"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="">All Properties</option>
                {properties.map((p) => (
                  <option key={p.property_id} value={p.property_id}>{p.name}</option>
                ))}
              </select>

              <select
                value={filters.tenant_id}
                onChange={(e) => setFilters({ ...filters, tenant_id: e.target.value })}
                aria-label="Filter by tenant"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="">All Tenants</option>
                {tenants.map((t) => (
                  <option key={t.tenant_id} value={t.tenant_id}>{t.name}</option>
                ))}
              </select>

              <input
                type="month"
                value={filters.month}
                onChange={(e) => setFilters({ ...filters, month: e.target.value })}
                aria-label="Filter by month"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />

              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                aria-label="Filter by payment status"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Late">Late</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleGenerateMonthly}
                disabled={generating}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-sm font-semibold transition"
              >
                <CalendarPlus className="w-4 h-4" />
                {generating ? 'Generating...' : 'Generate Monthly Rent'}
              </button>
              <button
                onClick={openRecordModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
              >
                <Plus className="w-4 h-4" /> Record Payment
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <TableSkeleton rows={8} />
        ) : payments.length === 0 ? (
          <EmptyState
            title="No payment records match your filter"
            description="Try clearing filters or click 'Generate Monthly Rent' to bill active tenants."
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="py-3 px-3">ID</th>
                    <th className="py-3 px-3">Tenant</th>
                    <th className="py-3 px-3">Property &amp; Unit</th>
                    <th className="py-3 px-3">Month</th>
                    <th className="py-3 px-3">Amount</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginated.map((p) => (
                    <tr key={p.payment_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 text-slate-500">#{p.payment_id}</td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{p.tenant_name}</p>
                        <p className="text-xs text-slate-500">{p.tenant_phone}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium">{p.property_name || 'Moved Out'}</p>
                        <p className="text-xs text-slate-500">{p.unit_type || 'Historical Record'}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium">{formatMonthYear(p.pay_month)}</p>
                        <p className="text-[11px] text-slate-400">{formatDateDDMMYYYY(p.pay_month)}</p>
                      </td>
                      <td className="py-3 px-3 font-bold">{formatINR(p.amount)}</td>
                      <td className="py-3 px-3"><StatusBadge status={p.status} /></td>
                      <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                        {p.status !== 'Paid' && (
                          <button
                            onClick={() => handleStatusChange(p, 'Paid')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Paid
                          </button>
                        )}
                        <select
                          value={p.status}
                          onChange={(e) => handleStatusChange(p, e.target.value)}
                          aria-label={`Change status for payment ${p.payment_id}`}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        >
                          <option value="Paid">Paid</option>
                          <option value="Pending">Pending</option>
                          <option value="Late">Late</option>
                        </select>
                        <button
                          onClick={() => printReceiptWindow({ payment: p })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Download / Print Rent Receipt"
                        >
                          <Download className="w-3.5 h-3.5" /> Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={payments.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <IndianRupee className="w-5 h-5 text-emerald-500" /> Record Rent Payment
              </h3>
              <button onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label htmlFor="pay-tenant" className="block text-sm font-medium mb-1">Tenant</label>
                <select
                  id="pay-tenant"
                  required
                  value={form.tenant_id}
                  onChange={(e) => handleTenantSelect(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="">Select Tenant</option>
                  {tenants.map((t) => (
                    <option key={t.tenant_id} value={t.tenant_id}>
                      {t.name} {t.property_name ? `(${t.property_name} - ${t.unit_type})` : '(Moved Out)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pay-month" className="block text-sm font-medium mb-1">Billing Month</label>
                <input
                  id="pay-month"
                  type="month"
                  required
                  value={form.pay_month}
                  onChange={(e) => setForm({ ...form, pay_month: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Stored normalized as the 1st of the month. Duplicate tenant+month records are rejected.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pay-amount" className="block text-sm font-medium mb-1">Amount (₹)</label>
                  <input
                    id="pay-amount"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pay-status" className="block text-sm font-medium mb-1">Status</label>
                  <select
                    id="pay-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Late">Late</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
                >
                  {saving ? 'Recording...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

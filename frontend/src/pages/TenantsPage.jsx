import { useEffect, useState } from 'react';
import { Plus, Search, Eye, Pencil, LogOut, X, UserPlus } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import { TableSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatDateDDMMYYYY, formatINR, formatMonthYear } from '../utils/formatters';

const PAGE_SIZE = 10;

export default function TenantsPage() {
  const [tenants, setTenants] = useState([]);
  const [properties, setProperties] = useState([]);
  const [vacantUnits, setVacantUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [propertyFilter, setPropertyFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    property_id: '',
    unit_id: '',
    move_in_date: new Date().toISOString().slice(0, 10),
    create_portal: false,
    portal_username: '',
    portal_email: '',
    portal_password: '',
  });
  const [saving, setSaving] = useState(false);

  const [profileTenant, setProfileTenant] = useState(null);
  const [moveOutTarget, setMoveOutTarget] = useState(null);
  const [movingOut, setMovingOut] = useState(false);

  const { showToast } = useToast();

  const fetchLookups = async () => {
    try {
      const [propRes, vacRes] = await Promise.all([
        api.get('/properties'),
        api.get('/units/vacant'),
      ]);
      setProperties(propRes.data.properties || []);
      setVacantUnits(vacRes.data.units || []);
    } catch {
      // Handled silently
    }
  };

  const fetchTenants = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tenants', {
        params: {
          search: search.trim() || undefined,
          status: statusFilter,
          property_id: propertyFilter || undefined,
        },
      });
      setTenants(res.data.tenants || []);
      setPage(1);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load tenants.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLookups();
  }, []);

  useEffect(() => {
    fetchTenants();
  }, [statusFilter, propertyFilter]);

  const openCreate = () => {
    setEditing(null);
    const firstVac = vacantUnits[0];
    setForm({
      name: '',
      phone: '',
      property_id: firstVac ? String(firstVac.property_id) : '',
      unit_id: firstVac ? String(firstVac.unit_id) : '',
      move_in_date: new Date().toISOString().slice(0, 10),
      create_portal: false,
      portal_username: '',
      portal_email: '',
      portal_password: '',
    });
    setFormOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      name: t.name,
      phone: t.phone,
      property_id: t.property_id ? String(t.property_id) : '',
      unit_id: t.unit_id ? String(t.unit_id) : '',
      move_in_date: t.move_in_date ? String(t.move_in_date).slice(0, 10) : '',
      create_portal: false,
      portal_username: '',
      portal_email: '',
      portal_password: '',
    });
    setFormOpen(true);
  };

  const handlePropertyChange = (propId) => {
    const matching = vacantUnits.filter((u) => !propId || String(u.property_id) === String(propId));
    setForm((prev) => ({
      ...prev,
      property_id: propId,
      unit_id: matching[0] ? String(matching[0].unit_id) : '',
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.move_in_date) {
      showToast('Name, phone number, and move-in date are required.', 'error');
      return;
    }
    if (!editing && !form.unit_id) {
      showToast('Please select an available vacant unit.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const payload = {
          name: form.name.trim(),
          phone: form.phone.trim(),
          move_in_date: form.move_in_date,
        };
        if (form.unit_id && Number(form.unit_id) !== editing.unit_id) {
          payload.unit_id = Number(form.unit_id);
        }
        await api.put(`/tenants/${editing.tenant_id}`, payload);
        showToast('Tenant updated successfully.', 'success');
      } else {
        const payload = {
          name: form.name.trim(),
          phone: form.phone.trim(),
          unit_id: Number(form.unit_id),
          move_in_date: form.move_in_date,
        };
        if (form.create_portal) {
          payload.portal_username = form.portal_username.trim();
          payload.portal_email = form.portal_email.trim();
          payload.portal_password = form.portal_password;
        }
        await api.post('/tenants', payload);
        showToast('Tenant registered and unit marked Occupied!', 'success');
      }
      setFormOpen(false);
      await Promise.all([fetchTenants(), fetchLookups()]);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to save tenant.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openProfile = async (tenantId) => {
    try {
      const res = await api.get(`/tenants/${tenantId}`);
      setProfileTenant(res.data.tenant);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load tenant profile.', 'error');
    }
  };

  const handleMoveOut = async () => {
    if (!moveOutTarget) return;
    setMovingOut(true);
    try {
      const res = await api.put(`/tenants/${moveOutTarget.tenant_id}/move-out`);
      showToast(res.data.message, 'success');
      setMoveOutTarget(null);
      await Promise.all([fetchTenants(), fetchLookups()]);
    } catch (err) {
      showToast(err.response?.data?.error || 'Move-out failed.', 'error');
      setMoveOutTarget(null);
    } finally {
      setMovingOut(false);
    }
  };

  const filteredVacant = vacantUnits.filter(
    (u) => !form.property_id || String(u.property_id) === String(form.property_id)
  );

  const totalPages = Math.max(1, Math.ceil(tenants.length / PAGE_SIZE));
  const paginated = tenants.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DashboardLayout
      title="Tenants"
      subtitle="Register tenants, assign vacant units atomically, and retain move-out payment history"
    >
      <div className="space-y-5">
        {/* Toolbar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[210px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchTenants()}
                placeholder="Search tenant name, phone, property..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter tenant occupancy status"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="all">All Tenants</option>
              <option value="active">Active Residents</option>
              <option value="moved_out">Moved Out (History)</option>
            </select>

            <select
              value={propertyFilter}
              onChange={(e) => setPropertyFilter(e.target.value)}
              aria-label="Filter by property"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="">All Properties</option>
              {properties.map((p) => (
                <option key={p.property_id} value={p.property_id}>{p.name}</option>
              ))}
            </select>

            <button
              onClick={fetchTenants}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-900 dark:bg-slate-800 text-white"
            >
              Search
            </button>
          </div>

          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" /> Register Tenant
          </button>
        </div>

        {/* Table */}
        {loading ? (
          <TableSkeleton rows={8} />
        ) : tenants.length === 0 ? (
          <EmptyState
            title="No tenants found"
            description="Register a new tenant into a vacant unit or adjust your filters."
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="py-3 px-3">Tenant</th>
                    <th className="py-3 px-3">Phone</th>
                    <th className="py-3 px-3">Property &amp; Unit</th>
                    <th className="py-3 px-3">Monthly Rent</th>
                    <th className="py-3 px-3">Move-In Date</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginated.map((t) => (
                    <tr key={t.tenant_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">{t.name}</td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{t.phone}</td>
                      <td className="py-3 px-3">
                        {t.unit_id ? (
                          <div>
                            <p className="font-medium">{t.property_name}</p>
                            <p className="text-xs text-slate-500">Unit #{t.unit_id} · {t.unit_type} ({t.city})</p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">No active unit</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-semibold">
                        {t.monthly_rent ? formatINR(t.monthly_rent) : '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {formatDateDDMMYYYY(t.move_in_date)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={t.unit_id ? 'Active' : 'Moved Out'} />
                      </td>
                      <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => openProfile(t.tenant_id)}
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="View Profile & Payment History"
                        >
                          <Eye className="w-4 h-4 inline" />
                        </button>
                        <button
                          onClick={() => openEdit(t)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                          title="Edit Tenant"
                        >
                          <Pencil className="w-4 h-4 inline" />
                        </button>
                        {t.unit_id && (
                          <button
                            onClick={() => setMoveOutTarget(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                            title="Move Out Tenant"
                          >
                            <LogOut className="w-3.5 h-3.5" /> Move Out
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={tenants.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Register / Edit Tenant Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-500" />
                {editing ? `Edit Tenant: ${editing.name}` : 'Register New Tenant'}
              </h3>
              <button onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="t-name" className="block text-sm font-medium mb-1">Full Name</label>
                  <input
                    id="t-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Kavita Rao"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label htmlFor="t-phone" className="block text-sm font-medium mb-1">Phone Number (Unique)</label>
                  <input
                    id="t-phone"
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="e.g. 9845099887"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="t-movein" className="block text-sm font-medium mb-1">Move-In Date</label>
                <input
                  id="t-movein"
                  type="date"
                  required
                  value={form.move_in_date}
                  onChange={(e) => setForm({ ...form, move_in_date: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              {(!editing || editing.unit_id === null) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div>
                    <label htmlFor="t-prop" className="block text-xs font-semibold mb-1">Filter Property</label>
                    <select
                      id="t-prop"
                      value={form.property_id}
                      onChange={(e) => handlePropertyChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="">All Properties</option>
                      {properties.map((p) => (
                        <option key={p.property_id} value={p.property_id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="t-unit" className="block text-xs font-semibold mb-1">
                      Vacant Rental Unit Only
                    </label>
                    <select
                      id="t-unit"
                      required={!editing}
                      value={form.unit_id}
                      onChange={(e) => setForm({ ...form, unit_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="">Select Vacant Unit</option>
                      {filteredVacant.map((u) => (
                        <option key={u.unit_id} value={u.unit_id}>
                          #{u.unit_id} · {u.property_name} · {u.unit_type} ({formatINR(u.monthly_rent)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {!editing && (
                <div className="pt-1">
                  <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.create_portal}
                      onChange={(e) => setForm({ ...form, create_portal: e.target.checked })}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    Also create Tenant Portal login credentials (in app_users)
                  </label>
                  {form.create_portal && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                      <input
                        type="text"
                        placeholder="Username"
                        value={form.portal_username}
                        onChange={(e) => setForm({ ...form, portal_username: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                      <input
                        type="email"
                        placeholder="Email"
                        value={form.portal_email}
                        onChange={(e) => setForm({ ...form, portal_email: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                      <input
                        type="password"
                        placeholder="Password (6+ chars)"
                        value={form.portal_password}
                        onChange={(e) => setForm({ ...form, portal_password: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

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
                  {saving ? 'Saving...' : editing ? 'Update Tenant' : 'Register & Assign Unit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tenant Profile & Payment History Modal */}
      {profileTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">{profileTenant.name}</h3>
                <p className="text-xs text-slate-500">
                  Phone: {profileTenant.phone} · Move-In: {formatDateDDMMYYYY(profileTenant.move_in_date)}
                </p>
              </div>
              <button onClick={() => setProfileTenant(null)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mb-5 flex flex-wrap justify-between gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Assigned Property</p>
                <p className="font-semibold">{profileTenant.property_name || 'Moved Out (Unassigned)'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Unit</p>
                <p className="font-semibold">
                  {profileTenant.unit_id ? `#${profileTenant.unit_id} (${profileTenant.unit_type})` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Monthly Rent</p>
                <p className="font-semibold text-emerald-600">
                  {profileTenant.monthly_rent ? formatINR(profileTenant.monthly_rent) : '—'}
                </p>
              </div>
            </div>

            <h4 className="text-sm font-semibold mb-2">
              Payment History ({profileTenant.payments?.length || 0} records)
            </h4>
            {profileTenant.payments?.length === 0 ? (
              <p className="text-sm text-slate-500">No payments recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                      <th className="py-2 px-2">ID</th>
                      <th className="py-2 px-2">Billing Month</th>
                      <th className="py-2 px-2">Amount</th>
                      <th className="py-2 px-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {profileTenant.payments.map((p) => (
                      <tr key={p.payment_id}>
                        <td className="py-2 px-2 text-slate-500">#{p.payment_id}</td>
                        <td className="py-2 px-2 font-medium">{formatMonthYear(p.pay_month)}</td>
                        <td className="py-2 px-2 font-semibold">{formatINR(p.amount)}</td>
                        <td className="py-2 px-2"><StatusBadge status={p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(moveOutTarget)}
        title="Confirm Tenant Move-Out"
        message={`Move out '${moveOutTarget?.name}' from Unit #${moveOutTarget?.unit_id} (${moveOutTarget?.property_name})? This runs in a database transaction: the unit becomes Vacant and all historical RentPayment records are preserved.`}
        confirmLabel="Confirm Move-Out"
        loading={movingOut}
        onConfirm={handleMoveOut}
        onCancel={() => setMoveOutTarget(null)}
      />
    </DashboardLayout>
  );
}

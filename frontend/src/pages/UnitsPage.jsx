import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X, ArrowUpDown } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import { TableSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';

const UNIT_TYPES = ['1RK', '1BHK', '2BHK', '3BHK', '4BHK', 'Studio'];
const UNIT_STATUSES = ['Vacant', 'Occupied', 'Maintenance'];
const PAGE_SIZE = 10;

export default function UnitsPage() {
  const [units, setUnits] = useState([]);
  const [properties, setProperties] = useState([]);
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState({
    search: '',
    property_id: '',
    city: '',
    unit_type: '',
    status: '',
    min_rent: '',
    max_rent: '',
    sort_by: 'unit_id',
    sort_dir: 'asc',
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    property_id: '',
    unit_type: '2BHK',
    monthly_rent: '',
    status: 'Vacant',
  });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { showToast } = useToast();

  const loadProperties = async () => {
    try {
      const res = await api.get('/properties');
      setProperties(res.data.properties || []);
      setCities(res.data.cities || []);
    } catch {
      // Handled silently
    }
  };

  const fetchUnits = async () => {
    setLoading(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '' && v !== null) params[k] = v;
      });
      const res = await api.get('/units', { params });
      setUnits(res.data.units || []);
      setPage(1);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load rental units.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProperties();
  }, []);

  useEffect(() => {
    fetchUnits();
  }, [filters.property_id, filters.city, filters.unit_type, filters.status, filters.sort_by, filters.sort_dir]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      property_id: properties[0]?.property_id || '',
      unit_type: '2BHK',
      monthly_rent: '',
      status: 'Vacant',
    });
    setFormOpen(true);
  };

  const openEdit = (unit) => {
    setEditing(unit);
    setForm({
      property_id: unit.property_id,
      unit_type: unit.unit_type,
      monthly_rent: unit.monthly_rent,
      status: unit.status,
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const rent = Number(form.monthly_rent);
    if (!form.property_id) {
      showToast('Please select an associated property.', 'error');
      return;
    }
    if (!rent || rent <= 0) {
      showToast('Monthly rent must be greater than ₹0.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        property_id: Number(form.property_id),
        unit_type: form.unit_type,
        monthly_rent: rent,
        status: form.status,
      };
      if (editing) {
        await api.put(`/units/${editing.unit_id}`, payload);
        showToast('Rental unit updated successfully.', 'success');
      } else {
        await api.post('/units', payload);
        showToast('Rental unit created successfully.', 'success');
      }
      setFormOpen(false);
      fetchUnits();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to save unit.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/units/${deleteTarget.unit_id}`);
      showToast(`Deleted unit #${deleteTarget.unit_id}.`, 'success');
      setDeleteTarget(null);
      fetchUnits();
    } catch (err) {
      showToast(err.response?.data?.error || 'Cannot delete unit.', 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const toggleSortRent = () => {
    setFilters((prev) => ({
      ...prev,
      sort_by: 'monthly_rent',
      sort_dir: prev.sort_by === 'monthly_rent' && prev.sort_dir === 'asc' ? 'desc' : 'asc',
    }));
  };

  const totalPages = Math.max(1, Math.ceil(units.length / PAGE_SIZE));
  const paginated = units.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DashboardLayout
      title="Rental Units"
      subtitle="Manage unit inventory, rent pricing, occupancy status, and tenant assignments"
    >
      <div className="space-y-5">
        {/* Filters Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && fetchUnits()}
                  placeholder="Search unit, property, tenant..."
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
                value={filters.city}
                onChange={(e) => setFilters({ ...filters, city: e.target.value })}
                aria-label="Filter by city"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="">All Cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={filters.unit_type}
                onChange={(e) => setFilters({ ...filters, unit_type: e.target.value })}
                aria-label="Filter by unit type"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="">All Types</option>
                {UNIT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                aria-label="Filter by status"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="">All Statuses</option>
                {UNIT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" /> Add Rental Unit
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <input
              type="number"
              min="0"
              value={filters.min_rent}
              onChange={(e) => setFilters({ ...filters, min_rent: e.target.value })}
              placeholder="Min Rent (₹)"
              className="w-36 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <input
              type="number"
              min="0"
              value={filters.max_rent}
              onChange={(e) => setFilters({ ...filters, max_rent: e.target.value })}
              placeholder="Max Rent (₹)"
              className="w-36 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <button
              onClick={fetchUnits}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 text-white"
            >
              Apply Rent Filter
            </button>
            <button
              onClick={toggleSortRent}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              Sort Rent ({filters.sort_by === 'monthly_rent' ? filters.sort_dir.toUpperCase() : 'ASC'})
            </button>
          </div>
        </div>

        {/* Units Table */}
        {loading ? (
          <TableSkeleton rows={8} />
        ) : units.length === 0 ? (
          <EmptyState
            title="No rental units found"
            description="Adjust your filters or add a new rental unit to a property."
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="py-3 px-3">Unit ID</th>
                    <th className="py-3 px-3">Property</th>
                    <th className="py-3 px-3">City</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Monthly Rent</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Assigned Tenant</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginated.map((u) => (
                    <tr key={u.unit_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-semibold text-slate-600 dark:text-slate-300">#{u.unit_id}</td>
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">{u.property_name}</td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{u.city}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                          {u.unit_type}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">{formatINR(u.monthly_rent)}</td>
                      <td className="py-3 px-3"><StatusBadge status={u.status} /></td>
                      <td className="py-3 px-3">
                        {u.tenant_name ? (
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white">{u.tenant_name}</p>
                            <p className="text-xs text-slate-500">{u.tenant_phone}</p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right space-x-1">
                        <button
                          onClick={() => openEdit(u)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                          title="Edit Unit"
                        >
                          <Pencil className="w-4 h-4 inline" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(u)}
                          disabled={Boolean(u.tenant_id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-30"
                          title={u.tenant_id ? 'Cannot delete occupied unit' : 'Delete Unit'}
                        >
                          <Trash2 className="w-4 h-4 inline" />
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
              totalItems={units.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Add/Edit Unit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editing ? `Edit Unit #${editing.unit_id}` : 'Add Rental Unit'}
              </h3>
              <button onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="unit-prop" className="block text-sm font-medium mb-1">Property</label>
                <select
                  id="unit-prop"
                  required
                  value={form.property_id}
                  onChange={(e) => setForm({ ...form, property_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="">Select Property</option>
                  {properties.map((p) => (
                    <option key={p.property_id} value={p.property_id}>{p.name} ({p.city})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="unit-type" className="block text-sm font-medium mb-1">Unit Type</label>
                  <select
                    id="unit-type"
                    value={form.unit_type}
                    onChange={(e) => setForm({ ...form, unit_type: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {UNIT_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="unit-status" className="block text-sm font-medium mb-1">Status</label>
                  <select
                    id="unit-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    disabled={Boolean(editing?.tenant_id)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm disabled:opacity-60"
                  >
                    {editing?.tenant_id ? (
                      <option value="Occupied">Occupied</option>
                    ) : (
                      <>
                        <option value="Vacant">Vacant</option>
                        <option value="Maintenance">Maintenance</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="unit-rent" className="block text-sm font-medium mb-1">Monthly Rent (₹)</label>
                <input
                  id="unit-rent"
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={form.monthly_rent}
                  onChange={(e) => setForm({ ...form, monthly_rent: e.target.value })}
                  placeholder="e.g. 18500"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">Database constraint enforces monthly_rent &gt; 0.</p>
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
                  {saving ? 'Saving...' : editing ? 'Update Unit' : 'Create Unit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Rental Unit"
        message={`Delete unit #${deleteTarget?.unit_id} (${deleteTarget?.unit_type}) at ${deleteTarget?.property_name}? Units with active tenants cannot be deleted.`}
        confirmLabel="Delete Unit"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}

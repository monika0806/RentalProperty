import { useEffect, useState } from 'react';
import {
  Building2,
  MapPin,
  UserCheck,
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  LayoutGrid,
  Table as TableIcon,
  X,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import { CardSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';

const PROPERTY_IMAGES = [
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=75',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=75',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=75',
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=75',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=75',
];

const PAGE_SIZE = 6;

export default function PropertiesPage() {
  const [properties, setProperties] = useState([]);
  const [cities, setCities] = useState([]);
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [viewMode, setViewMode] = useState('cards');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', city: '', owner_name: '' });
  const [saving, setSaving] = useState(false);

  const [detailProp, setDetailProp] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { showToast } = useToast();

  const fetchProperties = async () => {
    setLoading(true);
    try {
      const res = await api.get('/properties', {
        params: { search: search.trim() || undefined, city: cityFilter || undefined },
      });
      setProperties(res.data.properties || []);
      setCities(res.data.cities || []);
      setPage(1);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to fetch properties.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, [cityFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchProperties();
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', city: '', owner_name: '' });
    setFormOpen(true);
  };

  const openEdit = (prop) => {
    setEditing(prop);
    setForm({ name: prop.name, city: prop.city, owner_name: prop.owner_name });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.city.trim() || !form.owner_name.trim()) {
      showToast('Please fill in property name, city, and owner name.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/properties/${editing.property_id}`, form);
        showToast('Property updated successfully.', 'success');
      } else {
        await api.post('/properties', form);
        showToast('Property added successfully.', 'success');
      }
      setFormOpen(false);
      fetchProperties();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to save property.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (propId) => {
    try {
      const res = await api.get(`/properties/${propId}`);
      setDetailProp(res.data.property);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load property details.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/properties/${deleteTarget.property_id}`);
      showToast(`Deleted property '${deleteTarget.name}'.`, 'success');
      setDeleteTarget(null);
      fetchProperties();
    } catch (err) {
      showToast(err.response?.data?.error || 'Cannot delete property.', 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(properties.length / PAGE_SIZE));
  const paginated = properties.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DashboardLayout
      title="Properties"
      subtitle="Manage residential buildings, unit counts, and property-wise income"
    >
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[210px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search property, owner, or city..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>

            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              aria-label="Filter by city"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            >
              <option value="">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 transition"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-lg transition ${viewMode === 'cards' ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-xs' : 'text-slate-500'}`}
                aria-label="Card view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition ${viewMode === 'table' ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-xs' : 'text-slate-500'}`}
                aria-label="Table view"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" /> Add Property
            </button>
          </div>
        </div>

        {loading ? (
          <CardSkeleton count={6} />
        ) : properties.length === 0 ? (
          <EmptyState
            title="No properties match your filter"
            description="Add a new residential property or clear your search/city filters."
            action={
              <button
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" /> Add Property
              </button>
            }
          />
        ) : viewMode === 'cards' ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {paginated.map((prop, index) => (
                <div
                  key={prop.property_id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-lg transition flex flex-col"
                >
                  <div className="relative h-44 bg-slate-200 dark:bg-slate-800">
                    <img
                      src={PROPERTY_IMAGES[(prop.property_id + index) % PROPERTY_IMAGES.length]}
                      alt={prop.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-950/75 text-white text-xs font-semibold flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-400" /> {prop.city}
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">{prop.name}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-500" /> Owner: {prop.owner_name}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 dark:bg-slate-950 rounded-xl p-3 border border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="text-base font-bold text-slate-900 dark:text-white">{prop.total_units}</p>
                        <p className="text-[11px] text-slate-500">Total Units</p>
                      </div>
                      <div>
                        <p className="text-base font-bold text-blue-600 dark:text-blue-400">{prop.occupied_units}</p>
                        <p className="text-[11px] text-slate-500">Occupied</p>
                      </div>
                      <div>
                        <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">{prop.vacant_units}</p>
                        <p className="text-[11px] text-slate-500">Vacant</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">This Month Income</p>
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {formatINR(prop.current_month_income)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openDetails(prop.property_id)}
                          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(prop)}
                          className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition"
                          title="Edit Property"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(prop)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                          title="Delete Property"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={properties.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="py-3 px-3">ID</th>
                    <th className="py-3 px-3">Property Name</th>
                    <th className="py-3 px-3">City</th>
                    <th className="py-3 px-3">Owner</th>
                    <th className="py-3 px-3">Units (Occ / Vac)</th>
                    <th className="py-3 px-3">Monthly Income</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginated.map((prop) => (
                    <tr key={prop.property_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 text-slate-500">#{prop.property_id}</td>
                      <td className="py-3 px-3 font-semibold">{prop.name}</td>
                      <td className="py-3 px-3">{prop.city}</td>
                      <td className="py-3 px-3">{prop.owner_name}</td>
                      <td className="py-3 px-3">
                        {prop.total_units} ({prop.occupied_units} occ / {prop.vacant_units} vac)
                      </td>
                      <td className="py-3 px-3 font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatINR(prop.current_month_income)}
                      </td>
                      <td className="py-3 px-3 text-right space-x-1">
                        <button onClick={() => openDetails(prop.property_id)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg">
                          <Eye className="w-4 h-4 inline" />
                        </button>
                        <button onClick={() => openEdit(prop)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg">
                          <Pencil className="w-4 h-4 inline" />
                        </button>
                        <button onClick={() => setDeleteTarget(prop)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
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
              totalItems={properties.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Add / Edit Property Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-500" />
                {editing ? 'Edit Property' : 'Add New Property'}
              </h3>
              <button onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="prop-name" className="block text-sm font-medium mb-1">Property Name</label>
                <input
                  id="prop-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Emerald Enclave"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="prop-city" className="block text-sm font-medium mb-1">City</label>
                <input
                  id="prop-city"
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="e.g. Bengaluru"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="prop-owner" className="block text-sm font-medium mb-1">Owner Name</label>
                <input
                  id="prop-owner"
                  type="text"
                  required
                  value={form.owner_name}
                  onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                  placeholder="e.g. Rajeshwari Rao"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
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
                  {saving ? 'Saving...' : editing ? 'Update Property' : 'Create Property'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Property Detail Modal */}
      {detailProp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">{detailProp.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {detailProp.city} · Owner: {detailProp.owner_name}
                </p>
              </div>
              <button onClick={() => setDetailProp(null)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <h4 className="text-sm font-semibold mb-2">Rental Units ({detailProp.units?.length || 0})</h4>
            {detailProp.units?.length === 0 ? (
              <p className="text-sm text-slate-500">No units added to this property yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                      <th className="py-2 px-2">Unit ID</th>
                      <th className="py-2 px-2">Type</th>
                      <th className="py-2 px-2">Monthly Rent</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 px-2">Assigned Tenant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detailProp.units.map((u) => (
                      <tr key={u.unit_id}>
                        <td className="py-2.5 px-2 font-medium">#{u.unit_id}</td>
                        <td className="py-2.5 px-2">{u.unit_type}</td>
                        <td className="py-2.5 px-2 font-semibold">{formatINR(u.monthly_rent)}</td>
                        <td className="py-2.5 px-2"><StatusBadge status={u.status} /></td>
                        <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                          {u.tenant_name ? `${u.tenant_name} (${u.tenant_phone})` : '—'}
                        </td>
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
        open={Boolean(deleteTarget)}
        title="Delete Property"
        message={`Are you sure you want to delete '${deleteTarget?.name}'? Properties with existing rental units cannot be deleted to preserve referential integrity.`}
        confirmLabel="Delete Property"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}

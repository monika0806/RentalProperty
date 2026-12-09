import { useEffect, useState } from 'react';
import { Save, Sun, Moon, CalendarClock, Contact } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

export default function SettingsPage() {
  const [form, setForm] = useState({
    rent_due_day: '5',
    landlord_contact_name: '',
    landlord_contact_email: '',
    landlord_contact_phone: '',
    landlord_office_address: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const { darkMode, toggleTheme } = useTheme();
  const { showToast } = useToast();

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => {
        if (res.data.settings) {
          setForm((prev) => ({ ...prev, ...res.data.settings }));
        }
      })
      .catch((err) => {
        showToast(err.response?.data?.error || 'Failed to load settings.', 'error');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const day = Number(form.rent_due_day);
    if (!Number.isInteger(day) || day < 1 || day > 28) {
      showToast('Monthly due day must be an integer between 1 and 28.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.put('/settings', form);
      showToast('System settings saved to MySQL.', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Settings"
      subtitle="Configure monthly rent due date, tenant portal landlord contact info, and theme"
    >
      <div className="max-w-3xl space-y-6">
        {/* Theme Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Appearance Mode</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Switch between Light and Dark theme across RentEase.
            </p>
          </div>
          <button
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>

        {/* Billing & Contact Settings */}
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <CalendarClock className="w-5 h-5 text-emerald-500" />
            <h2 className="text-base font-bold">Monthly Billing &amp; Landlord Contact</h2>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500">Loading settings...</p>
          ) : (
            <>
              <div>
                <label htmlFor="due-day" className="block text-sm font-medium mb-1">
                  Monthly Rent Due Day (1–28, default 5th)
                </label>
                <input
                  id="due-day"
                  type="number"
                  min="1"
                  max="28"
                  required
                  value={form.rent_due_day}
                  onChange={(e) => setForm({ ...form, rent_due_day: e.target.value })}
                  className="w-40 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Unpaid Pending bills after this day of the month are automatically flagged as Late.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                <Contact className="w-4 h-4 text-emerald-500" /> Landlord Contact Information (Shown in Tenant Portal)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-name" className="block text-xs font-semibold mb-1">Contact Name</label>
                  <input
                    id="c-name"
                    type="text"
                    value={form.landlord_contact_name}
                    onChange={(e) => setForm({ ...form, landlord_contact_name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="c-phone" className="block text-xs font-semibold mb-1">Phone Number</label>
                  <input
                    id="c-phone"
                    type="text"
                    value={form.landlord_contact_phone}
                    onChange={(e) => setForm({ ...form, landlord_contact_phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="c-email" className="block text-xs font-semibold mb-1">Support Email</label>
                  <input
                    id="c-email"
                    type="email"
                    value={form.landlord_contact_email}
                    onChange={(e) => setForm({ ...form, landlord_contact_email: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="c-addr" className="block text-xs font-semibold mb-1">Office Address</label>
                  <input
                    id="c-addr"
                    type="text"
                    value={form.landlord_office_address}
                    onChange={(e) => setForm({ ...form, landlord_office_address: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
                >
                  <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </DashboardLayout>
  );
}

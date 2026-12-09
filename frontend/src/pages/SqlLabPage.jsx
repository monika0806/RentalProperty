import { useEffect, useState } from 'react';
import { Play, Database, Table2, CheckCircle2, AlertCircle, ShieldAlert, KeyRound } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import ConfirmDialog from '../components/ConfirmDialog';
import { TableSkeleton } from '../components/SkeletonLoader';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatDateDDMMYYYY, formatINR } from '../utils/formatters';

export default function SqlLabPage() {
  const [activeTab, setActiveTab] = useState('queries');
  const [queries, setQueries] = useState([]);
  const [schema, setSchema] = useState(null);
  const [selectedId, setSelectedId] = useState('1');
  const [paramValues, setParamValues] = useState({});
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState(null);
  const [confirmQuery, setConfirmQuery] = useState(null);

  const { showToast } = useToast();

  useEffect(() => {
    api
      .get('/sql/queries')
      .then((res) => {
        const list = res.data.queries || [];
        setQueries(list);
        setSchema(res.data.schema || null);
        const defaults = {};
        list.forEach((q) => {
          defaults[q.id] = {};
          (q.params || []).forEach((p) => {
            defaults[q.id][p.name] = p.default;
          });
        });
        setParamValues(defaults);
      })
      .catch((err) => {
        showToast(err.response?.data?.error || 'Failed to load SQL Lab.', 'error');
      })
      .finally(() => setLoading(false));
  }, []);

  const executeQuery = async (query, confirmed = false) => {
    if (query.requires_confirmation && !confirmed) {
      setConfirmQuery(query);
      return;
    }
    setConfirmQuery(null);
    setRunningId(query.id);
    try {
      const payload = {
        ...(paramValues[query.id] || {}),
        confirmed,
      };
      const res = await api.post(`/sql/execute/${query.id}`, payload);
      setResults((prev) => ({
        ...prev,
        [query.id]: {
          ok: true,
          rows: res.data.rows || [],
          count: res.data.count ?? 0,
          message: res.data.message,
        },
      }));
      showToast(`${query.number} executed (${res.data.count} rows).`, 'success');
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Query execution failed.';
      setResults((prev) => ({
        ...prev,
        [query.id]: {
          ok: false,
          rows: [],
          count: 0,
          message: errMsg,
        },
      }));
      showToast(errMsg, 'error');
    } finally {
      setRunningId(null);
    }
  };

  const activeQuery = queries.find((q) => q.id === selectedId) || queries[0];
  const activeResult = activeQuery ? results[activeQuery.id] : null;

  const formatCell = (key, val) => {
    if (val === null || val === undefined) return <span className="text-slate-400 italic">NULL</span>;
    if (key.includes('rent') || key.includes('income') || key === 'amount') {
      return formatINR(val);
    }
    if (key.includes('date') || key === 'pay_month') {
      return formatDateDDMMYYYY(val);
    }
    return String(val);
  };

  return (
    <DashboardLayout
      title="SQL Lab"
      subtitle="Academic DBMS Evaluation: execute all 10 mandatory parameterized SQL queries + Bonus RANK() & inspect schema"
    >
      <div className="space-y-6">
        {/* Top Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800">
            <button
              onClick={() => setActiveTab('queries')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'queries'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Database className="w-4 h-4" /> SQL Queries (11)
            </button>
            <button
              onClick={() => setActiveTab('schema')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'schema'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Table2 className="w-4 h-4" /> Database Schema &amp; ER Diagram
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-4 h-4 text-emerald-500" />
            Parameterized predefined queries only (SQL-injection safe)
          </span>
        </div>

        {loading ? (
          <TableSkeleton rows={8} />
        ) : activeTab === 'queries' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Query Selector List */}
            <div className="lg:col-span-4 space-y-2">
              {queries.map((q) => {
                const isSelected = activeQuery?.id === q.id;
                return (
                  <button
                    key={q.id}
                    onClick={() => setSelectedId(q.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition ${
                      isSelected
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A] shadow-md'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-emerald-500 text-white'
                            : 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {q.number}
                      </span>
                      {results[q.id]?.ok && (
                        <span className="text-[11px] font-semibold opacity-80">
                          {results[q.id].count} rows
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold leading-snug">{q.title}</p>
                  </button>
                );
              })}
            </div>

            {/* Active Query Runner & Results */}
            {activeQuery && (
              <div className="lg:col-span-8 space-y-5">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        {activeQuery.number}
                      </span>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                        {activeQuery.title}
                      </h2>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(activeQuery.concepts || []).map((c) => (
                        <span
                          key={c}
                          className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300">{activeQuery.explanation}</p>

                  {/* SQL Statement */}
                  <pre className="p-4 rounded-xl bg-slate-950 text-emerald-300 text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed border border-slate-800">
                    {activeQuery.sql}
                  </pre>

                  {/* Parameters + Run Button */}
                  <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
                    <div className="flex flex-wrap items-end gap-3">
                      {(activeQuery.params || []).map((p) => (
                        <div key={p.name}>
                          <label className="block text-xs font-semibold text-slate-500 mb-1">
                            {p.label}
                          </label>
                          {p.type === 'select' ? (
                            <select
                              value={paramValues[activeQuery.id]?.[p.name] ?? p.default}
                              onChange={(e) =>
                                setParamValues((prev) => ({
                                  ...prev,
                                  [activeQuery.id]: { ...prev[activeQuery.id], [p.name]: e.target.value },
                                }))
                              }
                              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                            >
                              {p.options.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={p.type}
                              value={paramValues[activeQuery.id]?.[p.name] ?? p.default}
                              onChange={(e) =>
                                setParamValues((prev) => ({
                                  ...prev,
                                  [activeQuery.id]: { ...prev[activeQuery.id], [p.name]: e.target.value },
                                }))
                              }
                              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                            />
                          )}
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={() => executeQuery(activeQuery, false)}
                      disabled={runningId === activeQuery.id}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
                    >
                      <Play className="w-4 h-4" />
                      {runningId === activeQuery.id ? 'Executing...' : 'Run Query'}
                    </button>
                  </div>
                </div>

                {/* Output Results Table */}
                {activeResult && (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
                    <div
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-xl text-sm border ${
                        activeResult.ok
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {activeResult.ok ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
                        <span className="font-medium">{activeResult.message}</span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/70 dark:bg-slate-900 text-xs font-bold shrink-0">
                        {activeResult.count} record(s)
                      </span>
                    </div>

                    {activeResult.rows.length > 0 && (
                      <div className="overflow-x-auto max-h-[420px]">
                        <table className="w-full text-sm text-left">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                              {Object.keys(activeResult.rows[0]).map((col) => (
                                <th key={col} className="py-2.5 px-3 whitespace-nowrap">{col}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {activeResult.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                {Object.entries(row).map(([k, v]) => (
                                  <td key={k} className="py-2.5 px-3 whitespace-nowrap">
                                    {formatCell(k, v)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Database Schema & ER Diagram Tab */
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
              <h2 className="text-lg font-bold mb-1">Entity-Relationship Overview (3NF Core Schema)</h2>
              <p className="text-xs text-slate-500 mb-5">
                Database: <code className="font-semibold">rental_management</code> — strictly 4 core rental tables
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {(schema?.core_tables || []).map((tbl) => (
                  <div
                    key={tbl.name}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950"
                  >
                    <div className="bg-[#0B1F3A] text-white px-4 py-3 flex items-center justify-between">
                      <span className="font-bold text-sm">{tbl.name}</span>
                      <KeyRound className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="p-3.5 space-y-2">
                      <p className="text-xs text-slate-500 dark:text-slate-400">{tbl.description}</p>
                      <ul className="space-y-1.5 text-xs">
                        {tbl.columns.map((c) => (
                          <li key={c.name} className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <div className="flex items-center justify-between font-semibold">
                              <span>{c.name}</span>
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{c.type}</span>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">{c.constraints}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
                <h3 className="text-base font-bold">Relationships &amp; Cardinalities</h3>
                <ul className="space-y-2 text-sm">
                  {(schema?.relationships || []).map((rel) => (
                    <li key={rel} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs">
                      {rel}
                    </li>
                  ))}
                </ul>
                <h4 className="text-sm font-bold pt-2">Optional Support Extensions (Separate from Core 4)</h4>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-5">
                  {(schema?.optional_extensions || []).map((ext) => (
                    <li key={ext}>{ext}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-900 p-5 space-y-2">
                <h3 className="text-base font-bold text-amber-900 dark:text-amber-300">
                  Academic Note: 4-Table Schema Design Trade-offs
                </h3>
                <p className="text-sm text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                  {schema?.limitations_note}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmQuery)}
        title="Confirm Transactional UPDATE Demonstration"
        message={`Execute '${confirmQuery?.title}'? This runs an atomic MySQL transaction (START TRANSACTION / COMMIT or ROLLBACK) on the rental_management database.`}
        confirmLabel="Execute Transaction"
        variant="primary"
        onConfirm={() => executeQuery(confirmQuery, true)}
        onCancel={() => setConfirmQuery(null)}
      />
    </DashboardLayout>
  );
}

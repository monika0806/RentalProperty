import { Link } from 'react-router-dom';
import {
  Building2,
  ShieldCheck,
  IndianRupee,
  BarChart3,
  Database,
  CheckCircle2,
  ArrowRight,
  KeyRound,
  Users,
  Sun,
  Moon,
} from 'lucide-react';
import Logo from '../components/Logo';
import { useTheme } from '../context/ThemeContext';

const HERO_IMG =
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';

export default function LandingPage() {
  const { darkMode, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/">
            <Logo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-emerald-600 transition">Features</a>
            <a href="#rent-tracking" className="hover:text-emerald-600 transition">Rent Tracking</a>
            <a href="#benefits" className="hover:text-emerald-600 transition">Benefits</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/login?role=tenant"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Tenant Login
            </Link>
            <Link
              to="/login?role=landlord"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20 transition"
            >
              Landlord Login <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0B1F3A] text-white">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B1F3A] via-[#102A43] to-[#081526] opacity-95" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold tracking-wide">
              <Database className="w-3.5 h-3.5" /> Relational MySQL 8+ DBMS Engineering Platform
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Manage Properties. <br />
              <span className="text-emerald-400">Track Rent.</span> Simplify Living.
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              RentEase replaces scattered notebooks and spreadsheets with a centralized, relational
              Rental Property Management System. Monitor multi-city apartments, enforce 1-to-1 unit
              occupancy rules, automate monthly rent tracking, and run live SQL analytics.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/login?role=landlord"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold shadow-lg shadow-emerald-500/25 transition"
              >
                <KeyRound className="w-4 h-4" /> Landlord Portal Login
              </Link>
              <Link
                to="/login?role=tenant"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold transition"
              >
                <Users className="w-4 h-4" /> Tenant Portal Login
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 max-w-lg">
              <div>
                <p className="text-2xl font-bold text-emerald-400">3NF</p>
                <p className="text-xs text-slate-300">Normalized Schema</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-emerald-400">11</p>
                <p className="text-xs text-slate-300">Live SQL Lab Queries</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-emerald-400">ACID</p>
                <p className="text-xs text-slate-300">Transactional Integrity</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-white/15 bg-slate-900">
              <img
                src={HERO_IMG}
                alt="Modern residential apartment complex managed on RentEase"
                className="w-full h-80 sm:h-96 object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent p-6">
                <div className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-white">Emerald Enclave · Bengaluru</p>
                    <p className="text-xs text-emerald-300">Real-time Occupancy & Rent Collection Tracking</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
                    Live MySQL Sync
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Property Management Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Property & Unit Management
          </p>
          <h2 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            Built Around Clean Relational Integrity
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400 text-sm sm:text-base">
            Every property, unit, tenant assignment, and rent record is backed by strict MySQL
            primary keys, foreign keys, UNIQUE constraints, and CHECK rules.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Building2,
              title: 'Multi-Property Portfolio',
              desc: 'Organize residential complexes across Bengaluru, Mysuru, Mangaluru, and Tumakuru with real-time unit & income summaries.',
            },
            {
              icon: ShieldCheck,
              title: 'Conflict-Free Unit Assignment',
              desc: 'Unique nullable foreign keys and database transactions guarantee one unit never hosts two active tenants simultaneously.',
            },
            {
              icon: Database,
              title: 'Interactive SQL Lab',
              desc: 'Execute all 10 mandatory SQL queries plus the RANK() window function directly against live MySQL data with schema docs.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs hover:shadow-md transition"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rent Tracking Features */}
      <section id="rent-tracking" className="bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-5">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
              Rent Tracking & Reporting
            </p>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
              Never Miss a Monthly Rent Cycle Again
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base leading-relaxed">
              Generate monthly bills for active tenants in one click, flag unpaid dues automatically
              after your configurable due date (default 5th of every month), and export vacancy,
              income, and overdue reports to CSV or print-ready receipts.
            </p>
            <ul className="space-y-3 text-sm">
              {[
                'Automatic duplicate billing prevention via UNIQUE (tenant_id, pay_month)',
                'Move-out retains complete historical RentPayment records safely',
                'Interactive Recharts analytics for monthly trends and property rankings',
                'Dedicated Tenant Portal for self-service receipts & landlord contacts',
              ].map((pt) => (
                <li key={pt} className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div id="benefits" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: IndianRupee, label: '₹ INR Formatting', sub: 'Accurate Indian currency & DD/MM/YYYY dates' },
              { icon: BarChart3, label: 'Window Rankings', sub: 'RANK() property income leaderboard' },
              { icon: Users, label: 'Role-Based Security', sub: 'JWT auth keeping tenants isolated to own data' },
              { icon: ShieldCheck, label: 'SQL View Reporting', sub: 'Vacancy reports powered by vw_vacant_units' },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                >
                  <Icon className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mb-3" />
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">{card.label}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0B1F3A] text-slate-300 py-10 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo light />
          <p className="text-xs text-slate-400 text-center">
            RentEase — Manage Properties. Track Rent. Simplify Living. · DBMS Engineering Mini-Project
          </p>
          <div className="flex items-center gap-4 text-xs">
            <Link to="/login?role=landlord" className="hover:text-emerald-400 transition">Landlord Login</Link>
            <Link to="/login?role=tenant" className="hover:text-emerald-400 transition">Tenant Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

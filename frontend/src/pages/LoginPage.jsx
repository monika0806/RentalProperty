import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, User, Building2, Users, ArrowLeft, AlertCircle } from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'tenant' ? 'tenant' : 'landlord';

  const [role, setRole] = useState(initialRole);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { user, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate(user.role === 'tenant' ? '/tenant' : '/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!identifier.trim()) {
      setError('Please enter your email address or username.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(identifier.trim(), password, role);
      showToast(`Welcome back, ${loggedInUser.full_name}!`, 'success');
      navigate(loggedInUser.role === 'tenant' ? '/tenant' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoRole) => {
    setRole(demoRole);
    setError('');
    if (demoRole === 'landlord') {
      setIdentifier('landlord@rentease.in');
      setPassword('Landlord@123');
    } else {
      setIdentifier('arjun@rentease.in');
      setPassword('Tenant@123');
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950">
      {/* Left Brand Panel */}
      <div className="lg:w-5/12 bg-[#0B1F3A] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white mb-8">
            <ArrowLeft className="w-4 h-4" /> Back to Home
          </Link>
          <Logo light />
          <h1 className="mt-8 text-3xl font-bold leading-snug">
            Manage Properties. <br />
            <span className="text-emerald-400">Track Rent.</span> Simplify Living.
          </h1>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
            Sign in with your role-scoped RentEase credentials. Landlord and Tenant authentication
            is isolated from the four core rental tables and secured with bcrypt &amp; JWT.
          </p>
        </div>

        <div className="mt-10 p-5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Academic Demo Quick-Fill
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => fillDemo('landlord')}
              className="text-left p-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 transition"
            >
              <p className="text-xs font-bold text-white">Landlord Admin</p>
              <p className="text-[11px] text-slate-300 truncate">landlord@rentease.in</p>
              <p className="text-[11px] text-emerald-300">Pass: Landlord@123</p>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('tenant')}
              className="text-left p-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 transition"
            >
              <p className="text-xs font-bold text-white">Tenant (Arjun)</p>
              <p className="text-[11px] text-slate-300 truncate">arjun@rentease.in</p>
              <p className="text-[11px] text-emerald-300">Pass: Tenant@123</p>
            </button>
          </div>
        </div>
      </div>

      {/* Right Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Sign in to RentEase</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select your account role and enter your credentials.
          </p>

          {/* Role Toggle */}
          <div className="mt-6 grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => { setRole('landlord'); setError(''); }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                role === 'landlord'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-4 h-4" /> Landlord
            </button>
            <button
              type="button"
              onClick={() => { setRole('tenant'); setError(''); }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                role === 'tenant'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" /> Tenant
            </button>
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label htmlFor="identifier" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email or Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={role === 'landlord' ? 'landlord@rentease.in' : 'arjun@rentease.in'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 transition disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : `Sign in as ${role === 'landlord' ? 'Landlord' : 'Tenant'}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorMessage } from '../components/Spinner.jsx';

export default function LoginPage({ mode = 'login' }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from ?? '/';
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (isRegister && form.password.length < 12) {
      setError('Password must be at least 12 characters.');
      return;
    }
    setBusy(true);
    try {
      if (isRegister) await register(form.name.trim(), form.email.trim(), form.password);
      else await login(form.email.trim(), form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto mt-8 max-w-sm rounded-sm border border-border bg-surface p-6">
      <h1 className="mb-1 text-lg font-semibold">{isRegister ? 'Create your account' : 'Log in to Paper & Poetry'}</h1>
      <p className="mb-4 text-xs text-muted">
        {isRegister ? 'Join to buy books, track orders and earn gift points.' : 'Log in to see your recommendations and order history.'}
      </p>
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        {isRegister && (
          <div>
            <label htmlFor="name" className="field-label">Name</label>
            <input id="name" className="field" autoComplete="name" required maxLength={100} value={form.name} onChange={set('name')} />
          </div>
        )}
        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" type="email" className="field" autoComplete="email" required maxLength={254} value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input
            id="password" type="password" className="field" required maxLength={128}
            autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')}
          />
          {isRegister && <p className="mt-1 text-[0.7rem] text-muted">At least 12 characters.</p>}
        </div>
        <ErrorMessage>{error}</ErrorMessage>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-muted">
        {isRegister ? (
          <>Already have an account? <Link to="/login" state={location.state} className="link">Log in</Link></>
        ) : (
          <>New to Paper & Poetry? <Link to="/register" state={location.state} className="link">Create an account</Link></>
        )}
      </p>
    </div>
  );
}

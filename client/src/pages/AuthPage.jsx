import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button, Field } from '../components/ui';

const COPY = {
  login: {
    title: 'Welcome back',
    subtitle: 'Sign in to manage your tasks.',
    submit: 'Sign in',
    switchText: "Don't have an account?",
    switchLink: { to: '/register', label: 'Create one' },
  },
  register: {
    title: 'Create your account',
    subtitle: 'Plan smarter with AI-assisted tasks.',
    submit: 'Create account',
    switchText: 'Already have an account?',
    switchLink: { to: '/login', label: 'Sign in' },
  },
};

// Client-side checks mirror the server's rules for instant feedback.
// The server still validates everything; this is only for UX.
function validate(mode, v) {
  const e = {};
  if (mode === 'register' && v.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
  if (!/^\S+@\S+\.\S+$/.test(v.email)) e.email = 'Enter a valid email address';
  if (mode === 'register') {
    if (v.password.length < 8) e.password = 'Password must be at least 8 characters';
    else if (!/[A-Za-z]/.test(v.password) || !/\d/.test(v.password))
      e.password = 'Password must contain a letter and a number';
  } else if (!v.password) e.password = 'Password is required';
  return e;
}

/** Shared login / register page. */
export default function AuthPage({ mode }) {
  const copy = COPY[mode];
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(mode, values);
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      if (mode === 'login') await login({ email: values.email, password: values.password });
      else await register(values);
      navigate(location.state?.from?.pathname ?? '/', { replace: true });
    } catch (err) {
      // Map server field errors back onto the inputs.
      if (err.details?.length) {
        setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      }
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand brand-lg">
          <span className="brand-mark" aria-hidden>
            ✓
          </span>
          TaskFlow <span className="brand-ai">AI</span>
        </div>
        <h1>{copy.title}</h1>
        <p className="muted">{copy.subtitle}</p>

        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate className="stack">
          {mode === 'register' && (
            <Field label="Name" error={errors.name}>
              {(p) => <input {...p} autoComplete="name" value={values.name} onChange={set('name')} />}
            </Field>
          )}
          <Field label="Email" error={errors.email}>
            {(p) => (
              <input {...p} type="email" autoComplete="email" value={values.email} onChange={set('email')} />
            )}
          </Field>
          <Field
            label="Password"
            error={errors.password}
            hint={mode === 'register' ? 'At least 8 characters, with a letter and a number.' : undefined}
          >
            {(p) => (
              <input
                {...p}
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={values.password}
                onChange={set('password')}
              />
            )}
          </Field>
          <Button type="submit" loading={submitting} className="btn-block">
            {copy.submit}
          </Button>
        </form>

        <p className="auth-switch">
          {copy.switchText} <Link to={copy.switchLink.to}>{copy.switchLink.label}</Link>
        </p>
      </div>
    </div>
  );
}

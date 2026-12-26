import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { asset } from './catalog.js';
import { emailError, Field, phoneError, required, useLocalForm } from './forms.jsx';
import { useAccount } from './account-store.jsx';

export const validContact = ({ name, email, phone }) => ({
  name: required(name, 'Enter your name.'), email: emailError(email), phone: phoneError(phone),
});

export function validPassword({ password, confirmPassword }) {
  return {
    password: password.trim().length < 8 ? 'Use at least 8 characters.' : '',
    confirmPassword: password !== confirmPassword ? 'Passwords must match.' : '',
  };
}

export function useAccountForm(validate, save) {
  const [status, setStatus] = useState({});
  const saving = useRef(false);
  const form = useLocalForm(validate, async values => {
    if (saving.current) return;
    saving.current = true;
    setStatus({ pending: true });
    try { setStatus({ success: await save(values) }); }
    catch (error) { setStatus({ error: error.message || 'Could not save your changes.' }); }
    finally { saving.current = false; }
  });
  return { ...form, status, submit: event => { setStatus({}); form.submit(event); } };
}

export function FormNotice({ status }) {
  return <>
    {status.error && <p className="account-form__error" role="alert">{status.error}</p>}
    {status.success && <p className="account-form__success" role="status">{status.success}</p>}
  </>;
}

export function AccountField({ prefix, field, form, label, ...props }) {
  return <Field id={prefix + '-' + field} name={field} label={label} placeholder={label} error={form.errors[field]} clear={form.clear} {...props} />;
}

export function useLoginLink() {
  const location = useLocation();
  return { to: '/login', state: { background: location, returnTo: location.pathname + location.search + location.hash } };
}

export function AccountActionLink({ to, children, ...props }) {
  const { user } = useAccount();
  const login = useLoginLink();
  return <Link {...props} to={user ? to : login.to} state={user ? undefined : { ...login.state, returnTo: to }}>{children}</Link>;
}

export function AuthDrawer({ mode, background }) {
  const account = useAccount();
  const location = useLocation();
  const navigate = useNavigate();
  const dialog = useRef(null);
  const registering = mode === 'register';
  const reset = mode === 'reset-password';
  const [agreement, setAgreement] = useState(false);
  const destination = location.state?.returnTo || '/account';
  const previous = background ? background.pathname + background.search + background.hash : '/';
  const close = () => navigate(previous, { replace: true });

  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    return () => modal.close();
  }, []);

  const form = useAccountForm(values => {
    if (registering) return {
      ...validContact(values), ...validPassword(values), agreement: agreement ? '' : 'Accept the demo agreement to register.',
    };
    return {
      email: values.email ? emailError(values.email) : values.phone ? '' : 'Enter your email or phone number.',
      phone: !values.email && values.phone ? phoneError(values.phone) : '',
      password: required(values.password, 'Enter your password.'),
    };
  }, async values => {
    await (registering ? account.register(values) : account.login(values));
    navigate(destination, { replace: true });
  });

  const field = { prefix: 'auth', form };
  return <dialog className="auth-drawer" ref={dialog} aria-labelledby="auth-title"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="auth-drawer__panel">
      <h2 id="auth-title" className="visually-hidden">{reset ? 'Forgot password' : registering ? 'Register' : 'Log in'}</h2>
      <div className="auth-drawer__top">
        <nav className="auth-drawer__tabs" aria-label="Account access">
          <Link to="/login" state={location.state} replace aria-current={mode === 'login' ? 'page' : undefined}>Log in</Link>
          <Link to="/register" state={location.state} replace aria-current={registering ? 'page' : undefined}>Register</Link>
        </nav>
        <button className="auth-drawer__close" type="button" aria-label="Close account form" onClick={close}>×</button>
      </div>
      {reset ? <section className="auth-drawer__help">
        <h3>Forgot password</h3>
        <p>This demo keeps accounts in this browser. Password changes are available from your signed-in profile.</p>
        <Link className="outline-button" to="/login" state={location.state} replace>Back to log in</Link>
      </section> : <form className="account-form auth-drawer__form" onSubmit={form.submit} noValidate>
        {registering && <AccountField {...field} field="name" label="Name" autoComplete="name" maxLength={90} />}
        <AccountField {...field} field="email" label={registering ? 'Email' : 'Enter email'} type="email" autoComplete="email" maxLength={160} />
        {!registering && <p className="auth-drawer__divider">or</p>}
        <AccountField {...field} field="phone" label="Phone number" type="tel" autoComplete="tel" maxLength={32} />
        <AccountField {...field} field="password" label="Password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} maxLength={128} />
        {registering ? <>
          <AccountField {...field} field="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" maxLength={128} />
          <label className="auth-drawer__agreement">
            <input type="checkbox" name="agreement" checked={agreement} onChange={event => { setAgreement(event.target.checked); form.clear('agreement'); }}
              aria-invalid={form.errors.agreement ? true : undefined} aria-describedby={form.errors.agreement ? 'auth-agreement-error' : undefined} />
            I agree to use this demo with test details.
          </label>
          {form.errors.agreement && <p className="request-field__error" id="auth-agreement-error">{form.errors.agreement}</p>}
        </> : <Link className="auth-drawer__forgot" to="/reset-password" state={location.state} replace>Forgot password</Link>}
        <FormNotice status={form.status} />
        <button type="submit" className="request-button" disabled={form.status.pending}>{registering ? 'Register' : 'Log in'}</button>
        {!registering && <button className="auth-drawer__google" type="button" disabled aria-describedby="auth-google-note">
          <img src={asset('ae8b111df63f5ae13474bfbc1401efa67cf83c88.png')} alt="" /> Sign up with Google
        </button>}
        {!registering && <p id="auth-google-note" className="auth-drawer__hint">Google sign-in is unavailable in this demo.</p>}
      </form>}
    </div>
  </dialog>;
}

import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Alert, Field } from './ui';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (authError) {
      setError(authError.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : authError.message);
    }
  };

  return (
    <div className="adm-center">
      <form className="adm-card adm-login" onSubmit={submit}>
        <img src="/logo-negro-omri.png" alt="Omri" className="adm-login-logo" />
        <h1>Panel administrativo</h1>
        <Alert>{error}</Alert>
        <Field label="Correo">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </Field>
        <Field label="Contraseña">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Field>
        <button type="submit" className="adm-btn adm-btn-primary adm-btn-block" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}

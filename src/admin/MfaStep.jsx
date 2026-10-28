import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Alert, Field } from './ui';

// Segundo paso del login (TOTP: Google Authenticator, 1Password, Authy…).
// La base exige este paso para ser administrador (database/seguridad.sql).
//   * Sin factor verificado: registra uno nuevo mostrando el QR.
//   * Con factor: pide el código de 6 dígitos.
export default function MfaStep({ email, onVerified, onSignOut }) {
  const [factorId, setFactorId] = useState(null);
  const [enrollment, setEnrollment] = useState(null); // { qr, secret } solo al registrar
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { data, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      const totp = data.all.filter((f) => f.factor_type === 'totp');
      const verified = totp.find((f) => f.status === 'verified');
      if (verified) {
        if (!cancelled) setFactorId(verified.id);
        return;
      }

      // Un registro que se dejó a medias bloquearía el nombre: se descarta.
      for (const factor of totp) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
      const { data: enrolled, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Panel Omri',
      });
      if (enrollError) throw enrollError;
      if (!cancelled) {
        setFactorId(enrolled.id);
        setEnrollment({ qr: enrolled.totp.qr_code, secret: enrolled.totp.secret });
      }
    })().catch((err) => {
      if (!cancelled) setError(err.message || 'No se pudo preparar la verificación.');
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    setBusy(false);
    if (verifyError) {
      setCode('');
      setError(verifyError.code === 'mfa_verification_failed' ? 'Código incorrecto o vencido.' : verifyError.message);
      return;
    }
    onVerified();
  };

  return (
    <div className="adm-center">
      <form className="adm-card adm-login" onSubmit={submit}>
        <img src="/logo-negro-omri.png" alt="Omri" className="adm-login-logo" />
        <h1>{enrollment ? 'Activa la verificación en dos pasos' : 'Verificación en dos pasos'}</h1>
        {enrollment ? (
          <>
            <p>
              Escanea el código con tu app de autenticación (Google Authenticator, 1Password, Authy…) y escribe el
              código de 6 dígitos que aparece.
            </p>
            <img src={enrollment.qr} alt="Código QR para la app de autenticación" className="adm-mfa-qr" />
            <p className="adm-muted adm-small">
              ¿No puedes escanear? Introduce esta clave: <code className="adm-mfa-secret">{enrollment.secret}</code>
            </p>
          </>
        ) : (
          <p>
            Escribe el código de 6 dígitos de tu app de autenticación para <strong>{email}</strong>.
          </p>
        )}
        <Alert>{error}</Alert>
        <Field label="Código">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            disabled={!factorId}
            autoFocus
            required
          />
        </Field>
        <button type="submit" className="adm-btn adm-btn-primary adm-btn-block" disabled={busy || !factorId || code.length !== 6}>
          {busy ? 'Verificando…' : 'Verificar'}
        </button>
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-block" onClick={onSignOut}>
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}

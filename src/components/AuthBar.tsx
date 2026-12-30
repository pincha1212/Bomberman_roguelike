import React, { useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';

interface AuthBarProps {
  currentUser: FirebaseUser | null;
  onLoginSuccess?: () => void;
}

export const AuthBar: React.FC<AuthBarProps> = ({ currentUser, onLoginSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const { loginWithGoogle } = await import('../firebase/authService');
      await loginWithGoogle();
      onLoginSuccess?.();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code !== 'auth/popup-closed-by-user') {
        setErrorMsg('No se pudo iniciar sesión con Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const { loginAsGuest } = await import('../firebase/authService');
      await loginAsGuest();
      onLoginSuccess?.();
    } catch {
      setErrorMsg('No se pudo conectar como invitado.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      const { logout } = await import('../firebase/authService');
      await logout();
    } catch {
      // ignore logout error
    }
  };

  if (currentUser) {
    const isGuest = currentUser.isAnonymous;
    const name = currentUser.displayName || (isGuest ? 'Bomber Invitado' : 'Jugador');
    const photo = currentUser.photoURL;

    return (
      <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-700/80">
        <div className="flex items-center gap-2.5 min-w-0">
          {photo ? (
            <img src={photo} alt={name} className="w-8 h-8 rounded-md object-cover border border-sky-400/40 shrink-0" />
          ) : (
            <div className="w-8 h-8 rounded-md bg-slate-800 border border-slate-600 flex items-center justify-center text-xs font-bold text-sky-300 shrink-0">
              {isGuest ? 'INV' : 'BM'}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 truncate">{name}</div>
            <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-sky-300/85">
              {isGuest ? 'Cuenta invitado' : 'Conectado al ranking'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold tracking-wide bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600/80 transition cursor-pointer shrink-0"
        >
          SALIR
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 border border-sky-400/35 text-xs font-semibold text-slate-100 flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <span className="w-2 h-2 rounded-xs bg-sky-400 inline-block" aria-hidden="true" />
          <span>{loading ? 'CONECTANDO...' : 'ENTRAR CON GOOGLE'}</span>
        </button>
        <button
          type="button"
          onClick={handleGuestLogin}
          disabled={loading}
          className="px-3 py-2 rounded-lg bg-slate-900/80 hover:bg-slate-800 disabled:opacity-60 border border-slate-700 text-xs font-semibold text-slate-300 transition cursor-pointer"
        >
          INVITADO
        </button>
      </div>
      {errorMsg && <p className="text-[11px] text-rose-400 text-center">{errorMsg}</p>}
    </div>
  );
};

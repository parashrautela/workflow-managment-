import { useEffect, useRef, useState } from 'react';
import { request } from '@/lib/api';
let sdk;
export function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (!sdk)
    sdk = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => resolve(window.google.accounts.id);
      script.onerror = () => {
        script.remove();
        sdk = null;
        reject(Error('Google sign-in could not load. Try again.'));
      };
      document.head.appendChild(script);
    });
  return sdk;
}
export function GoogleSignIn({ mode = 'login', onComplete }) {
  const host = useRef(null),
    complete = useRef(onComplete),
    [enabled, setEnabled] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false);
  complete.current = onComplete;
  useEffect(() => {
    let cancelled = false;
    // The server forgets a sign-in after 10 minutes; renew it so a page left open still works.
    const renew = setTimeout(() => setAttempt((value) => value + 1), 9 * 60 * 1000);
    (async () => {
      const config = await request('/api/auth/google/config');
      if (cancelled) return;
      if (!config.enabled) {
        setError('Google sign-in is not configured. Contact a founder.');
        return;
      }
      setEnabled(true);
      const [google, challenge] = await Promise.all([
        loadGoogle(),
        request('/api/auth/google/challenge', { method: 'POST', body: { mode } }),
      ]);
      if (cancelled || !host.current) return;
      google.initialize({
        client_id: config.clientId,
        nonce: challenge.nonce,
        auto_select: false,
        ux_mode: 'popup',
        callback: async (response) => {
          setBusy(true);
          setError('');
          try {
            const result = await request('/api/auth/google/sign-in', {
              method: 'POST',
              body: { credential: response.credential, nonce: challenge.nonce },
            });
            if (result.redirect) {
              window.location.assign(result.redirect);
              return;
            }
            setMessage(result.message || 'Google account connected.');
            complete.current?.(result);
            setAttempt((value) => value + 1);
          } catch (problem) {
            setError(problem.message);
          } finally {
            setBusy(false);
          }
        },
      });
      host.current.replaceChildren();
      google.renderButton(host.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(400, host.current.clientWidth || 300),
      });
    })().catch((problem) => {
      if (!cancelled) setError(problem.message);
    });
    return () => {
      cancelled = true;
      clearTimeout(renew);
    };
  }, [mode, attempt]);
  if (!enabled && !error) return null;
  return (
    <div className="iksha-google">
      {enabled && (
        <div className={`iksha-google-button ${busy ? 'pointer-events-none opacity-60' : ''}`}>
          <span aria-hidden="true">
            <img src="/assets/google-g.png" alt="" width="34" height="32" />
            Continue with Google
          </span>
          {/* Google's real button sits invisibly on top of the drawn one; Google doesn't allow restyling it. */}
          <div className="iksha-google-hit" ref={host} />
        </div>
      )}
      {busy && <p className="text-sm text-muted-foreground">Checking your Google account…</p>}
      {message && (
        <p role="status" className="card-box bg-secondary text-sm">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}{' '}
          <button
            className="underline"
            onClick={() => {
              setError('');
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </p>
      )}
      {mode === 'login' && enabled && (
        <p className="iksha-google-help">
          Already added by a founder? Use that exact Google email for immediate access.
          <br />
          New accounts need founder approval.
        </p>
      )}
    </div>
  );
}

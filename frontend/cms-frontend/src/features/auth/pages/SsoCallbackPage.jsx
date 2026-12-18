import { useEffect, useState, useRef } from 'react';
import { useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { ORG_BRANDING } from '../../../config/siteContent';
import { config } from '../../../config/app.config';

export default function SsoCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { ssoLogin, completeSsoRegistration } = useAuth();

  const [status, setStatus] = useState('processing');
  const [registration, setRegistration] = useState(null);
  const [canteenId, setCanteenId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const attemptedRef = useRef(false);

  const { state } = useLocation();
  const token = searchParams.get('token') || state?.ssoToken;
  const canteens = registration?.CANTEENS || [];

  useEffect(() => {
    if (attemptedRef.current) return;
    attemptedRef.current = true;

    if (!token) {
      setStatus('error');
      setErrorMessage('No SSO authentication token was found in the redirect parameters.');
      return;
    }

    // Remove both the redirect query and manual input from browser history.
    navigate('/sso/callback', { replace: true });
    async function authenticate() {
      try {
        const result = await ssoLogin(token);
        if (result.REGISTRATION_REQUIRED) {
          setRegistration(result);
          setStatus('registration');
        } else {
          setStatus('success');
        }
      } catch (err) {
        setStatus('error');
        const apiError = err.response?.data?.MESSAGE || err.response?.data?.message || err.message || 'SSO Authentication failed or token expired.';
        setErrorMessage(apiError);
      }
    }

    authenticate();
  }, [token, ssoLogin, navigate]);

  useEffect(() => {
    if (status !== 'success') return;
    const timer = setTimeout(() => navigate('/', { replace: true }), 600);
    return () => clearTimeout(timer);
  }, [status, navigate]);

  async function register(event) {
    event.preventDefault();
    if (submitting || !canteenId) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      await completeSsoRegistration(registration.REGISTRATION_TOKEN, canteenId);
      setRegistration(null);
      setStatus('success');
    } catch (err) {
      if (err.response?.status === 401) {
        setRegistration(null);
        setStatus('error');
        setErrorMessage('Your registration has expired. Sign in through SSO again.');
      } else {
        setErrorMessage(err.response?.data?.MESSAGE || err.message || 'Registration failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0F1D] text-slate-100 flex items-center justify-center p-4 font-inter relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/3 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="bg-slate-900/90 border border-slate-800 backdrop-blur-md rounded-3xl p-8 md:p-10 max-w-md w-full text-center shadow-2xl space-y-6 z-10">
        {/* ISRO Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-[0.7rem] font-bold text-orange-400">
          <span>🇮🇳</span> {ORG_BRANDING.ssoBadge}
        </div>

        {status === 'processing' && (
          <div className="space-y-4 py-4 animate-in fade-in">
            <div className="relative w-16 h-16 mx-auto">
              <div className="w-16 h-16 rounded-full border-4 border-slate-800 border-t-orange-500 animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center text-xl">
                🛰️
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold font-grotesk text-white">
                Verifying SSO Credentials
              </h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Checking your employee account…
              </p>
            </div>
          </div>
        )}

        {status === 'registration' && (
          <form className="space-y-5 text-left" onSubmit={register}>
            <div>
              <h1 className="text-xl font-bold text-white">Choose your default canteen</h1>
              <p className="mt-1 text-xs text-slate-400">
                Verify your HR profile details below and select your primary canteen to finish setup.
              </p>
            </div>
            <dl className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Name</dt>
                <dd className="text-right font-semibold text-white">
                  {registration.EMPLOYEE.EMPLOYEENAME} ({registration.EMPLOYEE.EMPCODE})
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Designation</dt>
                <dd className="text-right text-slate-200">
                  {registration.EMPLOYEE.DESGFULLNAME || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Division</dt>
                <dd className="text-right text-slate-200">
                  {registration.EMPLOYEE.DIVNFULLNAME || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Email</dt>
                <dd className="text-right text-slate-200 break-all">
                  {registration.EMPLOYEE.EMAILIDOFFC || 'Not provided'}
                </dd>
              </div>
            </dl>
            {canteens.length ? (
              <div>
                <label htmlFor="defaultCanteen" className="block text-sm font-semibold mb-2">Default canteen</label>
                <select id="defaultCanteen" required value={canteenId} disabled={submitting}
                  onChange={(event) => setCanteenId(event.target.value)}
                  className="w-full bg-slate-950 border border-slate-600 rounded-xl p-3 text-sm focus:border-orange-400">
                  <option value="" disabled>Select a canteen</option>
                  {canteens.map(({ CANTEENID, CANTEENNAME, CENTERNAME }) => (
                    <option key={CANTEENID} value={CANTEENID}>
                      {CANTEENNAME}{CENTERNAME ? ' · ' + CENTERNAME : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p role="alert" className="text-sm text-amber-300">No active canteens are available. Contact the CMS administrator and sign in again later.</p>
            )}
            {errorMessage && <p role="alert" className="text-sm text-rose-300">{errorMessage}</p>}
            <button type="submit" disabled={!canteenId || submitting}
              className="w-full py-3 rounded-xl text-sm font-bold bg-orange-500 text-slate-950 hover:bg-orange-400 disabled:opacity-50">
              {submitting ? 'Registering…' : 'Complete registration'}
            </button>
            <button type="button" disabled={submitting} onClick={() => navigate('/login', { replace: true })}
              className="block mx-auto text-sm text-slate-300 hover:text-white">Back to login</button>
          </form>
        )}

        {status === 'success' && (
          <div className="space-y-4 py-4 animate-in zoom-in-95">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-2xl shadow-lg shadow-emerald-500/10">
              ✓
            </div>
            <div>
              <h2 className="text-xl font-bold font-grotesk text-white">
                Authentication Successful
              </h2>
              <p className="text-xs text-slate-400 mt-1.5">
                Launching {ORG_BRANDING.appName} ...
              </p>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4 py-2 animate-in zoom-in-95">
            <div className="w-16 h-16 mx-auto rounded-full bg-rose-500/20 border border-rose-500/30 text-rose-400 flex items-center justify-center text-2xl">
              ✕
            </div>
            <div>
              <h2 className="text-xl font-bold font-grotesk text-white">
                SSO Verification Failed
              </h2>
              <p role="alert" className="text-xs text-rose-300/90 mt-1.5 bg-rose-950/40 p-3 rounded-xl border border-rose-900/50">
                {errorMessage}
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              {config.SSO_PORTAL_URL && <a
                href={config.SSO_PORTAL_URL}
                className="w-full py-3 rounded-xl text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white transition-all shadow-lg shadow-orange-600/20 block"
              >
                {config.IS_LOCAL_SSO ? 'Return to mock SSO portal' : ORG_BRANDING.ssoReturnLabel}
              </a>}
              <button
                onClick={() => navigate('/login', { replace: true })}
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 bg-slate-800/50 hover:bg-slate-800 transition-all"
              >
                Standard Password Login
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  UserCircleIcon,
  BuildingStorefrontIcon,
  KeyIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../../../hooks/useAuth';
import { canteenService } from '../../canteen/api/canteenService';
import PageHeader from '../../../components/common/PageHeader';
import { PrimaryBtn } from '../../../components/ui/Buttons';

export default function ProfilePage() {
  const { user, customer, updateDefaultCanteen } = useAuth();
  const location = useLocation();

  const currentDefaultId = customer?.DEFAULTCANTEENID || user?.DEFAULTCANTEENID || '';
  const [canteens, setCanteens] = useState([]);
  const [loadingCanteens, setLoadingCanteens] = useState(true);
  const [selectedCanteenId, setSelectedCanteenId] = useState(
    currentDefaultId ? String(currentDefaultId) : ''
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setSelectedCanteenId(currentDefaultId ? String(currentDefaultId) : '');
  }, [currentDefaultId]);

  useEffect(() => {
    let mounted = true;
    canteenService
      .getCanteens()
      .then((list) => {
        if (!mounted) return;
        const active = (list || []).filter(
          (c) => Number(c.STATUSID) === 10 || c.STATUSCODE === 'ACT'
        );
        setCanteens(active);
      })
      .catch(() => {
        if (mounted) {
          setFeedback({ type: 'error', text: 'Failed to load active canteens.' });
        }
      })
      .finally(() => {
        if (mounted) setLoadingCanteens(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function handleSaveCanteen(e) {
    e.preventDefault();
    if (!selectedCanteenId || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      await updateDefaultCanteen(Number(selectedCanteenId));
      setFeedback({ type: 'success', text: 'Default canteen updated successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.MESSAGE || 'Could not update default canteen.',
      });
    } finally {
      setSaving(false);
    }
  }

  const currentCanteen = canteens.find((c) => Number(c.CANTEENID) === Number(currentDefaultId));
  const unchanged =
    !selectedCanteenId || Number(selectedCanteenId) === Number(currentDefaultId || 0);

  return (
    <div className="space-y-6 font-inter pb-8">
      <PageHeader pageKey="profile" icon={UserCircleIcon} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Account Details */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold font-grotesk text-slate-900 uppercase tracking-wide">
                Account Information
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Identity details linked to your CMS session.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[0.68rem] font-bold bg-slate-100 text-slate-700">
              {user?.AUTHPROV || 'LOCAL'}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-semibold text-slate-500">Full Name</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{user?.FULLNAME || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Login ID</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                {user?.LOGINID || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Email</dt>
              <dd className="text-slate-800 mt-0.5 break-all">{user?.EMAIL || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Mobile</dt>
              <dd className="text-slate-800 mt-0.5">{user?.MOBILENO || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Customer Type</dt>
              <dd className="text-slate-800 mt-0.5">{customer?.CTYPECODE || 'System Account'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Customer ID</dt>
              <dd className="font-mono text-slate-800 mt-0.5">
                {customer?.CUSTOMERID ? `#${customer.CUSTOMERID}` : '—'}
              </dd>
            </div>
          </dl>

          {user?.AUTHPROV === 'LOCAL' && (
            <div className="pt-3 border-t border-slate-100">
              <Link
                to="/change-password"
                state={{ from: location }}
                className="inline-flex items-center gap-2 text-xs font-semibold text-orange-700 hover:text-orange-800"
              >
                <KeyIcon className="w-4 h-4" />
                Change account password
              </Link>
            </div>
          )}
        </section>

        {/* Default Canteen Preference */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <BuildingStorefrontIcon className="w-5 h-5 text-orange-500" />
            <div>
              <h2 className="text-sm font-bold font-grotesk text-slate-900 uppercase tracking-wide">
                Default Canteen Preference
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pre-selected on your meal and official booking screens.
              </p>
            </div>
          </div>

          {!customer?.CUSTOMERID ? (
            <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
              Default canteen preferences are available for customer accounts (permanent and contract employees).
            </p>
          ) : (
            <form onSubmit={handleSaveCanteen} className="space-y-4">
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                Current default:{' '}
                <strong className="text-slate-900">
                  {currentCanteen
                    ? `${currentCanteen.CANTEENNAME} (${currentCanteen.CANTEENCODE})`
                    : currentDefaultId
                    ? `Canteen #${currentDefaultId}`
                    : 'Not set'}
                </strong>
              </div>

              <div>
                <label
                  htmlFor="profile-default-canteen"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Select Default Canteen
                </label>
                <select
                  id="profile-default-canteen"
                  value={selectedCanteenId}
                  onChange={(e) => {
                    setSelectedCanteenId(e.target.value);
                    setFeedback(null);
                  }}
                  disabled={loadingCanteens || saving}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-orange-500"
                  required
                >
                  <option value="" disabled>
                    {loadingCanteens ? 'Loading canteens...' : 'Select a canteen'}
                  </option>
                  {canteens.map((c) => (
                    <option key={c.CANTEENID} value={c.CANTEENID}>
                      {c.CANTEENNAME}
                      {c.CENTERNAME ? ` · ${c.CENTERNAME}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {feedback && (
                <div
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`flex items-center gap-2 rounded-lg p-3 text-xs font-semibold border ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {feedback.type === 'success' && <CheckCircleIcon className="w-4 h-4 shrink-0" />}
                  <span>{feedback.text}</span>
                </div>
              )}

              <PrimaryBtn type="submit" loading={saving} disabled={loadingCanteens || unchanged}>
                Save Default Canteen
              </PrimaryBtn>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

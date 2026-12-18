import { useState, useMemo, useCallback } from 'react';
import {
  ShieldCheckIcon,
  KeyIcon,
  CheckBadgeIcon,
  XCircleIcon,
  PlusIcon,
  ArrowPathIcon,
  MagnifyingGlassIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useIdentity, useFetchData } from '../hooks/useIdentity';
import { identityService } from '../api/identityService';
import { canteenService } from '../../canteen/api/canteenService';

import PeopleDirectory from '../components/PeopleDirectory';
import { RolesTable } from '../components/RolesTable';
import { RoleForm } from '../components/RoleForm';

import { PrimaryBtn } from '../../../components/ui/Buttons';
import PageHeader from '../../../components/common/PageHeader';

const sections = { roles: 'Roles & Permissions', PRM: 'Permanent Employees', CNT: 'Contract Employees', VIS: 'Visitors' };

export default function IdentityPage() {
  const [section, setSection] = useState('roles');
  const [showModal, setShowModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [userLookupSearch, setUserLookupSearch] = useState('');
  const [userRolesSummary, setUserRolesSummary] = useState(null);
  const [userRolesLoading, setUserRolesLoading] = useState(false);

  const { executeRequest, loading: mutationLoading, error: mutationError, setError: setMutationError } = useIdentity();

  const { data: roles, loading: rolesLoading, error: rolesError, refetch: refetchRoles } = useFetchData(identityService.getRoles);
  const { data: users, loading: usersLoading, refetch: refetchUsers } = useFetchData(identityService.getUsers);
  const { data: canteens, refetch: refetchCanteens } = useFetchData(canteenService.getCanteens);

  const loadUserRoles = useCallback(async (uid) => {
    if (!uid) {
      setUserRolesSummary(null);
      return;
    }
    setUserRolesLoading(true);
    try {
      const data = await identityService.getUserRolesSummary(uid);
      setUserRolesSummary(data);
    } catch {
      setUserRolesSummary(null);
    } finally {
      setUserRolesLoading(false);
    }
  }, []);

  const handleSelectInspectUser = (uid) => {
    setSelectedUserId(uid);
    loadUserRoles(uid);
  };

  const handleRefreshAll = () => {
    if (refetchRoles) refetchRoles();
    if (refetchUsers) refetchUsers();
    if (refetchCanteens) refetchCanteens();
    if (selectedUserId) loadUserRoles(selectedUserId);
  };

  const handleAssignRole = async ({ isCanteenRole, PRE_REGISTER, ...payload }) => {
    setSuccessMsg(null);
    const fn = isCanteenRole ? identityService.assignCanteenRole : identityService.assignUserRole;
    const { success, data: result } = await executeRequest(async () => {
      let targetUserId = payload.USERID;
      let preRegistered = false;
      if (PRE_REGISTER) {
        const reg = await identityService.preRegister(PRE_REGISTER);
        targetUserId = reg?.USERID;
        if (!targetUserId) {
          throw new Error('Failed to pre-register permanent employee');
        }
        preRegistered = true;
      }
      await fn({ ...payload, USERID: targetUserId });
      return { targetUserId, preRegistered };
    });
    if (success) {
      setShowModal(false);
      setSuccessMsg(
        result.preRegistered
          ? `Permanent employee ${PRE_REGISTER.EMPCODE} pre-registered and role assigned successfully.`
          : 'Role assignment saved successfully.'
      );
      if (result.preRegistered) refetchUsers();
      setSelectedUserId(String(result.targetUserId));
      await loadUserRoles(result.targetUserId);
    }
  };

  const handleRevokeCanteenRole = async (row) => {
    if (!window.confirm(`Revoke ${row.ROLENAME} access for ${row.CANTEENNAME}?`)) return;
    const { success } = await executeRequest(identityService.removeCanteenRole, {
      USERID: row.USERID,
      ROLEID: row.ROLEID,
      CANTEENID: row.CANTEENID,
    });
    if (success) {
      setSuccessMsg(`Revoked ${row.ROLENAME} for ${row.CANTEENNAME}.`);
      await loadUserRoles(row.USERID);
    }
  };

  const handleRevokeSystemRole = async (row) => {
    if (!window.confirm(`Revoke system role ${row.ROLENAME}?`)) return;
    const { success } = await executeRequest(identityService.removeUserRole, {
      USERID: row.USERID,
      ROLEID: row.ROLEID,
    });
    if (success) {
      setSuccessMsg(`Revoked ${row.ROLENAME}.`);
      await loadUserRoles(row.USERID);
    }
  };

  const filteredLookupUsers = useMemo(() => {
    const q = userLookupSearch.trim().toLowerCase();
    if (!q) return users || [];
    return (users || []).filter(
      (u) =>
        (u.FULLNAME || '').toLowerCase().includes(q) ||
        (u.LOGINID || '').toLowerCase().includes(q) ||
        String(u.USERID || '').includes(q)
    );
  }, [users, userLookupSearch]);

  const selectedInspectUser = useMemo(
    () => (users || []).find((u) => String(u.USERID) === String(selectedUserId)) || null,
    [users, selectedUserId]
  );

  const activeRolesCount = roles?.filter((r) => r.ISACTIVE === 1)?.length ?? 0;
  const inactiveRolesCount = roles?.filter((r) => r.ISACTIVE !== 1)?.length ?? 0;

  return (
    <div className="space-y-6 font-inter">
      {/* ── Top Header ── */}
      <PageHeader
        pageKey="identity"
        icon={ShieldCheckIcon}
        actions={section === 'roles' && (
          <div className="flex items-center gap-3">
            <button
              onClick={handleRefreshAll}
              disabled={rolesLoading || usersLoading}
              title="Refresh Roles & Users"
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold font-grotesk bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md border border-slate-700 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 text-slate-400 ${rolesLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <PrimaryBtn
              onClick={() => {
                setMutationError(null);
                setShowModal(true);
              }}
              className="!w-auto"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Assign Role</span>
            </PrimaryBtn>
          </div>
        )}
      />
      <nav aria-label="People and access" className="mx-auto max-w-7xl flex flex-wrap gap-1 px-4 sm:px-6 lg:px-8">
        {Object.entries(sections).map(([key, label]) => (
          <button key={key} aria-pressed={key === section}
            onClick={() => { setSection(key); setSuccessMsg(null); }}
            className={'rounded-lg px-4 py-2.5 text-sm font-semibold ' + (section === key ? "bg-slate-900 text-white" : "bg-white text-slate-600 hover:bg-slate-100")}>
            {label}
          </button>
        ))}
      </nav>
      {section !== 'roles' ? (
        <PeopleDirectory key={section} kind={section} canteens={canteens} onChanged={refetchUsers} refreshCanteens={refetchCanteens} />
      ) : <>
      {successMsg && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-2">
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs sm:text-sm flex items-center justify-between">
            <span>{successMsg}</span>
            <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 font-bold cursor-pointer">✕</button>
          </div>
        </div>
      )}

      {/* ── Summary Stats ── */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider font-grotesk">Configured Roles</span>
              <KeyIcon className="w-5 h-5 text-slate-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold font-grotesk text-slate-900">
              {roles?.length ?? 0}
            </div>
            <div className="text-xs text-slate-500 mt-1">System admin &amp; operational privilege tiers</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider font-grotesk">Active Roles</span>
              <CheckBadgeIcon className="w-5 h-5 text-emerald-500" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold font-grotesk text-emerald-700">
              {activeRolesCount}
            </div>
            <div className="text-xs text-slate-500 mt-1">Available for user assignments</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider font-grotesk">Inactive Roles</span>
              <XCircleIcon className="w-5 h-5 text-slate-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold font-grotesk text-slate-700">
              {inactiveRolesCount}
            </div>
            <div className="text-xs text-slate-500 mt-1">Deprecated or dormant privilege sets</div>
          </div>
        </div>
      </div>

      {/* ── User Role Inspector ── */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold font-grotesk text-slate-900 uppercase tracking-wide">
                User Role &amp; Canteen Assignments
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect or revoke assigned system and multi-canteen roles for any user.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userLookupSearch}
                  onChange={(e) => setUserLookupSearch(e.target.value)}
                  placeholder="Filter users..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-orange-500"
                />
              </div>
              <select
                value={selectedUserId}
                onChange={(e) => handleSelectInspectUser(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-orange-500 min-w-[240px]"
              >
                <option value="">-- Select User to Inspect --</option>
                {filteredLookupUsers.map((u) => (
                  <option key={u.USERID} value={u.USERID}>
                    {u.FULLNAME} ({u.LOGINID}) — #{u.USERID}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedUserId && (
            userRolesLoading ? (
              <p className="text-xs text-slate-500 py-2">Loading assignments...</p>
            ) : userRolesSummary ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">System Roles</h3>
                  {userRolesSummary.SYSTEMROLES?.length ? (
                    <div className="space-y-1.5">
                      {userRolesSummary.SYSTEMROLES.map((sr) => (
                        <div key={sr.USERROLEID} className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                          <span className="font-semibold text-slate-800">{sr.ROLENAME} ({sr.ROLECODE})</span>
                          <button
                            type="button"
                            onClick={() => handleRevokeSystemRole(sr)}
                            className="text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                            Revoke
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No system roles assigned.</p>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Canteen Roles</h3>
                  {userRolesSummary.CANTEENROLES?.length ? (
                    <div className="space-y-1.5">
                      {userRolesSummary.CANTEENROLES.map((cr) => (
                        <div key={cr.CANTEENROLEID} className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                          <div>
                            <span className="font-semibold text-slate-800">{cr.ROLENAME}</span>
                            <span className="text-slate-500"> · {cr.CANTEENNAME}</span>
                            {Number(cr.ISDEFAULT) === 1 && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 text-[0.65rem] font-bold">
                                Primary
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRevokeCanteenRole(cr)}
                            className="text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                            Revoke
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No canteen roles assigned.</p>
                  )}
                </div>
              </div>
            ) : null
          )}
        </div>
      </div>

      {/* ── Main Roles Table Content Area ── */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-8 pt-2">
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold font-grotesk text-slate-900 uppercase tracking-wide">
                Configured System Roles ({roles?.length ?? 0})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Overview of security roles, permissions, and operational status.
              </p>
            </div>
          </div>
          <RolesTable roles={roles} loading={rolesLoading} error={rolesError} />
        </div>
      </div>

      {/* Slide-over Form Panel Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Overlay */}
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
            onClick={() => !mutationLoading && setShowModal(false)}
          />

          {/* Panel */}
          <div className="relative w-full max-w-md bg-slate-50 shadow-2xl h-full flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-900 text-white">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold font-grotesk text-white">
                  Assign Role to User
                </h2>
                <button
                  onClick={() => setShowModal(false)}
                  disabled={mutationLoading}
                  className="text-slate-400 hover:text-white disabled:opacity-50 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6 flex-1 overflow-y-auto">
              <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
                <RoleForm
                  onSubmit={handleAssignRole}
                  loading={mutationLoading}
                  onCancel={() => setShowModal(false)}
                  roles={roles}
                  users={users}
                  canteens={canteens}
                  initialUser={selectedInspectUser}
                  apiError={mutationError}
                />
              </div>
            </div>
          </div>
        </div>
      )}
      </>}
    </div>
  );
}

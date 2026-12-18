import { useState, useMemo, useEffect, useRef } from 'react';
import { PrimaryBtn, GhostBtn } from '../../../components/ui/Buttons';
import { LightInput, FieldLabel, ErrMsg } from '../../../components/ui/FormComponents';
import { identityService } from '../api/identityService';

const CANTEEN_SCOPED_ROLES = ['CNTMGR', 'CNTAST', 'CNTSTF'];

export function RoleForm({
  onSubmit,
  loading,
  onCancel,
  roles = [],
  users = [],
  canteens = [],
  initialUser = null,
  apiError = null,
}) {
  const [formData, setFormData] = useState({
    USERID: initialUser?.USERID ? String(initialUser.USERID) : '',
    ROLEID: '',
    CANTEENIDS: [],
    DEFAULTCANTEENID: '',
    VALIDFROM: '',
    VALIDUNTIL: '',
  });

  const [lookupSource, setLookupSource] = useState(initialUser ? 'users' : 'vemp');
  const [userSearch, setUserSearch] = useState(
    initialUser ? `${initialUser.FULLNAME} (${initialUser.LOGINID}) — #${initialUser.USERID}` : ''
  );
  const [vempResults, setVempResults] = useState([]);
  const [vempLoading, setVempLoading] = useState(false);
  const [vempError, setVempError] = useState('');
  const [pendingEmp, setPendingEmp] = useState(null);
  const [preRegCanteenId, setPreRegCanteenId] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (lookupSource !== 'vemp' || !dropdownOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setVempLoading(true);
      setVempError('');
      try {
        const rows = await identityService.searchEmployees(userSearch.trim() || undefined);
        if (active) setVempResults(Array.isArray(rows) ? rows : []);
      } catch (err) {
        if (active) {
          setVempResults([]);
          setVempError(err.response?.data?.MESSAGE || 'Failed to search HR employee master');
        }
      } finally {
        if (active) setVempLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [lookupSource, dropdownOpen, userSearch]);

  const activeUsers = useMemo(
    () => (users || []).filter((u) => u.ISACTIVE === undefined || Number(u.ISACTIVE) === 1),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return activeUsers.slice(0, 25);
    return activeUsers
      .filter((u) => {
        const name = (u.FULLNAME || '').toLowerCase();
        const login = (u.LOGINID || '').toLowerCase();
        const email = (u.EMAIL || '').toLowerCase();
        const idStr = String(u.USERID || '');
        return name.includes(q) || login.includes(q) || email.includes(q) || idStr.includes(q);
      })
      .slice(0, 25);
  }, [activeUsers, userSearch]);

  const activeRoles = useMemo(
    () => (roles || []).filter((r) => r.ISACTIVE === undefined || Number(r.ISACTIVE) === 1),
    [roles]
  );

  const activeCanteens = useMemo(
    () => (canteens || []).filter((c) => Number(c.STATUSID) === 10 || c.STATUSCODE === 'ACT'),
    [canteens]
  );

  const selectedRole = useMemo(
    () => activeRoles.find((r) => String(r.ROLEID) === String(formData.ROLEID)) || null,
    [activeRoles, formData.ROLEID]
  );

  const isCanteenRole = useMemo(() => {
    if (!selectedRole) return false;
    const code = (selectedRole.ROLECODE || '').toUpperCase();
    return CANTEEN_SCOPED_ROLES.includes(code);
  }, [selectedRole]);

  const selectedUserObj = useMemo(
    () => activeUsers.find((u) => String(u.USERID) === String(formData.USERID)) || null,
    [activeUsers, formData.USERID]
  );

  const handleSelectUser = (user) => {
    setPendingEmp(null);
    setPreRegCanteenId('');
    setFormData((prev) => ({ ...prev, USERID: String(user.USERID) }));
    setUserSearch(`${user.FULLNAME} (${user.LOGINID}) — #${user.USERID}`);
    setDropdownOpen(false);
    if (errors.USERID || errors.PRE_REG_CANTEEN) {
      setErrors((prev) => ({ ...prev, USERID: null, PRE_REG_CANTEEN: null }));
    }
  };

  const handleSelectVemp = (emp) => {
    const registered = Number(emp.ISREGISTERED) === 1 && emp.USERID;
    if (registered) {
      setPendingEmp(null);
      setPreRegCanteenId('');
      setFormData((prev) => ({ ...prev, USERID: String(emp.USERID) }));
      setUserSearch(`${emp.EMPLOYEENAME} (${emp.EMPLOYEECODE}) — #${emp.USERID}`);
    } else {
      setPendingEmp(emp);
      setFormData((prev) => ({ ...prev, USERID: '' }));
      setPreRegCanteenId((prev) => prev || formData.DEFAULTCANTEENID || (formData.CANTEENIDS[0] ? String(formData.CANTEENIDS[0]) : ''));
      setUserSearch(`${emp.EMPLOYEENAME} (${emp.EMPLOYEECODE}) — Unregistered`);
    }
    setDropdownOpen(false);
    if (errors.USERID || errors.PRE_REG_CANTEEN) {
      setErrors((prev) => ({ ...prev, USERID: null, PRE_REG_CANTEEN: null }));
    }
  };

  const handleSwitchLookupSource = (nextSource) => {
    if (nextSource === lookupSource) return;
    setLookupSource(nextSource);
    setPendingEmp(null);
    setPreRegCanteenId('');
    setFormData((prev) => ({ ...prev, USERID: '' }));
    setUserSearch('');
    setDropdownOpen(true);
    setErrors((prev) => ({ ...prev, USERID: null, PRE_REG_CANTEEN: null }));
  };

  const handleToggleCanteen = (canteenId) => {
    const numId = Number(canteenId);
    setFormData((prev) => {
      const exists = prev.CANTEENIDS.includes(numId);
      const nextIds = exists
        ? prev.CANTEENIDS.filter((id) => id !== numId)
        : [...prev.CANTEENIDS, numId];
      const nextDefault =
        exists && Number(prev.DEFAULTCANTEENID) === numId
          ? nextIds[0] ? String(nextIds[0]) : ''
          : prev.DEFAULTCANTEENID || (nextIds[0] ? String(nextIds[0]) : '');
      return {
        ...prev,
        CANTEENIDS: nextIds,
        DEFAULTCANTEENID: nextDefault,
      };
    });
    if (errors.CANTEENIDS) setErrors((prev) => ({ ...prev, CANTEENIDS: null }));
  };

  const effectivePreRegCanteenId =
    preRegCanteenId ||
    formData.DEFAULTCANTEENID ||
    (formData.CANTEENIDS[0] ? String(formData.CANTEENIDS[0]) : '');

  const validate = () => {
    const newErrors = {};

    const hasValidUserId = formData.USERID && !isNaN(parseInt(formData.USERID, 10)) && parseInt(formData.USERID, 10) > 0;
    if (!hasValidUserId && !pendingEmp) {
      newErrors.USERID = 'Please search and select a valid employee or user';
    }

    if (pendingEmp && !effectivePreRegCanteenId) {
      newErrors.PRE_REG_CANTEEN = 'Select a default canteen to pre-register this permanent employee';
    }

    if (!formData.ROLEID || isNaN(parseInt(formData.ROLEID, 10)) || parseInt(formData.ROLEID, 10) <= 0) {
      newErrors.ROLEID = 'Please select a role';
    }

    if (isCanteenRole && formData.CANTEENIDS.length === 0) {
      newErrors.CANTEENIDS = 'Please select at least one canteen for this role';
    }

    if (formData.VALIDFROM && formData.VALIDUNTIL && new Date(formData.VALIDUNTIL) < new Date(formData.VALIDFROM)) {
      newErrors.VALIDUNTIL = 'Valid Until cannot be before Valid From';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      isCanteenRole,
      USERID: formData.USERID ? parseInt(formData.USERID, 10) : null,
      ROLEID: parseInt(formData.ROLEID, 10),
    };

    if (pendingEmp) {
      payload.PRE_REGISTER = {
        EMPCODE: pendingEmp.EMPLOYEECODE,
        DEFAULTCANTEENID: parseInt(effectivePreRegCanteenId, 10),
      };
    }

    if (isCanteenRole) {
      payload.CANTEENIDS = formData.CANTEENIDS;
      if (formData.DEFAULTCANTEENID) {
        payload.DEFAULTCANTEENID = parseInt(formData.DEFAULTCANTEENID, 10);
      }
    }

    if (formData.VALIDFROM) payload.VALIDFROM = new Date(formData.VALIDFROM).toISOString();
    if (formData.VALIDUNTIL) payload.VALIDUNTIL = new Date(formData.VALIDUNTIL).toISOString();

    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {apiError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
          {apiError}
        </div>
      )}

      {/* User / Employee Autocomplete */}
      <div className="flex flex-col gap-1.5 relative" ref={dropdownRef}>
        <div className="flex items-center justify-between gap-2">
          <FieldLabel required>
            {lookupSource === 'vemp' ? 'Permanent Employee (CMS_VEMP)' : 'CMS User (Contract / Local)'}
          </FieldLabel>
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold">
          <button
            type="button"
            onClick={() => handleSwitchLookupSource('vemp')}
            className={`px-2 py-1.5 rounded-md transition-colors cursor-pointer ${
              lookupSource === 'vemp' ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Permanent (CMS_VEMP)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchLookupSource('users')}
            className={`px-2 py-1.5 rounded-md transition-colors cursor-pointer ${
              lookupSource === 'users' ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Contract / CMS Users
          </button>
        </div>
        <div className="relative">
          <input
            type="text"
            value={userSearch}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              const val = e.target.value;
              setUserSearch(val);
              setDropdownOpen(true);
              if (formData.USERID || pendingEmp) {
                setPendingEmp(null);
                setPreRegCanteenId('');
                setFormData((prev) => ({ ...prev, USERID: '' }));
              }
            }}
            placeholder={
              lookupSource === 'vemp'
                ? 'Search HR master by Emp Code, Name, or Email...'
                : 'Search CMS users by User ID, Login ID, or Full Name...'
            }
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
          />
          {(formData.USERID || pendingEmp) && (
            <button
              type="button"
              onClick={() => {
                setPendingEmp(null);
                setPreRegCanteenId('');
                setFormData((prev) => ({ ...prev, USERID: '' }));
                setUserSearch('');
                setDropdownOpen(true);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
              title="Clear selected person"
            >
              ✕
            </button>
          )}
        </div>

        {selectedUserObj && (
          <p className="text-[0.70rem] text-emerald-700 font-medium">
            Selected: {selectedUserObj.FULLNAME} ({selectedUserObj.LOGINID}, ID #{selectedUserObj.USERID})
          </p>
        )}

        {pendingEmp && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
            <p className="text-[0.72rem] text-amber-900 font-medium">
              <strong>{pendingEmp.EMPLOYEENAME}</strong> ({pendingEmp.EMPLOYEECODE}) is not yet registered in CMS. Submitting will pre-register them first.
            </p>
            <div>
              <label className="block text-[0.70rem] font-bold text-slate-700 mb-1">
                Default Canteen for Pre-registration *
              </label>
              <select
                value={effectivePreRegCanteenId}
                onChange={(e) => {
                  setPreRegCanteenId(e.target.value);
                  if (errors.PRE_REG_CANTEEN) setErrors((prev) => ({ ...prev, PRE_REG_CANTEEN: null }));
                }}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-800"
              >
                <option value="">-- Select Default Canteen --</option>
                {activeCanteens.map((c) => (
                  <option key={c.CANTEENID} value={c.CANTEENID}>
                    {c.CANTEENNAME} ({c.CANTEENCODE})
                  </option>
                ))}
              </select>
              {errors.PRE_REG_CANTEEN && <ErrMsg>{errors.PRE_REG_CANTEEN}</ErrMsg>}
            </div>
          </div>
        )}

        {dropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto z-50 divide-y divide-slate-100">
            {lookupSource === 'vemp' ? (
              vempLoading ? (
                <div className="px-3 py-2.5 text-xs text-slate-500">Searching HR employee master...</div>
              ) : vempError ? (
                <div className="px-3 py-2.5 text-xs text-rose-600">{vempError}</div>
              ) : vempResults.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-slate-500">No matching HR employees found</div>
              ) : (
                vempResults.map((emp) => {
                  const isReg = Number(emp.ISREGISTERED) === 1 && emp.USERID;
                  return (
                    <button
                      key={emp.EMPLOYEECODE}
                      type="button"
                      onClick={() => handleSelectVemp(emp)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-orange-50 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-slate-900 font-semibold truncate">{emp.EMPLOYEENAME}</div>
                        <div className="text-[0.68rem] text-slate-500 truncate">
                          {emp.EMPLOYEECODE}
                          {emp.DIVNFULLNAME ? ` · ${emp.DIVNFULLNAME}` : ''}
                          {emp.EMAILIDOFFC ? ` · ${emp.EMAILIDOFFC}` : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[0.65rem] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                          isReg ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {isReg ? `#${emp.USERID}` : 'Unregistered'}
                      </span>
                    </button>
                  );
                })
              )
            ) : filteredUsers.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-slate-500">No matching users found</div>
            ) : (
              filteredUsers.map((u) => (
                <button
                  key={u.USERID}
                  type="button"
                  onClick={() => handleSelectUser(u)}
                  className={`w-full text-left px-3 py-2 text-xs hover:bg-orange-50 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    String(formData.USERID) === String(u.USERID) ? 'bg-orange-50/70 font-semibold' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-slate-900 font-semibold truncate">{u.FULLNAME}</div>
                    <div className="text-[0.68rem] text-slate-500 truncate">
                      {u.LOGINID}{u.EMAIL ? ` · ${u.EMAIL}` : ''}
                    </div>
                  </div>
                  <span className="text-[0.65rem] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded shrink-0">
                    #{u.USERID}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
        {errors.USERID && <ErrMsg>{errors.USERID}</ErrMsg>}
      </div>

      {/* Role Selector */}
      <div className="flex flex-col gap-1.5">
        <FieldLabel required>Role</FieldLabel>
        <select
          value={formData.ROLEID}
          onChange={(e) => handleChange('ROLEID', e.target.value)}
          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 outline-none focus:ring-2 focus:ring-orange-500/30"
        >
          <option value="">-- Select Role --</option>
          {activeRoles.map((r) => (
            <option key={r.ROLEID} value={r.ROLEID}>
              {r.ROLENAME} ({r.ROLECODE})
            </option>
          ))}
        </select>
        {errors.ROLEID && <ErrMsg>{errors.ROLEID}</ErrMsg>}
      </div>

      {/* Multi-Canteen Assignment (for Manager, Assistant, Staff) */}
      {isCanteenRole && (
        <div className="flex flex-col gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between">
            <FieldLabel required>Canteen(s)</FieldLabel>
            <div className="flex gap-2 text-[0.70rem]">
              <button
                type="button"
                onClick={() => {
                  const allIds = activeCanteens.map((c) => Number(c.CANTEENID));
                  setFormData((prev) => ({
                    ...prev,
                    CANTEENIDS: allIds,
                    DEFAULTCANTEENID: prev.DEFAULTCANTEENID || (allIds[0] ? String(allIds[0]) : ''),
                  }));
                  setErrors((prev) => ({ ...prev, CANTEENIDS: null }));
                }}
                className="text-orange-600 hover:underline font-semibold cursor-pointer"
              >
                Select All
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, CANTEENIDS: [], DEFAULTCANTEENID: '' }))}
                className="text-slate-500 hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <p className="text-[0.70rem] text-slate-500">
            Select one or more canteens to grant {selectedRole?.ROLENAME} access.
          </p>

          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {activeCanteens.length === 0 ? (
              <div className="text-xs text-slate-400 italic">No active canteens available.</div>
            ) : (
              activeCanteens.map((c) => {
                const cid = Number(c.CANTEENID);
                const checked = formData.CANTEENIDS.includes(cid);
                const isDefault = Number(formData.DEFAULTCANTEENID) === cid;

                return (
                  <div
                    key={cid}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-md border text-xs transition-colors ${
                      checked ? 'bg-white border-orange-300 shadow-2xs' : 'bg-white/60 border-slate-200'
                    }`}
                  >
                    <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleCanteen(cid)}
                        className="rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                      />
                      <span className="font-semibold text-slate-800 truncate">{c.CANTEENNAME}</span>
                      <span className="font-mono text-[0.65rem] text-slate-400">({c.CANTEENCODE})</span>
                    </label>
                    {checked && formData.CANTEENIDS.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleChange('DEFAULTCANTEENID', String(cid))}
                        className={`text-[0.65rem] px-1.5 py-0.5 rounded font-semibold cursor-pointer ${
                          isDefault
                            ? 'bg-orange-100 text-orange-700 border border-orange-200'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {isDefault ? 'Primary' : 'Make Primary'}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
          {errors.CANTEENIDS && <ErrMsg>{errors.CANTEENIDS}</ErrMsg>}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <FieldLabel>Valid From (Optional)</FieldLabel>
        <LightInput
          type="datetime-local"
          value={formData.VALIDFROM}
          onChange={(val) => handleChange('VALIDFROM', val)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <FieldLabel>Valid Until (Optional)</FieldLabel>
        <LightInput
          type="datetime-local"
          min={formData.VALIDFROM || undefined}
          value={formData.VALIDUNTIL}
          onChange={(val) => handleChange('VALIDUNTIL', val)}
        />
        {errors.VALIDUNTIL && <ErrMsg>{errors.VALIDUNTIL}</ErrMsg>}
      </div>

      <div className="flex items-center gap-3 mt-4">
        <GhostBtn onClick={onCancel} className="flex-1">Cancel</GhostBtn>
        <PrimaryBtn type="submit" loading={loading} className="flex-1">Assign Role</PrimaryBtn>
      </div>
    </form>
  );
}

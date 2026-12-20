import { useEffect, useMemo, useRef, useState } from 'react';
import { PrimaryBtn, GhostBtn } from '../../../components/ui/Buttons';
import { LightInput, FieldLabel, ErrMsg } from '../../../components/ui/FormComponents';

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
  const [userSearch, setUserSearch] = useState(
    initialUser ? `${initialUser.FULLNAME} (${initialUser.LOGINID}) - #${initialUser.USERID}` : ''
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeUsers = useMemo(
    () => (users || []).filter((user) => user.ISACTIVE === undefined || Number(user.ISACTIVE) === 1),
    [users]
  );
  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    if (!query) return activeUsers.slice(0, 25);
    return activeUsers.filter((user) =>
      [user.FULLNAME, user.LOGINID, user.EMAIL, user.USERID].some((value) =>
        value != null && String(value).toLowerCase().includes(query)
      )
    ).slice(0, 25);
  }, [activeUsers, userSearch]);
  const activeRoles = useMemo(
    () => (roles || []).filter((role) => role.ISACTIVE === undefined || Number(role.ISACTIVE) === 1),
    [roles]
  );
  const activeCanteens = useMemo(
    () => (canteens || []).filter((canteen) => Number(canteen.STATUSID) === 10 || canteen.STATUSCODE === 'ACT'),
    [canteens]
  );
  const selectedRole = activeRoles.find((role) => String(role.ROLEID) === String(formData.ROLEID));
  const isCanteenRole = CANTEEN_SCOPED_ROLES.includes((selectedRole?.ROLECODE || '').toUpperCase());
  const selectedUser = activeUsers.find((user) => String(user.USERID) === String(formData.USERID));

  const selectUser = (user) => {
    setFormData((previous) => ({ ...previous, USERID: String(user.USERID) }));
    setUserSearch(`${user.FULLNAME} (${user.LOGINID}) - #${user.USERID}`);
    setDropdownOpen(false);
    setErrors((previous) => ({ ...previous, USERID: null }));
  };

  const updateField = (field, value) => {
    setFormData((previous) => ({ ...previous, [field]: value }));
    if (errors[field]) setErrors((previous) => ({ ...previous, [field]: null }));
  };

  const toggleCanteen = (canteenId) => {
    const id = Number(canteenId);
    setFormData((previous) => {
      const exists = previous.CANTEENIDS.includes(id);
      const nextIds = exists ? previous.CANTEENIDS.filter((item) => item !== id) : [...previous.CANTEENIDS, id];
      const nextDefault = exists && Number(previous.DEFAULTCANTEENID) === id
        ? (nextIds[0] ? String(nextIds[0]) : '')
        : previous.DEFAULTCANTEENID || (nextIds[0] ? String(nextIds[0]) : '');
      return { ...previous, CANTEENIDS: nextIds, DEFAULTCANTEENID: nextDefault };
    });
    setErrors((previous) => ({ ...previous, CANTEENIDS: null }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!formData.USERID || Number(formData.USERID) <= 0) nextErrors.USERID = 'Select an existing CMS user';
    if (!formData.ROLEID || Number(formData.ROLEID) <= 0) nextErrors.ROLEID = 'Please select a role';
    if (isCanteenRole && formData.CANTEENIDS.length === 0) nextErrors.CANTEENIDS = 'Select at least one canteen for this role';
    if (formData.VALIDFROM && formData.VALIDUNTIL && new Date(formData.VALIDUNTIL) < new Date(formData.VALIDFROM)) {
      nextErrors.VALIDUNTIL = 'Valid Until cannot be before Valid From';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const payload = { isCanteenRole, USERID: Number(formData.USERID), ROLEID: Number(formData.ROLEID) };
    if (isCanteenRole) {
      payload.CANTEENIDS = formData.CANTEENIDS;
      if (formData.DEFAULTCANTEENID) payload.DEFAULTCANTEENID = Number(formData.DEFAULTCANTEENID);
    }
    if (formData.VALIDFROM) payload.VALIDFROM = new Date(formData.VALIDFROM).toISOString();
    if (formData.VALIDUNTIL) payload.VALIDUNTIL = new Date(formData.VALIDUNTIL).toISOString();
    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {apiError && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">{apiError}</div>}

      <div className="flex flex-col gap-1.5 relative" ref={dropdownRef}>
        <FieldLabel required>Existing CMS User</FieldLabel>
        <input
          type="text"
          value={userSearch}
          onFocus={() => setDropdownOpen(true)}
          onChange={(event) => {
            setUserSearch(event.target.value);
            setFormData((previous) => ({ ...previous, USERID: '' }));
            setDropdownOpen(true);
          }}
          placeholder="Search registered users by ID, login, or name..."
          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
        />
        {selectedUser && <p className="text-[0.70rem] text-emerald-700 font-medium">Selected: {selectedUser.FULLNAME} ({selectedUser.LOGINID}, ID #{selectedUser.USERID})</p>}
        {dropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto z-50 divide-y divide-slate-100">
            {filteredUsers.length === 0 ? <div className="px-3 py-2.5 text-xs text-slate-500">No matching registered users</div> :
              filteredUsers.map((user) => (
                <button key={user.USERID} type="button" onClick={() => selectUser(user)}
                  className={`w-full text-left px-3 py-2 text-xs hover:bg-orange-50 transition-colors flex items-center justify-between gap-2 cursor-pointer ${String(formData.USERID) === String(user.USERID) ? 'bg-orange-50/70 font-semibold' : ''}`}>
                  <span className="min-w-0"><span className="block text-slate-900 font-semibold truncate">{user.FULLNAME}</span><span className="block text-[0.68rem] text-slate-500 truncate">{user.LOGINID}{user.EMAIL ? ` · ${user.EMAIL}` : ''}</span></span>
                  <span className="text-[0.65rem] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded shrink-0">#{user.USERID}</span>
                </button>
              ))}
          </div>
        )}
        {errors.USERID && <ErrMsg>{errors.USERID}</ErrMsg>}
        <p className="text-[0.70rem] text-slate-500">Permanent employees appear here after completing SSO registration.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <FieldLabel required>Role</FieldLabel>
        <select value={formData.ROLEID} onChange={(event) => updateField('ROLEID', event.target.value)}
          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 outline-none focus:ring-2 focus:ring-orange-500/30">
          <option value="">-- Select Role --</option>
          {activeRoles.map((role) => <option key={role.ROLEID} value={role.ROLEID}>{role.ROLENAME} ({role.ROLECODE})</option>)}
        </select>
        {errors.ROLEID && <ErrMsg>{errors.ROLEID}</ErrMsg>}
      </div>

      {isCanteenRole && (
        <div className="flex flex-col gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between"><FieldLabel required>Canteen(s)</FieldLabel>
            <div className="flex gap-2 text-[0.70rem]">
              <button type="button" onClick={() => {
                const ids = activeCanteens.map((canteen) => Number(canteen.CANTEENID));
                setFormData((previous) => ({ ...previous, CANTEENIDS: ids, DEFAULTCANTEENID: previous.DEFAULTCANTEENID || (ids[0] ? String(ids[0]) : '') }));
                setErrors((previous) => ({ ...previous, CANTEENIDS: null }));
              }} className="text-orange-600 hover:underline font-semibold cursor-pointer">Select All</button>
              <span className="text-slate-300">|</span>
              <button type="button" onClick={() => setFormData((previous) => ({ ...previous, CANTEENIDS: [], DEFAULTCANTEENID: '' }))}
                className="text-slate-500 hover:underline cursor-pointer">Clear</button>
            </div>
          </div>
          <p className="text-[0.70rem] text-slate-500">Select one or more canteens to grant {selectedRole?.ROLENAME} access.</p>
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {activeCanteens.length === 0 ? <div className="text-xs text-slate-400 italic">No active canteens available.</div> :
              activeCanteens.map((canteen) => {
                const id = Number(canteen.CANTEENID);
                const checked = formData.CANTEENIDS.includes(id);
                const isDefault = Number(formData.DEFAULTCANTEENID) === id;
                return <div key={id} className={`flex items-center justify-between px-2.5 py-2 rounded-md border text-xs transition-colors ${checked ? 'bg-white border-orange-300 shadow-2xs' : 'bg-white/60 border-slate-200'}`}>
                  <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                    <input type="checkbox" checked={checked} onChange={() => toggleCanteen(id)} className="rounded border-slate-300 text-orange-500 focus:ring-orange-500" />
                    <span className="font-semibold text-slate-800 truncate">{canteen.CANTEENNAME}</span>
                    <span className="font-mono text-[0.65rem] text-slate-400">({canteen.CANTEENCODE})</span>
                  </label>
                  {checked && formData.CANTEENIDS.length > 1 && <button type="button" onClick={() => updateField('DEFAULTCANTEENID', String(id))}
                    className={`text-[0.65rem] px-1.5 py-0.5 rounded font-semibold cursor-pointer ${isDefault ? 'bg-orange-100 text-orange-700 border border-orange-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                    {isDefault ? 'Primary' : 'Make Primary'}
                  </button>}
                </div>;
              })}
          </div>
          {errors.CANTEENIDS && <ErrMsg>{errors.CANTEENIDS}</ErrMsg>}
        </div>
      )}

      <div className="flex flex-col gap-1.5"><FieldLabel>Valid From (Optional)</FieldLabel>
        <LightInput type="datetime-local" value={formData.VALIDFROM} onChange={(value) => updateField('VALIDFROM', value)} />
      </div>
      <div className="flex flex-col gap-1.5"><FieldLabel>Valid Until (Optional)</FieldLabel>
        <LightInput type="datetime-local" min={formData.VALIDFROM || undefined} value={formData.VALIDUNTIL} onChange={(value) => updateField('VALIDUNTIL', value)} />
        {errors.VALIDUNTIL && <ErrMsg>{errors.VALIDUNTIL}</ErrMsg>}
      </div>

      <div className="flex items-center gap-3 mt-4">
        <GhostBtn onClick={onCancel} className="flex-1">Cancel</GhostBtn>
        <PrimaryBtn type="submit" loading={loading} className="flex-1">Assign Role</PrimaryBtn>
      </div>
    </form>
  );
}

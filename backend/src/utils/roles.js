export const ROLES = Object.freeze({
    SYSADM: "SYSADM",
    CNTMGR: "CNTMGR",
    CNTAST: "CNTAST",
    CNTSTF: "CNTSTF",
});

export const STAFF_ROLES = Object.freeze([ROLES.CNTMGR, ROLES.CNTAST, ROLES.CNTSTF]);
export const WALLET_ROLES = Object.freeze([ROLES.CNTMGR]);
export const WALLET_CUST_TYPES = Object.freeze(["CNT", "CONTEMP", "CONT", "VIS", "VISITOR"]);

export const hasSystemRole = (user, ...roles) =>
    roles.flat().some((r) => (user?.SYSTEMROLES || []).includes(r));

export const isSysAdmin = (user) => hasSystemRole(user, ROLES.SYSADM);

export const hasAnyCanteenRole = (user, ...roles) => {
    const flat = roles.flat();
    const assignments = user?.CANTEENROLES || [];
    if (flat.length === 0) return assignments.length > 0;
    return assignments.some((cr) => flat.includes(cr.ROLECODE));
};

export const hasCanteenRoleFor = (user, canteenId, ...roles) => {
    const flat = roles.flat();
    return (user?.CANTEENROLES || []).some(
        (cr) =>
            Number(cr.CANTEENID) === Number(canteenId) &&
            (flat.length === 0 || flat.includes(cr.ROLECODE))
    );
};

export const canAccessCanteen = (user, canteenId, ...roles) =>
    isSysAdmin(user) || hasCanteenRoleFor(user, canteenId, ...roles);

export const getUserCanteenIds = (user, ...roles) => {
    const flat = roles.flat();
    return (user?.CANTEENROLES || [])
        .filter((cr) => flat.length === 0 || flat.includes(cr.ROLECODE))
        .map((cr) => Number(cr.CANTEENID));
};

export const getDefaultCanteenId = (user, preferredRoles = []) => {
    const assignments = user?.CANTEENROLES || [];
    const scoped = preferredRoles.length
        ? assignments.filter((r) => preferredRoles.includes(r.ROLECODE))
        : assignments;
    const match = scoped.find((r) => r.ISDEFAULT) || scoped[0] || assignments[0];
    return match ? Number(match.CANTEENID) : null;
};
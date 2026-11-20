export const ROLES = Object.freeze({
  SYSADM: "SYSADM",
  CNTMGR: "CNTMGR",
  CNTAST: "CNTAST",
  CNTSTF: "CNTSTF",
});

export const STAFF_ROLES = Object.freeze([
  ROLES.CNTMGR,
  ROLES.CNTAST,
  ROLES.CNTSTF,
]);

export const WALLET_ROLES = Object.freeze([ROLES.CNTMGR]);

export const WALLET_CUST_TYPES = Object.freeze([
  "CNT",
  "CONTEMP",
  "CONT",
  "VIS",
  "VISITOR",
]);

export const PERM_CUST_TYPES = Object.freeze(["PRM", "PERMEMP"]);

/** Check if user has any of the specified system roles */
export const hasSystemRole = (user, ...roles) =>
  roles.flat().some((r) => (user?.SYSTEMROLES || []).includes(r));

/** Check if user is a System Administrator */
export const isSysAdmin = (user) => hasSystemRole(user, ROLES.SYSADM);

/** Check if user has any canteen role across all assigned canteens */
export const hasAnyCanteenRole = (user, ...roles) => {
  const flat = roles.flat();
  const assignments = user?.CANTEENROLES || [];
  if (flat.length === 0) return assignments.length > 0;
  return assignments.some((cr) => flat.includes(cr.ROLECODE));
};

/** Check if user has specific canteen role for a specific canteen */
export const hasCanteenRoleFor = (user, canteenId, ...roles) => {
  const flat = roles.flat();
  return (user?.CANTEENROLES || []).some(
    (cr) =>
      Number(cr.CANTEENID) === Number(canteenId) &&
      (flat.length === 0 || flat.includes(cr.ROLECODE))
  );
};

/** Check if user is SYSADM or authorized for that canteen */
export const canAccessCanteen = (user, canteenId, ...roles) =>
  isSysAdmin(user) || hasCanteenRoleFor(user, canteenId, ...roles);

/** Extract user's assigned canteen IDs */
export const getUserCanteenIds = (user, ...roles) => {
  const flat = roles.flat();
  return (user?.CANTEENROLES || [])
    .filter((cr) => flat.length === 0 || flat.includes(cr.ROLECODE))
    .map((cr) => Number(cr.CANTEENID));
};

/** Get default canteen ID for user */
export const getDefaultCanteenId = (user, preferredRoles = []) => {
  const assignments = user?.CANTEENROLES || [];
  const scoped = preferredRoles.length
    ? assignments.filter((r) => preferredRoles.includes(r.ROLECODE))
    : assignments;
  const match =
    scoped.find((r) => r.ISDEFAULT) || scoped[0] || assignments[0];
  return match ? Number(match.CANTEENID) : null;
};

// Compatibility alias for useWalletLookup.js
export const getDefaultCanteenID = getDefaultCanteenId;

/**
 * Filter an array of canteens:
 * Returns all canteens if user is SYSADM, otherwise only canteens where user has an assigned role.
 */
export const filterAccessibleCanteens = (user, canteens = []) => {
  if (isSysAdmin(user)) return canteens;
  const userCanteenIds = getUserCanteenIds(user);
  return canteens.filter((c) => userCanteenIds.includes(Number(c.CANTEENID)));
};

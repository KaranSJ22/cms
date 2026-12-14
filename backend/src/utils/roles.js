/**
 * Canonical role code constants used across system and canteen authorization checks.
 *
 * @type {{ SYSADM: string, CNTMGR: string, CNTAST: string, CNTSTF: string }}
 */
export const ROLES = Object.freeze({
    SYSADM: "SYSADM",
    CNTMGR: "CNTMGR",
    CNTAST: "CNTAST",
    CNTSTF: "CNTSTF",
});

/**
 * Canteen staff operational role codes.
 *
 * @type {readonly string[]}
 */
export const STAFF_ROLES = Object.freeze([ROLES.CNTMGR, ROLES.CNTAST, ROLES.CNTSTF]);

/**
 * Role codes authorized for wallet management operations.
 *
 * @type {readonly string[]}
 */
export const WALLET_ROLES = Object.freeze([ROLES.CNTMGR]);

/**
 * Customer type codes eligible for wallet accounts.
 *
 * @type {readonly string[]}
 */
export const WALLET_CUST_TYPES = Object.freeze(["CNT", "CONTEMP", "CONT", "VIS", "VISITOR"]);

/**
 * Checks whether the user holds at least one of the specified system-level roles.
 *
 * @param {{ SYSTEMROLES?: string[] }|null|undefined} user - Authenticated user object.
 * @param {...(string|string[])} roles - System role codes to check.
 * @returns {boolean} `true` if the user has any matching system role.
 */
export const hasSystemRole = (user, ...roles) =>
    roles.flat().some((r) => (user?.SYSTEMROLES || []).includes(r));

/**
 * Checks whether the user is a System Administrator (`SYSADM`).
 *
 * @param {{ SYSTEMROLES?: string[] }|null|undefined} user - Authenticated user object.
 * @returns {boolean} `true` if the user holds `ROLES.SYSADM`.
 */
export const isSysAdmin = (user) => hasSystemRole(user, ROLES.SYSADM);

/**
 * Checks whether the user holds any canteen role (or any of the specified roles) in at least one canteen.
 *
 * @param {{ CANTEENROLES?: Array<{ ROLECODE: string }> }|null|undefined} user - Authenticated user object.
 * @param {...(string|string[])} roles - Optional canteen role codes to filter by; empty checks for any assignment.
 * @returns {boolean} `true` if a matching canteen role assignment exists.
 */
export const hasAnyCanteenRole = (user, ...roles) => {
    const flat = roles.flat();
    const assignments = user?.CANTEENROLES || [];
    if (flat.length === 0) return assignments.length > 0;
    return assignments.some((cr) => flat.includes(cr.ROLECODE));
};

/**
 * Checks whether the user holds a role assignment (optionally matching `roles`) for a specific canteen.
 *
 * @param {{ CANTEENROLES?: Array<{ CANTEENID: number|string, ROLECODE: string }> }|null|undefined} user - Authenticated user object.
 * @param {number|string} canteenId - Target canteen ID.
 * @param {...(string|string[])} roles - Optional canteen role codes to require.
 * @returns {boolean} `true` if the user holds a matching assignment for `canteenId`.
 */
export const hasCanteenRoleFor = (user, canteenId, ...roles) => {
    const flat = roles.flat();
    return (user?.CANTEENROLES || []).some(
        (cr) =>
            Number(cr.CANTEENID) === Number(canteenId) &&
            (flat.length === 0 || flat.includes(cr.ROLECODE))
    );
};

/**
 * Checks whether the user can access a specific canteen either as `SYSADM` or via a canteen role.
 *
 * @param {Object|null|undefined} user - Authenticated user object.
 * @param {number|string} canteenId - Target canteen ID.
 * @param {...(string|string[])} roles - Optional canteen role codes required for non-admins.
 * @returns {boolean} `true` if access is permitted.
 */
export const canAccessCanteen = (user, canteenId, ...roles) =>
    isSysAdmin(user) || hasCanteenRoleFor(user, canteenId, ...roles);

/**
 * Returns numeric canteen IDs assigned to the user, optionally filtered by role code.
 *
 * @param {{ CANTEENROLES?: Array<{ CANTEENID: number|string, ROLECODE: string }> }|null|undefined} user - Authenticated user object.
 * @param {...(string|string[])} roles - Optional canteen role codes to filter by.
 * @returns {number[]} Array of matching canteen IDs.
 */
export const getUserCanteenIds = (user, ...roles) => {
    const flat = roles.flat();
    return (user?.CANTEENROLES || [])
        .filter((cr) => flat.length === 0 || flat.includes(cr.ROLECODE))
        .map((cr) => Number(cr.CANTEENID));
};

/**
 * Resolves the user's default canteen ID, prioritizing assignments matching `preferredRoles` and `ISDEFAULT`.
 *
 * @param {{ CANTEENROLES?: Array<{ CANTEENID: number|string, ROLECODE: string, ISDEFAULT?: boolean }> }|null|undefined} user - Authenticated user object.
 * @param {string[]} [preferredRoles=[]] - Optional preferred role codes to prioritize.
 * @returns {number|null} Resolved default canteen ID, or `null` if no assignments exist.
 */
export const getDefaultCanteenId = (user, preferredRoles = []) => {
    const assignments = user?.CANTEENROLES || [];
    const scoped = preferredRoles.length
        ? assignments.filter((r) => preferredRoles.includes(r.ROLECODE))
        : assignments;
    const match = scoped.find((r) => r.ISDEFAULT) || scoped[0] || assignments[0];
    return match ? Number(match.CANTEENID) : null;
};
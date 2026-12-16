import { useState, useEffect, useCallback } from 'react'
import { config } from '../config/app.config'
import api from '../config/axios'
import { changePasswordApi, loginApi, ssoLoginApi, registerSsoApi } from '../features/auth/api/authApi'
import { AuthContext } from './authContextDef'

function getInitialAuthState() {
  try {
    const savedToken = localStorage.getItem(config.TOKEN_KEY)
    const savedUser = localStorage.getItem(config.USER_KEY)
    if (savedToken && savedUser) {
      const parsed = JSON.parse(savedUser)
      const cRoles = parsed.USER?.CANTEENROLES || []
      const savedCanteenId = localStorage.getItem('cms_active_canteen_id')
      let activeCanteenId = null

      if (savedCanteenId && cRoles.some(r => r.CANTEENID === Number(savedCanteenId))) {
        activeCanteenId = Number(savedCanteenId)
      } else if (cRoles.length > 0) {
        const defaultC = cRoles.find(r => r.ISDEFAULT) || cRoles[0]
        activeCanteenId = defaultC.CANTEENID
        localStorage.setItem('cms_active_canteen_id', String(defaultC.CANTEENID))
      } else if (savedCanteenId) {
        activeCanteenId = Number(savedCanteenId)
      } else if (parsed.CUSTOMER?.DEFAULTCANTEENID || parsed.USER?.DEFAULTCANTEENID) {
        activeCanteenId = Number(parsed.CUSTOMER?.DEFAULTCANTEENID || parsed.USER?.DEFAULTCANTEENID)
        localStorage.setItem('cms_active_canteen_id', String(activeCanteenId))
      }



      return {
        token: savedToken,
        user: parsed.USER,
        customer: parsed.CUSTOMER ?? null,
        activeCanteenId
      }
    }
  } catch {
    localStorage.removeItem(config.TOKEN_KEY)
    localStorage.removeItem(config.USER_KEY)
    localStorage.removeItem('cms_active_canteen_id')
  }

  return {
    token: null,
    user: null,
    customer: null,
    activeCanteenId: null
  }
}

/**
 * AuthProvider — wraps the app and provides authentication state.
 */
export function AuthProvider({ children }) {
  const [initial] = useState(getInitialAuthState)
  const [user, setUser] = useState(initial.user)
  const [customer, setCustomer] = useState(initial.customer)
  const [token, setToken] = useState(initial.token)
  const [activeCanteenId, setActiveCanteenIdState] = useState(initial.activeCanteenId)
  const [loading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    function requirePassword() {
      if (!user || user.MUSTCHANGEPWD) return
      const restricted = { ...user, MUSTCHANGEPWD: true }
      localStorage.setItem(config.USER_KEY, JSON.stringify({ USER: restricted, CUSTOMER: customer }))
      setUser(restricted)
    }
    window.addEventListener('cms:password-required', requirePassword)
    return () => window.removeEventListener('cms:password-required', requirePassword)
  }, [user, customer])

  // Automatically enrich CANTEENROLES with canonical CANTEENNAME and CANTEENCODE
  useEffect(() => {
    const controller = new AbortController()
    if (!user?.MUSTCHANGEPWD && user?.CANTEENROLES?.length > 0) {
      api.get('/canteens', { signal: controller.signal }).then((res) => {
        if (controller.signal.aborted) return
        const canteensList = res.data.DATA || [];
        const canteenMap = new Map(canteensList.map(c => [c.CANTEENID, c]));

        let changed = false;
        const updatedRoles = user.CANTEENROLES.map(r => {
          const matched = canteenMap.get(r.CANTEENID);
          if (matched && (r.CANTEENNAME !== matched.CANTEENNAME || r.CANTEENCODE !== matched.CANTEENCODE)) {
            changed = true;
            return {
              ...r,
              CANTEENNAME: matched.CANTEENNAME,
              CANTEENCODE: matched.CANTEENCODE,
            };
          }
          return r;
        });

        if (changed) {
          const updatedUser = { ...user, CANTEENROLES: updatedRoles };
          setUser(updatedUser);
          const savedUser = localStorage.getItem(config.USER_KEY);
          if (savedUser) {
            try {
              const parsed = JSON.parse(savedUser);
              parsed.USER = updatedUser;
              localStorage.setItem(config.USER_KEY, JSON.stringify(parsed));
            } catch {
              // ignore
            }
          }
        }
      }).catch((err) => {
        if (controller.signal.aborted) return
        console.warn("Failed to fetch canteen metadata for session:", err?.message);
      });
    }
    return () => controller.abort()
  }, [user]);

  const setActiveCanteenId = useCallback((id) => {
    const numericId = Number(id)
    setActiveCanteenIdState(numericId)
    localStorage.setItem('cms_active_canteen_id', String(numericId))
  }, [])

  /** Persist auth data to state + localStorage */
  function _persist(data) {
    if (!data?.TOKEN || !data.USER) throw new Error('CMS did not return a valid session.')
    const { TOKEN, CUSTOMER: customerData } = data
    const userData = { ...data.USER, MUSTCHANGEPWD: Boolean(data.MUSTCHANGEPWD || data.USER.MUSTCHANGEPWD) }
    setToken(TOKEN)
    setUser(userData)
    setCustomer(customerData ?? null)
    setError('')
    localStorage.setItem(config.TOKEN_KEY, TOKEN)
    localStorage.setItem(config.USER_KEY, JSON.stringify({ USER: userData, CUSTOMER: customerData }))

    const cRoles = userData?.CANTEENROLES || []
    if (cRoles.length > 0) {
      const defaultC = cRoles.find(r => r.ISDEFAULT) || cRoles[0]
      setActiveCanteenIdState(defaultC.CANTEENID)
      localStorage.setItem('cms_active_canteen_id', String(defaultC.CANTEENID))
    } else {
      const defaultCanteen = customerData?.DEFAULTCANTEENID || userData?.DEFAULTCANTEENID
      if (defaultCanteen) {
        setActiveCanteenIdState(Number(defaultCanteen))
        localStorage.setItem('cms_active_canteen_id', String(defaultCanteen))
      } else {
        setActiveCanteenIdState(null)
        localStorage.removeItem('cms_active_canteen_id')
      }
    }
  }

  /** Username/password login → POST /api/auth/login */
  async function login(loginId, password) {
    setError('')
    const data = await loginApi(loginId, password)
    _persist(data)
    return data.USER
  }

  async function changePassword(current, next) {
    const data = await changePasswordApi(current, next)
    _persist(data)
    if (activeCanteenId && data.USER.CANTEENROLES?.some(role => role.CANTEENID === activeCanteenId)) {
      setActiveCanteenId(activeCanteenId)
    }
  }

  /** SSO token login → POST /api/auth/sso */
  async function ssoLogin(ssoToken) {
    setError('')
    const data = await ssoLoginApi(ssoToken)
    if (data?.REGISTRATION_REQUIRED) {
      logout()
      return data
    }
    _persist(data)
    return data
  }

  async function completeSsoRegistration(registrationToken, canteenId) {
    _persist(await registerSsoApi(registrationToken, canteenId))
  }

  /** Persist updated personal default canteen to DB + refresh session */
  async function updateDefaultCanteen(canteenId) {
    const res = await api.put('/auth/default-canteen', { CANTEENID: Number(canteenId) })
    const data = res.data?.DATA
    if (data) {
      const { TOKEN, USER: userData, CUSTOMER: customerData } = data
      setToken(TOKEN)
      setUser(userData)
      setCustomer(customerData ?? null)
      localStorage.setItem(config.TOKEN_KEY, TOKEN)
      localStorage.setItem(config.USER_KEY, JSON.stringify({ USER: userData, CUSTOMER: customerData }))
      // Also update activeCanteenId if user doesn't have operational canteen-role pinning
      if (!(userData?.CANTEENROLES?.length > 0)) {
        setActiveCanteenId(Number(canteenId))
      }
    }
    return data
  }

  /** Clear session */
  function logout() {
    setUser(null)
    setCustomer(null)
    setToken(null)
    setActiveCanteenIdState(null)
    setError('')
    localStorage.removeItem(config.TOKEN_KEY)
    localStorage.removeItem(config.USER_KEY)
    localStorage.removeItem('cms_active_canteen_id')
  }

  const activeCanteen = user?.CANTEENROLES?.find(r => r.CANTEENID === activeCanteenId) || user?.CANTEENROLES?.[0] || null

  return (
    <AuthContext.Provider value={{
      user,
      customer,
      token,
      activeCanteenId: activeCanteenId || activeCanteen?.CANTEENID || customer?.DEFAULTCANTEENID || user?.DEFAULTCANTEENID || null,
      activeCanteen,
      setActiveCanteenId,
      updateDefaultCanteen,
      loading,
      error,
      setError,
      login,
      changePassword,
      ssoLogin,
      completeSsoRegistration,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  )
}

import api from '../../../config/axios'

/** POST /api/auth/login */
export async function loginApi(loginId, password) {
  const res = await api.post('/auth/login', { LOGINID: loginId, PASSWORD: password }, { publicAuth: true })
  return res.data.DATA
}

/** POST /api/auth/sso */
export async function ssoLoginApi(ssoToken) {
  const res = await api.post('/auth/sso', { token: ssoToken }, { publicAuth: true })
  return res.data.DATA
}

/** POST /api/auth/register */
export async function registerSsoApi(registrationToken, canteenId) {
  const res = await api.post('/auth/register', {
    REGISTRATION_TOKEN: registrationToken,
    DEFAULTCANTEENID: Number(canteenId),
  }, { publicAuth: true })
  return res.data.DATA
}

export async function changePasswordApi(currentPassword, newPassword) {
  const res = await api.post('/auth/change-password', {
    CURRENT_PASSWORD: currentPassword, NEW_PASSWORD: newPassword,
  })
  return res.data.DATA
}

export function requestPasswordReset(loginId) {
  return api.post('/auth/reset-password', { LOGINID: loginId }, { publicAuth: true })
}

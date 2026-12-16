import { ORG_BRANDING } from './siteContent'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

const LOCAL_SSO_PORTAL = 'http://localhost:5174'
const SSO_PORTAL_URL = import.meta.env.VITE_SSO_PORTAL_URL || (import.meta.env.DEV ? LOCAL_SSO_PORTAL : '')

export const config = {
  API_BASE_URL,
  SSO_PORTAL_URL,
  IS_LOCAL_SSO: SSO_PORTAL_URL === LOCAL_SSO_PORTAL,
  APP_NAME: ORG_BRANDING.appName,
  APP_SUBTITLE: ORG_BRANDING.appName,
  TOKEN_KEY: 'cms_token',
  USER_KEY: 'cms_user',
}

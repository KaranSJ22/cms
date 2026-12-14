import { ORG_BRANDING } from './siteContent'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export const config = {
  API_BASE_URL,
  APP_NAME: ORG_BRANDING.appName,
  APP_SUBTITLE: ORG_BRANDING.appName,
  TOKEN_KEY: 'cms_token',
  USER_KEY: 'cms_user',
}

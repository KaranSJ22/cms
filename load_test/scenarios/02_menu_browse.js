// load_test/scenarios/02_menu_browse.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, getHeaders, STANDARD_THRESHOLDS } from '../config.js';

// Pre-load test user credentials fixture
const testUsers = JSON.parse(open('../data/test_users.json'));

export const options = {
  stages: [
    { duration: '30s', target: 25 },
    { duration: '1m', target: 50 },
    { duration: '20s', target: 0 },
  ],
  thresholds: STANDARD_THRESHOLDS,
};

// Log in at setup to obtain valid auth token
export function setup() {
  const user = testUsers[0] || { loginId: 'perm1', password: 'admin123' };
  const loginRes = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ LOGINID: user.loginId, PASSWORD: user.password }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  const token = loginRes.json('DATA.token');
  if (!token) {
    throw new Error(`Login failed for ${user.loginId}: ${loginRes.body}`);
  }

  return { token };
}

// All VUs browse published menus, profile, and bookings
export default function (data) {
  const headers = getHeaders(data.token, __VU, __ITER);
  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  // 1. Fetch user profile
  const me = http.get(`${BASE_URL}/api/me`, { headers });
  check(me, { 'me 200': (r) => r.status === 200 });

  // 2. Fetch daily published menu (calls stored procedure CMSVIEWMENU)
  const dailyMenu = http.get(
    `${BASE_URL}/api/day-menus/published?canteenId=1&serviceDate=${today}`,
    { headers }
  );
  check(dailyMenu, { 'daily menu 200': (r) => r.status === 200 });

  // 3. Fetch weekly published menu range (calls stored procedure CMSVIEWMENURANGE)
  const weeklyMenu = http.get(
    `${BASE_URL}/api/bookings/weekly-menu?canteenId=1&startDate=${today}&endDate=${nextWeek}`,
    { headers }
  );
  check(weeklyMenu, { 'weekly menu 200': (r) => r.status === 200 });

  // 4. Fetch personal booking history
  const bookings = http.get(`${BASE_URL}/api/bookings?page=1&pageSize=10`, { headers });
  check(bookings, { 'bookings 200': (r) => r.status === 200 });

  sleep(1);
}

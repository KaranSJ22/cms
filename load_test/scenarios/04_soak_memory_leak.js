// load_test/scenarios/04_soak_memory_leak.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, getHeaders } from '../config.js';

// Pre-load test user credentials fixture
const testUsers = JSON.parse(open('../data/test_users.json'));

// Soak test options: 25 steady users sustained for 30 minutes (or override with SOAK_DURATION=1h)
const SOAK_DURATION = __ENV.SOAK_DURATION || '30m';

export const options = {
  stages: [
    { duration: '1m', target: 25 },             // 1-minute ramp up to 25 users
    { duration: SOAK_DURATION, target: 25 },     // Hold steady for 30–60 minutes
    { duration: '1m', target: 0 },              // 1-minute ramp down
  ],
  thresholds: {
    // Over a long soak run, error rate must stay virtually zero
    http_req_failed: ['rate<0.005'],
    // 95% of requests must not degrade over time (catches memory/GC slowdowns)
    http_req_duration: ['p(95)<300'],
  },
};

// =========================================================================
// 1. SETUP: Authenticate once to obtain reusable session token
// =========================================================================
export function setup() {
  const user = testUsers[0] || { loginId: 'perm1', password: 'admin123' };

  const loginRes = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ LOGINID: user.loginId, PASSWORD: user.password }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  const token = loginRes.json('DATA.token');
  if (!token) {
    throw new Error(`Soak test setup failed: Could not log in test user ${user.loginId}. Response: ${loginRes.body}`);
  }

  return { token };
}

// =========================================================================
// 2. SOAK LOOP: Continuous mixed read simulation (Tests GC & pool stability)
// =========================================================================
export default function (data) {
  const headers = getHeaders(data.token, __VU, __ITER);
  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  // Operation 1: User Profile & Session verification
  const meRes = http.get(`${BASE_URL}/api/me`, { headers });
  check(meRes, {
    'profile status 200': (r) => r.status === 200,
  });

  // Operation 2: Daily Published Menu (Calls CMSVIEWMENU)
  const menuRes = http.get(
    `${BASE_URL}/api/day-menus/published?canteenId=1&serviceDate=${today}`,
    { headers }
  );
  check(menuRes, {
    'daily menu status 200': (r) => r.status === 200,
  });

  // Operation 3: Weekly Published Menu (Calls CMSVIEWMENURANGE multi-table join)
  const weeklyRes = http.get(
    `${BASE_URL}/api/bookings/weekly-menu?canteenId=1&startDate=${today}&endDate=${nextWeek}`,
    { headers }
  );
  check(weeklyRes, {
    'weekly menu status 200': (r) => r.status === 200,
  });

  // Operation 4: Customer Booking History (Calls CMSLISTBOOKHISTORY / CMSLISTBOOK)
  const bookingsRes = http.get(`${BASE_URL}/api/bookings?page=1&pageSize=10`, { headers });
  check(bookingsRes, {
    'bookings status 200': (r) => r.status === 200,
  });

  // Operation 5: Periodic health pulse
  const healthRes = http.get(`${BASE_URL}/health`, { headers });
  check(healthRes, {
    'health status 200': (r) => r.status === 200,
  });

  // Human think-time delay (1.5 to 3 seconds)
  sleep(Math.random() * 1.5 + 1.5);
}

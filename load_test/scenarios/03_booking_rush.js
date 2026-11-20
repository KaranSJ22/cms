// load_test/scenarios/03_booking_rush.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, getHeaders } from '../config.js';

// Pre-load test user credentials fixture
const testUsers = JSON.parse(open('../data/test_users.json'));

export const options = {
  stages: [
    { duration: '20s', target: 20 },  // Ramp up to 20 concurrent bookers
    { duration: '1m',  target: 50 },  // Hold at 50 users (Peak booking rush)
    { duration: '30s', target: 80 },  // Spike to 80 users (Cutoff deadline surge)
    { duration: '20s', target: 0 },   // Cool down
  ],
  thresholds: {
    // Under heavy write lock contention (CMS_BOOKCTR row-lock & CMS_DAYMENU capacity check),
    // allow max 2% unhandled errors
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<500'], // 95% of write transactions respond under 500ms
  },
};

// =========================================================================
// 1. SETUP: Authenticate test accounts once before load begins
// =========================================================================
export function setup() {
  const users = [];

  for (const u of testUsers) {
    const res = http.post(
      `${BASE_URL}/api/auth/login`,
      JSON.stringify({ LOGINID: u.loginId, PASSWORD: u.password }),
      { headers: { 'Content-Type': 'application/json' } }
    );

    const token = res.json('DATA.token');
    const customerId = res.json('DATA.user.CUSTOMERID') || u.customerId || 1;

    if (token) {
      users.push({
        token,
        customerId,
        loginId: u.loginId,
      });
    }
  }

  if (users.length === 0) {
    throw new Error('Setup failed: No valid test users could log in. Check test_users.json!');
  }

  return { users };
}

// =========================================================================
// 2. VIRTUAL USERS LOOP: Realistic Booking Transaction Lifecycle
//    (Browse Menu -> Place Booking -> Fetch Detail -> Clean-up Cancel)
// =========================================================================
export default function (data) {
  // Distribute test user accounts round-robin across virtual users
  const user = data.users[(__VU - 1) % data.users.length];
  const headers = getHeaders(user.token, __VU, __ITER);

  // Compute a target future service date (3 to 7 days ahead)
  const daysOffset = 3 + (__VU % 5);
  const targetDate = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  // Step 1: Read weekly menu to simulate realistic pre-order discovery
  const weeklyMenuRes = http.get(
    `${BASE_URL}/api/bookings/weekly-menu?canteenId=1&startDate=${targetDate}&endDate=${targetDate}`,
    { headers }
  );
  check(weeklyMenuRes, { 'weekly menu 200': (r) => r.status === 200 });

  // Pick first available DayMenu ID from response, or fallback to known ID 1
  let targetDayMenuId = 1;
  const menuItems = weeklyMenuRes.json('DATA.menuItems');
  if (Array.isArray(menuItems) && menuItems.length > 0 && menuItems[0].DAYMENUID) {
    targetDayMenuId = menuItems[0].DAYMENUID;
  }

  // Step 2: Submit meal booking transaction (Calls Stored Procedure CMSADDBOOK)
  // Payload strictly adheres to createBookingSchema
  const bookingPayload = JSON.stringify({
    PBOOKTYPECODE: 'PB',
    PCUSTOMERID: user.customerId,
    PSERVICEID: 2, // 2 = Lunch
    PSERVICEDATE: targetDate,
    PITEMSJSON: [
      { DAYMENUID: targetDayMenuId, QTY: 1 }
    ],
    PREMARKS: 'k6 load test transactional rush',
  });

  const bookRes = http.post(`${BASE_URL}/api/bookings`, bookingPayload, { headers });

  // Status 201: Created successfully
  // Status 400: Handled business constraint (e.g. duplicate active booking for date, closed cutoff)
  const isExpectedResponse = bookRes.status === 201 || bookRes.status === 400 || bookRes.status === 409;
  check(bookRes, {
    'booking handled gracefully without 500 error': () => isExpectedResponse,
    'correlation id present': (r) => r.headers['X-Correlation-ID'] !== undefined || r.json('CORRELATION_ID') !== undefined,
  });

  // Extract created booking ID if successful
  let createdBookId = null;
  if (bookRes.status === 201) {
    const rawData = bookRes.json('DATA');
    if (Array.isArray(rawData) && rawData[0]) {
      createdBookId = Array.isArray(rawData[0]) ? rawData[0][0]?.BOOKID : rawData[0]?.BOOKID;
    } else if (rawData && rawData.BOOKID) {
      createdBookId = rawData.BOOKID;
    }
  }

  // Step 3: Fetch personal bookings list (Calls CMSLISTBOOK)
  const listRes = http.get(`${BASE_URL}/api/bookings?page=1&pageSize=5`, { headers });
  check(listRes, { 'bookings list 200': (r) => r.status === 200 });

  // Step 4: If booking was created in this iteration, cancel it to free the slot for future loops
  // (Tests CMSCANCELBOOK: records to CMS_BOOKHIST, frees CMS_PBACTIVE, refunds wallet if applicable)
  if (createdBookId) {
    const cancelPayload = JSON.stringify({
      PCANCELREASON: 'k6 load test automatic iteration cleanup',
    });
    const cancelRes = http.patch(`${BASE_URL}/api/bookings/${createdBookId}/cancel`, cancelPayload, { headers });
    check(cancelRes, {
      'cancel transaction 200': (r) => r.status === 200,
    });
  }

  // Realistic user pacing between actions (1 to 2.5 seconds)
  sleep(Math.random() * 1.5 + 1);
}

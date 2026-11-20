// load_test/scenarios/01_smoke.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, getHeaders, STANDARD_THRESHOLDS } from '../config.js';

export const options = {
    vus: 5,
    duration: '30s',
    thresholds: STANDARD_THRESHOLDS,
};

export default function () {
    const res = http.get(`${BASE_URL}/health`, { headers: getHeaders(null, __VU, __ITER) });
    check(res, { 'health OK': (r) => r.status === 200 });
    sleep(1);
}
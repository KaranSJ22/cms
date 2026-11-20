// load_test/config.js

// Target server: defaults to localhost or reads from TARGET_URL environment variable
export const BASE_URL = __ENV.TARGET_URL || 'http://localhost:8080';

// Standard headers with dynamic Correlation ID
export const getHeaders = (token = null, vu = 0, iter = 0) => {
    const headers = {
        'Content-Type': 'application/json',
        'X-Correlation-ID': `k6-test-${vu}-${iter}-${Date.now().toString(36)}`,
    };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
};

// Standard SLA Thresholds
export const STANDARD_THRESHOLDS = {
    http_req_failed: ['rate<0.01'],    // Error rate must stay below 1%
    http_req_duration: ['p(95)<300'],  // 95% of requests must respond in < 300ms
};
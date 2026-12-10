// Centralized API Client

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const BASE_URL = rawApiUrl
    ? (rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`)
    : '/api';

export function getStoredToken() {
    const token = localStorage.getItem('pharma_token');
    if (!token || token === 'null' || token === 'undefined' || !token.trim()) {
        return null;
    }
    return token;
}

export function getStoredUser() {
    try {
        if (!getStoredToken()) {
            localStorage.removeItem('pharma_user');
            return null;
        }
        const u = localStorage.getItem('pharma_user');
        return u ? JSON.parse(u) : null;
    } catch {
        return null;
    }
}

export function setStoredSession(token, user) {
    if (!token || !user) {
        clearStoredSession();
        return;
    }
    localStorage.setItem('pharma_token', token);
    localStorage.setItem('pharma_user', JSON.stringify(user));
}

export function clearStoredSession() {
    localStorage.removeItem('pharma_token');
    localStorage.removeItem('pharma_user');
}

async function request(endpoint, options = {}) {
    const token = getStoredToken();
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...options.headers
    };

    const res = await fetch(`${BASE_URL}${endpoint}`, {
        ...options,
        headers
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        const message = data.error || `Request failed with status ${res.status}`;
        const isTokenAuthError =
            res.status === 401 ||
            (res.status === 403 && /token/i.test(message));

        if (isTokenAuthError && endpoint !== '/auth/login' && endpoint !== '/auth/register') {
            clearStoredSession();
            window.dispatchEvent(new CustomEvent('pharma:auth-expired', { detail: message }));
        }

        const err = new Error(message);
        err.status = res.status;
        throw err;
    }

    return data;
}

export const api = {
    // Auth
    login: (credentials) => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
    register: (userData) => request('/auth/register', { method: 'POST', body: JSON.stringify(userData) }),
    getMe: () => request('/auth/me'),

    // Medicines
    getMedicines: (search = '', category = '') => {
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        if (category) params.append('category', category);
        return request(`/medicines?${params.toString()}`);
    },
    getMedicineById: (id) => request(`/medicines/${id}`),
    createMedicine: (payload) => request('/medicines', { method: 'POST', body: JSON.stringify(payload) }),

    // Inventory & Batches
    getInventory: () => request('/inventory'),
    restockBatch: (batchId, payload) => request(`/inventory/batches/${batchId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    addBatch: (payload) => request('/inventory/batches', { method: 'POST', body: JSON.stringify(payload) }),

    // Orders
    placeOrder: (orderPayload) => request('/orders', { method: 'POST', body: JSON.stringify(orderPayload) }),
    getOrders: () => request('/orders'),
    getOrderById: (id) => request(`/orders/${id}`),
    reorder: (id) => request(`/orders/${id}/reorder`, { method: 'POST' }),
    updateOrderStatus: (id, action) => request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ action }) }),

    // Deliveries
    getDeliveries: () => request('/deliveries'),
    startDelivery: (orderId) => request(`/deliveries/${orderId}/start`, { method: 'POST' }),
    generateDeliveryOTP: (orderId) => request(`/deliveries/${orderId}/otp`, { method: 'POST' }),
    verifyDeliveryOTP: (orderId, payload) => request(`/deliveries/${orderId}/verify`, { method: 'POST', body: JSON.stringify(payload) }),
    getDeliveryRoute: (orderId) => request(`/deliveries/${orderId}/route`),

    // Distributor
    getDistributorInventory: () => request('/inventory'),
    getStockLedger: () => request('/distributor/ledger'),
    getDistributorStats: () => request('/distributor/stats'),

    // Prescriptions
    getPrescriptions: () => request('/prescriptions'),
    verifyPrescription: (id, payload) => request(`/prescriptions/${id}/verify`, { method: 'PUT', body: JSON.stringify(payload) })
};

const os = require('os');

// Server configuration
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

// Get local IP address
function getLocalIP() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return '127.0.0.1';
}

const LOCAL_IP = getLocalIP();

// Admin config - customize response data
const adminConfig = {
    // Callback response
    callback: {
        simulateError: false,
        errorCode: 'access_denied',
        errorDescription: 'User cancelled the request',
        executionType: 'login',
        customOtp: '',
    },
    // Token response
    token: {
        simulateError: false,
        errorCode: 'invalid_grant',
        errorDescription: 'Invalid authorization code',
        customAccessToken: '',
        customRefreshToken: '',
        expiresIn: 3600,
        scope: 'openid profile email',
    },
    // User info
    user: {
        sub: '12345',
        name: 'Test User',
        email: 'test@example.com',
        emailVerified: true,
    },
    // Callback URL config (per platform)
    callbackUrl: {
        ios: 'kabufxappclient://callback',
        android: {
            useAppLinks: false,
            urlScheme: 'kabufxappclient://callback',
            appLinks: 'https://example.com/callback',
        },
    },
    // Logout config
    logout: {
        includeIsLogout: true,
    },
    // Test accounts for fast login
    accounts: [
        { username: '08018001', name: 'User 01', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
        { username: '08018002', name: 'User 02', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
        { username: '08018003', name: 'User 03', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
        { username: '08018004', name: 'User 04', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
        { username: '08018005', name: 'User 05', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
    ]
};

// Reset admin config to defaults
function resetAdminConfig() {
    adminConfig.callback = { simulateError: false, errorCode: 'access_denied', errorDescription: 'User cancelled the request', executionType: 'login', customOtp: '' };
    adminConfig.token = { simulateError: false, errorCode: 'invalid_grant', errorDescription: 'Invalid authorization code', customAccessToken: '', customRefreshToken: '', expiresIn: 3600, scope: 'openid profile email' };
    adminConfig.user = { sub: '12345', name: 'Test User', email: 'test@example.com', emailVerified: true };
    adminConfig.callbackUrl = {
        ios: 'kabufxappclient://callback',
        android: { useAppLinks: false, urlScheme: 'kabufxappclient://callback', appLinks: 'https://example.com/callback' }
    };
    adminConfig.logout = { includeIsLogout: true };
    adminConfig.accounts = [
        { username: '08018001', name: 'User 01', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
        { username: '08018002', name: 'User 02', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
        { username: '08018003', name: 'User 03', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
        { username: '08018004', name: 'User 04', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
        { username: '08018005', name: 'User 05', customOtp: '', stateNative: '', errorCode: '', errorDescription: '', executionType: '' },
    ];
}

module.exports = {
    PORT,
    HOST,
    LOCAL_IP,
    adminConfig,
    resetAdminConfig
};


const http = require('http');
const url = require('url');
const crypto = require('crypto');
const { exec } = require('child_process');

const PORT = 3000;
const HOST = '0.0.0.0'; // Listen on all interfaces

// Get local IP address
function getLocalIP() {
    const os = require('os');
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

// In-memory storage
const authCodes = new Map();
const tokens = new Map();

// Admin config - customize response data
const adminConfig = {
    // Callback response
    callback: {
        simulateError: false,
        errorCode: 'access_denied',
        errorDescription: 'User cancelled the request',
        executionType: 'login',
        customOtp: '', // If set, use this instead of generated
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
        ios: 'kabufxappclient://callback',              // Channel 58 - Custom URL Scheme
        android: {
            useAppLinks: false,                          // Toggle: false = URL Scheme, true = App Links
            urlScheme: 'kabufxappclient://callback',     // Custom URL Scheme
            appLinks: 'https://example.com/callback',    // App Links (HTTPS)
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

// Helper functions
function generateCode() {
    return crypto.randomBytes(32).toString('hex');
}

function generateToken() {
    return crypto.randomBytes(64).toString('hex');
}

function base64UrlEncode(buffer) {
    return buffer.toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
}

function verifyCodeChallenge(verifier, challenge, method) {
    if (method === 'plain') {
        return verifier === challenge;
    }
    // S256
    const hash = crypto.createHash('sha256').update(verifier).digest();
    const computed = base64UrlEncode(hash);
    console.log(`[PKCE] Computed challenge from verifier: ${computed}`);
    console.log(`[PKCE] Expected challenge: ${challenge}`);
    return computed === challenge;
}

function parseBody(req) {
    return new Promise((resolve) => {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            if (req.headers['content-type']?.includes('application/json')) {
                resolve(JSON.parse(body || '{}'));
            } else {
                resolve(Object.fromEntries(new URLSearchParams(body)));
            }
        });
    });
}

function cors(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function html(res, content) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(content);
}

function json(res, data, status = 200) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data, null, 2));
}

const server = http.createServer(async (req, res) => {
    cors(res);

    if (req.method === 'OPTIONS') {
        res.end();
        return;
    }

    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const query = parsedUrl.query;

    console.log(`\n[${new Date().toISOString()}] ${req.method} ${pathname}`);
    if (Object.keys(query).length > 0) {
        console.log('[QUERY]', JSON.stringify(query, null, 2));
    }

    // ============================================
    // GET/POST /fxsso/oauth2/login - Custom SSO Endpoint
    // Accepts params from: query string, body, or headers
    // ============================================
    if (pathname === '/fxsso/oauth2/login' && (req.method === 'GET' || req.method === 'POST')) {
        // Parse body if POST
        const body = req.method === 'POST' ? await parseBody(req) : {};

        // Get params from multiple sources (priority: body > query > headers)
        const getParam = (name) => {
            return body[name] || query[name] || req.headers[name.toLowerCase()] || req.headers[name.replace(/_/g, '-').toLowerCase()];
        };

        const channel = getParam('channel');
        const code_challenge_native = getParam('code_challenge_native');
        const state_native = getParam('state_native');
        const firebase_appcheck_token = getParam('firebase_appcheck_token') || getParam('x-firebase-appcheck');
        const code_challenge = getParam('code_challenge');
        const state = getParam('state');
        const redirect_uri = getParam('redirect_uri');
        const client_id = getParam('client_id');

        const actualChallenge = code_challenge_native || code_challenge;
        const actualState = state_native || state;
        // Use host from request header to keep IP address
        const host = req.headers.host || 'localhost:3000';
        const protocol = req.headers['x-forwarded-proto'] || 'http';
        const baseUrl = `${protocol}://${host}`;

        // Default redirect URI based on channel (platform)
        // Channel 59 = Android, Channel 58 = iOS
        let defaultRedirectUri;
        if (channel === '59') {
            // Android - URL Scheme or App Links based on config
            const androidConfig = adminConfig.callbackUrl.android;
            defaultRedirectUri = androidConfig.useAppLinks ? androidConfig.appLinks : androidConfig.urlScheme;
        } else if (channel === '58') {
            // iOS - Custom URL Scheme from admin config
            defaultRedirectUri = adminConfig.callbackUrl.ios;
        } else {
            // Fallback to web callback
            defaultRedirectUri = `${baseUrl}/callback`;
        }
        const actualRedirectUri = redirect_uri || defaultRedirectUri;
        const actualClientId = client_id || `channel-${channel}`;

        const platform = channel === '59' ? 'Android' : channel === '58' ? 'iOS' : 'Web';
        console.log('[SSO] Platform:', platform, '(channel:', channel + ')');
        console.log('[SSO] Redirect URI:', actualRedirectUri);
        console.log('[SSO] Firebase App Check:', firebase_appcheck_token ? 'Present' : 'Missing');

        if (!actualChallenge) {
            return json(res, { error: 'invalid_request', message: 'code_challenge_native required' }, 400);
        }

        console.log('[SSO] Login request received');
        console.log('[SSO] Channel:', channel);
        console.log('[SSO] Code Challenge:', actualChallenge);
        console.log('[SSO] State:', actualState);
        console.log('[SSO] Firebase App Check:', firebase_appcheck_token ? 'Present' : 'Missing');

        // Show login page - Full screen
        const loginPage = `
<!DOCTYPE html>
<html>
<head>
    <title>FX SSO Login</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body {
            height: 100%;
            width: 100%;
        }
        body {
            font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            display: flex;
            flex-direction: column;
            min-height: 100vh;
            -webkit-text-size-adjust: 100%;
        }
        .header {
            padding: 20px 15px;
            text-align: center;
            flex-shrink: 0;
        }
        .logo {
            font-size: 48px;
            margin-bottom: 8px;
        }
        h1 {
            color: #fff;
            font-size: 24px;
            font-weight: 300;
        }
        .login-container {
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            padding: 20px 15px;
            max-width: 500px;
            margin: 0 auto;
            width: 100%;
            overflow-y: auto;
        }
        label {
            display: block;
            margin-bottom: 6px;
            font-weight: 500;
            color: #aaa;
            font-size: 13px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        input[type="text"], input[type="password"] {
            width: 100%;
            padding: 16px;
            margin-bottom: 16px;
            border: 2px solid #333;
            border-radius: 10px;
            font-size: 16px; /* Prevents iOS zoom */
            background: rgba(255,255,255,0.1);
            color: #fff;
            transition: all 0.3s ease;
            -webkit-appearance: none;
        }
        input::placeholder {
            color: #666;
        }
        input:focus {
            outline: none;
            border-color: #00d9ff;
            background: rgba(255,255,255,0.15);
            box-shadow: 0 0 15px rgba(0,217,255,0.2);
        }
        button {
            width: 100%;
            padding: 16px;
            font-size: 16px;
            cursor: pointer;
            border: none;
            border-radius: 10px;
            background: linear-gradient(135deg, #00d9ff 0%, #0099ff 100%);
            color: #000;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 2px;
            transition: all 0.2s ease;
            margin-top: 8px;
            touch-action: manipulation;
            -webkit-tap-highlight-color: transparent;
        }
        button:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 25px rgba(0,217,255,0.3);
        }
        button:active {
            transform: scale(0.98);
        }
        .divider {
            text-align: center;
            margin: 20px 0;
            color: #555;
            position: relative;
            font-size: 14px;
        }
        .divider::before, .divider::after {
            content: '';
            position: absolute;
            top: 50%;
            width: 35%;
            height: 1px;
            background: #333;
        }
        .divider::before { left: 0; }
        .divider::after { right: 0; }
        .fast-login-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            margin-top: 10px;
        }
        .fast-btn {
            padding: 14px 8px;
            font-size: 13px;
            background: linear-gradient(135deg, #6c5ce7 0%, #a29bfe 100%);
            color: white;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            transition: all 0.2s ease;
            width: 100%;
            touch-action: manipulation;
            -webkit-tap-highlight-color: transparent;
        }
        .fast-btn:active {
            transform: scale(0.95);
            box-shadow: 0 3px 10px rgba(108,92,231,0.4);
        }
        .info {
            margin-top: 20px;
            padding: 15px;
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            font-size: 11px;
            color: #666;
        }
        .info code {
            background: rgba(255,255,255,0.1);
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 10px;
            color: #00d9ff;
            word-break: break-all;
        }
        .info-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 6px;
            gap: 10px;
        }
        .info-label {
            color: #888;
            flex-shrink: 0;
        }
        .check { color: #2ecc71; }
        .warn { color: #f39c12; }
        .admin-btn {
            background: transparent;
            border: 2px solid #6c757d;
            color: #aaa;
            margin-top: 12px;
            font-size: 14px;
            letter-spacing: 1px;
        }
        .admin-btn:hover {
            background: rgba(108, 117, 125, 0.2);
            border-color: #aaa;
            color: #fff;
            transform: none;
            box-shadow: none;
        }
        .admin-btn:active {
            transform: scale(0.98);
        }

        /* Mobile specific */
        @media (max-width: 400px) {
            .header { padding: 15px 10px; }
            .logo { font-size: 40px; }
            h1 { font-size: 20px; }
            .login-container { padding: 15px 12px; }
            .fast-login-grid { grid-template-columns: repeat(2, 1fr); gap: 6px; }
            .fast-btn { padding: 12px 6px; font-size: 12px; }
            .info { padding: 12px; }
            .info-row { flex-direction: column; align-items: flex-start; gap: 2px; }
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="logo">🔐</div>
        <h1>FX SSO Login</h1>
    </div>

    <div class="login-container">
        <form method="POST" action="/fxsso/oauth2/login/submit">
            <input type="hidden" name="channel" value="${channel || ''}">
            <input type="hidden" name="code_challenge" value="${actualChallenge}">
            <input type="hidden" name="state" value="${actualState || ''}">
            <input type="hidden" name="redirect_uri" value="${actualRedirectUri}">
            <input type="hidden" name="client_id" value="${actualClientId}">
            <input type="hidden" name="firebase_appcheck_token" value="${firebase_appcheck_token || ''}">

            <label>Email / Username</label>
            <input type="text" name="username" placeholder="Enter your email" required>

            <label>Password</label>
            <input type="password" name="password" placeholder="Enter your password" required>

            <button type="submit">Sign In</button>
        </form>

        <button type="button" class="admin-btn" onclick="window.location.href = window.location.origin + '/admin'">⚙️ Admin Panel</button>

        <div class="divider">Fast Login</div>

        <div class="fast-login-grid">
            ${adminConfig.accounts.map(acc => `
            <form method="POST" action="/fxsso/oauth2/login/submit">
                <input type="hidden" name="channel" value="${channel || ''}">
                <input type="hidden" name="code_challenge" value="${actualChallenge}">
                <input type="hidden" name="state" value="${actualState || ''}">
                <input type="hidden" name="redirect_uri" value="${actualRedirectUri}">
                <input type="hidden" name="client_id" value="${actualClientId}">
                <input type="hidden" name="username" value="${acc.username}">
                <input type="hidden" name="password" value="fast">
                <button type="submit" class="fast-btn">${acc.username}</button>
            </form>
            `).join('')}
        </div>

        <div class="info">
            <div class="info-row">
                <span class="info-label">Channel</span>
                <code>${channel || 'N/A'}</code>
            </div>
            <div class="info-row">
                <span class="info-label">Challenge</span>
                <code>${actualChallenge?.substring(0, 20)}...</code>
            </div>
            <div class="info-row">
                <span class="info-label">State</span>
                <code>${actualState?.substring(0, 15)}...</code>
            </div>
            <div class="info-row">
                <span class="info-label">Firebase</span>
                <span class="${firebase_appcheck_token ? 'check' : 'warn'}">${firebase_appcheck_token ? '✓ Verified' : '⚠ Missing'}</span>
            </div>
        </div>
    </div>
</body>
</html>`;
        return html(res, loginPage);
    }

    // ============================================
    // POST /fxsso/oauth2/login/submit - Handle login
    // ============================================
    if (pathname === '/fxsso/oauth2/login/submit' && req.method === 'POST') {
        const body = await parseBody(req);
        const {
            username,
            password,
            channel,
            code_challenge,
            state,
            redirect_uri,
            client_id,
            simulate_error // For testing error scenarios
        } = body;

        console.log('[SSO] Login submit:', { username, channel });

        // Find account config by username
        const accountConfig = adminConfig.accounts.find(acc => acc.username === username) || {};
        console.log('[SSO] Account config:', accountConfig.username || 'not found, using defaults');

        // Check for error simulation (account-specific first, then global)
        // Trigger error if errorCode OR errorDescription is set (and errorCode is not '0000')
        const errorCode = accountConfig.errorCode || (adminConfig.callback.simulateError ? adminConfig.callback.errorCode : '') || simulate_error || '';
        const errorDesc = accountConfig.errorDescription || adminConfig.callback.errorDescription || '';
        const hasError = (errorCode && errorCode !== '0000') || errorDesc;

        if (hasError) {
            const errorState = accountConfig.stateNative || state;
            // Always return both error_code and error_description
            const errorUrl = `${redirect_uri}?error_code=${errorCode}&error_description=${encodeURIComponent(errorDesc)}&state_native=${errorState}`;
            console.log(`[SSO] Simulating error: code=${errorCode}, desc=${errorDesc}`);
            res.writeHead(302, { Location: errorUrl });
            return res.end();
        }

        // Generate OTP or use custom (account-specific first, then global)
        const otp = accountConfig.customOtp || adminConfig.callback.customOtp || generateCode();

        // Store OTP with PKCE challenge
        authCodes.set(otp, {
            clientId: client_id,
            channel: channel,
            redirectUri: redirect_uri,
            codeChallenge: code_challenge,
            codeChallengeMethod: 'S256',
            username: username,
            createdAt: Date.now()
        });

        console.log(`[SSO] Generated OTP: ${otp.substring(0, 20)}...`);
        console.log(`[SSO] Stored challenge: ${code_challenge}`);

        // Callback data format (Auth0 style)
        // Use account-specific values first, then global config, then defaults
        const callbackParams = new URLSearchParams({
            otp: otp,
            state_native: accountConfig.stateNative || state,
            execution_type: accountConfig.executionType || adminConfig.callback.executionType || 'login'
        });

        const callbackUrl = `${redirect_uri}?${callbackParams.toString()}`;
        console.log(`[SSO] Redirecting to: ${callbackUrl}`);

        res.writeHead(302, { Location: callbackUrl });
        return res.end();
    }

    // ============================================
    // POST /fxsso/oauth2/token - Token Endpoint (Custom)
    // ============================================
    if (pathname === '/fxsso/oauth2/token' && req.method === 'POST') {
        const body = await parseBody(req);
        const {
            grant_type,
            code,
            otp, // Auth0 style uses otp instead of code
            code_verifier,
            code_verifier_native,
            channel,
            redirect_uri,
            client_id
        } = body;

        const actualOtp = otp || code; // Support both otp and code
        const actualVerifier = code_verifier_native || code_verifier;

        console.log(`[TOKEN] Request:`, {
            grant_type,
            otp: actualOtp?.substring(0, 20),
            channel,
            verifier: actualVerifier?.substring(0, 30)
        });

        // Check admin config for simulate error
        if (adminConfig.token.simulateError) {
            console.log(`[TOKEN] Simulating error from admin config`);
            return json(res, {
                error: adminConfig.token.errorCode || 'invalid_grant',
                error_description: adminConfig.token.errorDescription || 'Simulated error'
            }, 400);
        }

        if (grant_type !== 'authorization_code') {
            return json(res, { error: 'unsupported_grant_type' }, 400);
        }

        const storedData = authCodes.get(actualOtp);
        if (!storedData) {
            return json(res, { error: 'invalid_grant', message: 'Invalid or expired authorization code' }, 400);
        }

        if (!actualVerifier) {
            return json(res, { error: 'invalid_request', message: 'code_verifier_native required' }, 400);
        }

        const isValid = verifyCodeChallenge(actualVerifier, storedData.codeChallenge, 'S256');

        if (!isValid) {
            console.log(`[TOKEN] PKCE verification FAILED`);
            return json(res, {
                error: 'invalid_grant',
                message: 'PKCE verification failed'
            }, 400);
        }

        console.log(`[TOKEN] PKCE verification SUCCESS`);
        authCodes.delete(actualOtp);

        const accessToken = adminConfig.token.customAccessToken || generateToken();
        const refreshToken = adminConfig.token.customRefreshToken || generateToken();
        const idToken = `eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.${Buffer.from(JSON.stringify({
            sub: adminConfig.user.sub || '12345',
            name: adminConfig.user.name || storedData.username || 'Test User',
            email: adminConfig.user.email || storedData.username || 'test@example.com',
            email_verified: adminConfig.user.emailVerified,
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + (adminConfig.token.expiresIn || 3600)
        })).toString('base64')}.mock_signature`;

        tokens.set(accessToken, {
            clientId: client_id,
            channel: channel,
            username: storedData.username,
            createdAt: Date.now()
        });

        return json(res, {
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: adminConfig.token.expiresIn || 3600,
            refresh_token: refreshToken,
            id_token: idToken,
            scope: adminConfig.token.scope || 'openid profile email'
        });
    }

    // ============================================
    // Standard OAuth endpoints (keep for compatibility)
    // ============================================
    if (pathname === '/oauth/authorize' && req.method === 'GET') {
        const {
            response_type,
            client_id,
            redirect_uri,
            scope,
            state,
            code_challenge,
            code_challenge_method
        } = query;

        if (response_type !== 'code') {
            return json(res, { error: 'unsupported_response_type' }, 400);
        }
        if (!client_id || !redirect_uri) {
            return json(res, { error: 'invalid_request', message: 'Missing client_id or redirect_uri' }, 400);
        }
        if (!code_challenge) {
            return json(res, { error: 'invalid_request', message: 'PKCE code_challenge required' }, 400);
        }

        const consentPage = `
<!DOCTYPE html>
<html>
<head>
    <title>Authorization</title>
    <style>
        body { font-family: system-ui; max-width: 500px; margin: 50px auto; padding: 20px; }
        .box { background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .info { font-size: 14px; color: #666; margin: 10px 0; }
        code { background: #e0e0e0; padding: 2px 6px; border-radius: 3px; font-size: 12px; }
        button { padding: 12px 30px; font-size: 16px; cursor: pointer; margin-right: 10px; border: none; border-radius: 4px; }
        .approve { background: #4CAF50; color: white; }
        .deny { background: #f44336; color: white; }
    </style>
</head>
<body>
    <h1>Authorization Request</h1>
    <div class="box">
        <p><strong>Application:</strong> ${client_id}</p>
        <p><strong>Scope:</strong> ${scope || 'default'}</p>
        <p><strong>Redirect:</strong> ${redirect_uri}</p>
    </div>
    <div class="info">
        <p>Code Challenge: <code>${code_challenge?.substring(0, 20)}...</code></p>
        <p>Method: <code>${code_challenge_method || 'S256'}</code></p>
    </div>
    <form method="POST" action="/oauth/authorize/decision">
        <input type="hidden" name="client_id" value="${client_id}">
        <input type="hidden" name="redirect_uri" value="${redirect_uri}">
        <input type="hidden" name="state" value="${state || ''}">
        <input type="hidden" name="scope" value="${scope || ''}">
        <input type="hidden" name="code_challenge" value="${code_challenge}">
        <input type="hidden" name="code_challenge_method" value="${code_challenge_method || 'S256'}">
        <button type="submit" name="decision" value="approve" class="approve">Approve</button>
        <button type="submit" name="decision" value="deny" class="deny">Deny</button>
    </form>
</body>
</html>`;
        return html(res, consentPage);
    }

    if (pathname === '/oauth/authorize/decision' && req.method === 'POST') {
        const body = await parseBody(req);
        const { decision, client_id, redirect_uri, state, code_challenge, code_challenge_method } = body;

        if (decision === 'deny') {
            res.writeHead(302, { Location: `${redirect_uri}?error=access_denied&state=${state}` });
            return res.end();
        }

        const code = generateCode();
        authCodes.set(code, {
            clientId: client_id,
            redirectUri: redirect_uri,
            codeChallenge: code_challenge,
            codeChallengeMethod: code_challenge_method || 'S256',
            createdAt: Date.now()
        });

        console.log(`[AUTH] Generated code: ${code.substring(0, 16)}...`);
        res.writeHead(302, { Location: `${redirect_uri}?code=${code}&state=${state}` });
        return res.end();
    }

    if (pathname === '/oauth/token' && req.method === 'POST') {
        const body = await parseBody(req);
        const { grant_type, code, redirect_uri, client_id, code_verifier } = body;

        console.log(`[TOKEN] Request:`, { grant_type, code: code?.substring(0, 16), client_id });

        if (grant_type !== 'authorization_code') {
            return json(res, { error: 'unsupported_grant_type' }, 400);
        }

        const storedData = authCodes.get(code);
        if (!storedData) {
            return json(res, { error: 'invalid_grant', message: 'Invalid or expired authorization code' }, 400);
        }

        if (storedData.clientId !== client_id) {
            return json(res, { error: 'invalid_grant', message: 'Client ID mismatch' }, 400);
        }
        if (storedData.redirectUri !== redirect_uri) {
            return json(res, { error: 'invalid_grant', message: 'Redirect URI mismatch' }, 400);
        }
        if (!code_verifier) {
            return json(res, { error: 'invalid_request', message: 'code_verifier required' }, 400);
        }

        const isValid = verifyCodeChallenge(code_verifier, storedData.codeChallenge, storedData.codeChallengeMethod);
        if (!isValid) {
            console.log(`[TOKEN] PKCE verification FAILED`);
            return json(res, { error: 'invalid_grant', message: 'PKCE verification failed' }, 400);
        }

        console.log(`[TOKEN] PKCE verification SUCCESS`);
        authCodes.delete(code);

        const accessToken = generateToken();
        const refreshToken = generateToken();

        tokens.set(accessToken, { clientId: client_id, createdAt: Date.now() });

        return json(res, {
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: 3600,
            refresh_token: refreshToken,
            scope: 'openid profile email'
        });
    }

    // ============================================
    // GET /userinfo
    // ============================================
    if (pathname === '/userinfo' && req.method === 'GET') {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) {
            return json(res, { error: 'unauthorized' }, 401);
        }

        const token = authHeader.slice(7);
        const tokenData = tokens.get(token);
        if (!tokenData) {
            return json(res, { error: 'invalid_token' }, 401);
        }

        return json(res, {
            sub: '12345',
            name: tokenData.username || 'Test User',
            email: tokenData.username || 'test@example.com',
            email_verified: true
        });
    }

    // ============================================
    // GET / - Home page
    // ============================================
    if (pathname === '/' && req.method === 'GET') {
        const homePage = `
<!DOCTYPE html>
<html>
<head>
    <title>PKCE Mock Auth Server</title>
    <style>
        body { font-family: system-ui; max-width: 900px; margin: 0 auto; padding: 20px; }
        code { background: #f0f0f0; padding: 2px 6px; border-radius: 3px; }
        pre { background: #f5f5f5; padding: 15px; border-radius: 8px; overflow-x: auto; font-size: 13px; }
        .endpoint { margin: 20px 0; padding: 15px; border-left: 4px solid #007bff; background: #f8f9fa; }
        .endpoint.custom { border-left-color: #28a745; }
        h2 { color: #007bff; }
        h3 { color: #28a745; }
        .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 12px; margin-left: 10px; }
        .badge-custom { background: #d4edda; color: #155724; }
        .badge-standard { background: #cce5ff; color: #004085; }
    </style>
</head>
<body>
    <h1>PKCE Mock Auth Server</h1>
    <p>Server: <code>http://localhost:${PORT}</code></p>

    <h2>Custom SSO Endpoints <span class="badge badge-custom">FX SSO</span></h2>

    <div class="endpoint custom">
        <h3>Login Endpoint</h3>
        <code>GET /fxsso/oauth2/login</code>
        <pre>http://localhost:${PORT}/fxsso/oauth2/login?
  channel=59
  &code_challenge_native=YOUR_CHALLENGE
  &state_native=YOUR_STATE
  &firebase_appcheck_token=TOKEN</pre>
    </div>

    <div class="endpoint custom">
        <h3>Token Endpoint</h3>
        <code>POST /fxsso/oauth2/token</code>
        <pre>curl -X POST http://localhost:${PORT}/fxsso/oauth2/token \\
  -d "grant_type=authorization_code" \\
  -d "otp=OTP_FROM_CALLBACK" \\
  -d "code_verifier_native=YOUR_VERIFIER" \\
  -d "channel=59"</pre>
    </div>

    <div class="endpoint custom" style="border-left-color: #dc3545;">
        <h3 style="color: #dc3545;">Logout Endpoint</h3>
        <code>GET /fxsso/logout</code>
        <pre>http://localhost:${PORT}/fxsso/logout?
  fxsso_webtoken=YOUR_TOKEN
  &which_auth=auth0</pre>
        <p style="margin-top: 10px; color: #666;">
            <strong>Callback:</strong> <code>kabufxappclient://callback?isLogout=true</code><br>
            <strong>Platforms:</strong> iOS & Android use Custom URL Scheme
        </p>
    </div>

    <h2>Standard OAuth Endpoints <span class="badge badge-standard">OAuth 2.0</span></h2>

    <div class="endpoint">
        <h3>Authorization</h3>
        <code>GET /oauth/authorize</code>
    </div>

    <div class="endpoint">
        <h3>Token</h3>
        <code>POST /oauth/token</code>
    </div>

    <h2 style="color: #6f42c1;">Admin Panel <span class="badge" style="background: #e2d9f3; color: #6f42c1;">Config</span></h2>

    <div class="endpoint" style="border-left-color: #6f42c1;">
        <h3 style="color: #6f42c1;">Admin Dashboard</h3>
        <code>GET /admin</code>
        <p>Configure mock server responses:</p>
        <ul>
            <li>Simulate callback errors (error_code, error_description)</li>
            <li>Simulate token errors</li>
            <li>Custom OTP, Access Token</li>
            <li>User info (sub, name, email)</li>
        </ul>
        <a href="/admin" style="display: inline-block; margin-top: 10px; padding: 8px 16px; background: #6f42c1; color: white; text-decoration: none; border-radius: 4px;">Open Admin Panel</a>
    </div>

    <h2>Test Tools</h2>
    <p><a href="/index.html" style="display: inline-block; padding: 8px 16px; background: #007bff; color: white; text-decoration: none; border-radius: 4px;">Open PKCE Demo Page</a></p>
</body>
</html>`;
        return html(res, homePage);
    }

    // ============================================
    // GET /callback - Auth0 style callback
    // iOS: Custom URL Scheme (myapp://callback)
    // Android: App Links (https://myapp.com/callback)
    // ============================================
    if (pathname === '/callback' && req.method === 'GET') {
        const {
            otp,
            code, // fallback
            state_native,
            state, // fallback
            error_code,
            error_description,
            execution_type
        } = query;

        const actualOtp = otp || code;
        const actualState = state_native || state;
        const hasError = error_code || error_description;

        const callbackPage = `
<!DOCTYPE html>
<html>
<head>
    <title>Auth0 Callback</title>
    <style>
        body { font-family: system-ui; max-width: 700px; margin: 50px auto; padding: 20px; background: #f5f5f5; }
        .card { background: white; padding: 25px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
        .success { border-left: 4px solid #28a745; }
        .error { border-left: 4px solid #dc3545; }
        h1 { margin-top: 0; }
        .data-table { width: 100%; border-collapse: collapse; margin: 15px 0; }
        .data-table th, .data-table td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
        .data-table th { background: #f8f9fa; font-weight: 600; width: 180px; }
        .data-table td { font-family: monospace; word-break: break-all; }
        .copy-btn { padding: 8px 16px; cursor: pointer; background: #007bff; color: white; border: none; border-radius: 4px; font-size: 14px; }
        .copy-btn:hover { background: #0056b3; }
        .next-step { margin-top: 20px; padding: 15px; background: #e7f3ff; border-radius: 8px; border-left: 4px solid #007bff; }
        .badge { display: inline-block; padding: 4px 10px; border-radius: 4px; font-size: 12px; font-weight: 600; }
        .badge-success { background: #d4edda; color: #155724; }
        .badge-error { background: #f8d7da; color: #721c24; }
        .badge-info { background: #cce5ff; color: #004085; }
        pre { background: #2d2d2d; color: #f8f8f2; padding: 15px; border-radius: 6px; overflow-x: auto; font-size: 13px; }
        .platform-info { display: flex; gap: 20px; margin-top: 20px; }
        .platform { flex: 1; padding: 15px; background: #f8f9fa; border-radius: 8px; }
        .platform h4 { margin: 0 0 10px 0; }
        .platform code { font-size: 11px; }
    </style>
</head>
<body>
    <div class="card ${hasError ? 'error' : 'success'}">
        <h1>Auth0 Callback ${hasError ? '<span class="badge badge-error">ERROR</span>' : '<span class="badge badge-success">SUCCESS</span>'}</h1>

        <h3>Callback Data</h3>
        <table class="data-table">
            <tr>
                <th>otp</th>
                <td>${actualOtp || '<em>N/A</em>'} ${actualOtp ? `<button class="copy-btn" onclick="navigator.clipboard.writeText('${actualOtp}'); this.textContent='Copied!'">Copy</button>` : ''}</td>
            </tr>
            <tr>
                <th>state_native</th>
                <td>${actualState || '<em>N/A</em>'}</td>
            </tr>
            <tr>
                <th>execution_type</th>
                <td><span class="badge badge-info">${execution_type || 'login'}</span></td>
            </tr>
            ${hasError ? `
            <tr>
                <th>error_code</th>
                <td style="color: #dc3545;">${error_code || '<em>N/A</em>'}</td>
            </tr>
            <tr>
                <th>error_description</th>
                <td style="color: #dc3545;">${error_description || '<em>N/A</em>'}</td>
            </tr>
            ` : ''}
        </table>

        ${!hasError && actualOtp ? `
        <div class="next-step">
            <strong>Next Step:</strong> Exchange OTP for token
            <pre>curl -X POST http://localhost:${PORT}/fxsso/oauth2/token \\
  -d "grant_type=authorization_code" \\
  -d "otp=${actualOtp}" \\
  -d "code_verifier_native=YOUR_CODE_VERIFIER" \\
  -d "channel=59"</pre>
        </div>
        ` : ''}

        <div class="platform-info">
            <div class="platform">
                <h4>iOS (Custom URL Scheme)</h4>
                <code>myapp://callback?otp=${actualOtp || 'xxx'}&state_native=${actualState || 'xxx'}&execution_type=${execution_type || 'login'}</code>
            </div>
            <div class="platform">
                <h4>Android (App Links)</h4>
                <code>https://myapp.com/callback?otp=${actualOtp || 'xxx'}&state_native=${actualState || 'xxx'}&execution_type=${execution_type || 'login'}</code>
            </div>
        </div>
    </div>
</body>
</html>`;
        return html(res, callbackPage);
    }

    // ============================================
    // GET /fxsso/logout - SSO Logout Endpoint (Auto redirect after 400ms)
    // ============================================
    if (pathname === '/fxsso/logout' && req.method === 'GET') {
        const {
            fxsso_webtoken,
            which_auth,
            redirect_uri,
            channel
        } = query;

        // Default redirect URI based on channel (platform)
        let defaultRedirectUri;
        if (channel === '59') {
            // Android - URL Scheme or App Links based on config
            const androidConfig = adminConfig.callbackUrl.android;
            defaultRedirectUri = androidConfig.useAppLinks ? androidConfig.appLinks : androidConfig.urlScheme;
        } else if (channel === '58') {
            defaultRedirectUri = adminConfig.callbackUrl.ios;
        } else {
            // Fallback to iOS if no channel specified
            defaultRedirectUri = adminConfig.callbackUrl.ios;
        }
        const actualRedirectUri = redirect_uri || defaultRedirectUri;

        const platform = channel === '59' ? 'Android' : channel === '58' ? 'iOS' : 'Unknown';
        console.log('[LOGOUT] Request received - Auto redirect after 400ms');
        console.log('[LOGOUT] Platform:', platform, '(channel:', channel + ')');
        console.log('[LOGOUT] fxsso_webtoken:', fxsso_webtoken ? fxsso_webtoken.substring(0, 20) + '...' : 'N/A');
        console.log('[LOGOUT] which_auth:', which_auth);
        console.log('[LOGOUT] redirect_uri:', actualRedirectUri);

        // Clear any stored tokens (if exists)
        tokens.forEach((value, key) => {
            if (value.fxsso_webtoken === fxsso_webtoken) {
                tokens.delete(key);
            }
        });

        // Build callback URL with optional isLogout flag
        // iOS: Custom URL Scheme (kabufxappclient://callback?isLogout)
        // Android: Custom URL Scheme (kabufxappclient://callback?isLogout)
        const callbackUrl = adminConfig.logout.includeIsLogout
            ? `${actualRedirectUri}?isLogout`
            : actualRedirectUri;

        console.log('[LOGOUT] Will redirect to:', callbackUrl);

        // Show loading page that auto redirects after 400ms
        const logoutPage = `
<!DOCTYPE html>
<html>
<head>
    <title>Logging out...</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: system-ui, -apple-system, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
        }
        .container { text-align: center; }
        .spinner {
            width: 50px;
            height: 50px;
            border: 4px solid rgba(255,255,255,0.1);
            border-top-color: #00d9ff;
            border-radius: 50%;
            animation: spin 0.8s linear infinite;
            margin: 0 auto 20px;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        h1 { font-size: 24px; font-weight: 300; margin-bottom: 10px; }
        p { color: #888; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="spinner"></div>
        <h1>Logging out...</h1>
        <p>ログアウト中...</p>
    </div>
    <script>
        setTimeout(function() {
            window.location.href = '${callbackUrl}';
        }, 400);
    </script>
</body>
</html>`;
        return html(res, logoutPage);
    }

    // ============================================
    // GET /fxsso/logout/callback - Web callback for logout (for testing)
    // ============================================
    if (pathname === '/fxsso/logout/callback' && req.method === 'GET') {
        const { isLogout } = query;

        const callbackPage = `
<!DOCTYPE html>
<html>
<head>
    <title>Logout Callback</title>
    <style>
        body { font-family: system-ui; max-width: 600px; margin: 50px auto; padding: 20px; background: #f5f5f5; }
        .card { background: white; padding: 25px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); border-left: 4px solid #28a745; }
        h1 { color: #28a745; margin-top: 0; }
        .info { background: #e7f3ff; padding: 15px; border-radius: 8px; margin: 15px 0; }
        code { background: #f0f0f0; padding: 2px 8px; border-radius: 4px; }
        .checklist { list-style: none; padding: 0; }
        .checklist li { padding: 10px 0; border-bottom: 1px solid #eee; }
        .checklist li::before { content: '✓ '; color: #28a745; font-weight: bold; }
    </style>
</head>
<body>
    <div class="card">
        <h1>Logout Successful</h1>
        <p>isLogout: <code>${isLogout}</code></p>

        <div class="info">
            <strong>Next Steps (App should do):</strong>
            <ul class="checklist">
                <li>Clear PUSH sessionId</li>
                <li>Clear SSO raptor_session_id</li>
                <li>Clear fxsso_webtoken</li>
                <li>Clear data.sso_session_id</li>
                <li>Clear data.which_auth</li>
                <li>PUSH reconnect / PUSH再接続処理</li>
                <li>Get symbol data / 銘柄データ取得</li>
            </ul>
        </div>
    </div>
</body>
</html>`;
        return html(res, callbackPage);
    }

    // ============================================
    // GET /admin - Admin page to customize responses
    // ============================================
    if (pathname === '/admin' && req.method === 'GET') {
        const adminPage = `
<!DOCTYPE html>
<html>
<head>
    <title>Admin - PKCE Mock Server</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: system-ui, -apple-system, sans-serif;
            max-width: 900px;
            margin: 0 auto;
            padding: 15px;
            background: #1a1a2e;
            color: #eee;
            -webkit-text-size-adjust: 100%;
        }
        h1 { color: #00d9ff; border-bottom: 2px solid #00d9ff; padding-bottom: 10px; font-size: 1.5rem; }
        h2 { color: #ff6b6b; margin-top: 20px; font-size: 1.1rem; margin-bottom: 15px; }
        .card { background: #16213e; padding: 15px; border-radius: 10px; margin-bottom: 15px; }
        label { display: block; margin-bottom: 5px; color: #aaa; font-size: 13px; }
        input[type="text"], input[type="number"], textarea {
            width: 100%;
            padding: 12px;
            margin-bottom: 12px;
            background: #0f3460;
            border: 1px solid #444;
            border-radius: 8px;
            color: #fff;
            font-family: monospace;
            font-size: 16px; /* Prevents zoom on iOS */
        }
        input:focus, textarea:focus { outline: none; border-color: #00d9ff; }
        .checkbox-group { display: flex; align-items: center; margin-bottom: 15px; }
        .checkbox-group input[type="checkbox"] {
            width: 22px;
            height: 22px;
            margin-right: 10px;
            accent-color: #00d9ff;
        }
        .checkbox-group label { margin-bottom: 0; color: #ff6b6b; font-size: 14px; }
        button {
            background: #00d9ff;
            color: #000;
            border: none;
            padding: 14px 24px;
            border-radius: 8px;
            cursor: pointer;
            font-weight: bold;
            font-size: 16px;
            touch-action: manipulation;
        }
        button:hover { background: #00b8d4; }
        button:active { transform: scale(0.98); }
        .btn-reset { background: #ff6b6b; margin-left: 10px; }
        .btn-reset:hover { background: #ee5a5a; }
        .status { padding: 12px; border-radius: 8px; margin-top: 10px; display: none; }
        .status.success { background: #2ecc71; display: block; }
        .status.error { background: #e74c3c; display: block; }
        .current-config { background: #0f3460; padding: 12px; border-radius: 8px; font-family: monospace; font-size: 11px; white-space: pre-wrap; max-height: 150px; overflow: auto; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
        .full-width { grid-column: span 2; }

        /* Account row responsive */
        .account-row { background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px; margin-bottom: 12px; }
        .account-header { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
        .account-header input { flex: 1; min-width: 100px; }
        .account-fields { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
        .account-errors { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 8px; }
        .field-group label { font-size: 11px; color: #888; margin-bottom: 3px; }
        .field-group input { margin-bottom: 0; padding: 10px; font-size: 14px; }

        /* Mobile styles */
        @media (max-width: 768px) {
            body { padding: 10px; }
            .grid { grid-template-columns: 1fr; gap: 12px; }
            .full-width { grid-column: span 1; }
            h1 { font-size: 1.3rem; }
            h2 { font-size: 1rem; }
            .card { padding: 12px; }
            .account-fields { grid-template-columns: 1fr; }
            .account-errors { grid-template-columns: 1fr; }
            .account-header { flex-direction: column; }
            .account-header input { width: 100%; }
            .account-header button { align-self: flex-end; }
            .btn-group { display: flex; flex-direction: column; gap: 10px; }
            .btn-group button { width: 100%; margin-left: 0; }
        }
    </style>
</head>
<body>
    <h1>🔧 Admin Panel - PKCE Mock Server</h1>
    <p>Customize response data that server returns to mobile app</p>

    <div class="grid">
        <div class="card">
            <h2>📱 Callback URL Config</h2>
            <p style="color: #888; font-size: 12px; margin-bottom: 15px;">Setup Custom URL Scheme cho từng platform</p>

            <div style="margin-bottom: 20px;">
                <label style="color: #007aff; font-weight: bold;">🍎 iOS (Channel 58)</label>
                <input type="text" id="callbackUrl_ios" value="${adminConfig.callbackUrl.ios}" placeholder="kabufxappclient://callback">
            </div>

            <div style="border-top: 1px solid #333; padding-top: 15px;">
                <label style="color: #3ddc84; font-weight: bold;">🤖 Android (Channel 59)</label>

                <div style="background: rgba(61, 220, 132, 0.1); border: 1px solid #3ddc84; border-radius: 8px; padding: 12px; margin: 10px 0;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                        <input type="checkbox" id="android_useAppLinks" ${adminConfig.callbackUrl.android.useAppLinks ? 'checked' : ''}
                               style="width: 22px; height: 22px; accent-color: #3ddc84;"
                               onchange="toggleAndroidMode()">
                        <label for="android_useAppLinks" style="color: #3ddc84; font-size: 14px; margin: 0; cursor: pointer;">
                            Use App Links (HTTPS)
                        </label>
                    </div>
                    <p style="color: #888; font-size: 11px; margin: 0;">
                        ✗ Unchecked: URL Scheme (kabufxappclient://)<br>
                        ✓ Checked: App Links (https://)
                    </p>
                </div>

                <div id="android_urlScheme_container" style="${adminConfig.callbackUrl.android.useAppLinks ? 'display:none;' : ''}">
                    <label style="color: #aaa;">URL Scheme</label>
                    <input type="text" id="android_urlScheme" value="${adminConfig.callbackUrl.android.urlScheme}" placeholder="kabufxappclient://callback">
                </div>

                <div id="android_appLinks_container" style="${adminConfig.callbackUrl.android.useAppLinks ? '' : 'display:none;'}">
                    <label style="color: #aaa;">App Links (HTTPS)</label>
                    <input type="text" id="android_appLinks" value="${adminConfig.callbackUrl.android.appLinks}" placeholder="https://example.com/callback">
                </div>
            </div>
        </div>

        <div class="card">
            <h2>🚪 Logout Config</h2>
            <div style="background: rgba(40, 167, 69, 0.15); border: 2px solid #28a745; border-radius: 10px; padding: 15px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <input type="checkbox" id="logout_includeIsLogout" ${adminConfig.logout.includeIsLogout ? 'checked' : ''} style="width: 28px; height: 28px; accent-color: #28a745;">
                    <label for="logout_includeIsLogout" style="color: #28a745; font-size: 16px; font-weight: bold; margin: 0; cursor: pointer;">Include isLogout parameter</label>
                </div>
                <p style="color: #aaa; font-size: 13px; margin: 10px 0 0 40px;">
                    ✓ Checked: <code style="color: #28a745;">callback?isLogout</code><br>
                    ✗ Unchecked: <code style="color: #ff6b6b;">callback</code> (no param)
                </p>
            </div>
        </div>

        <div class="card full-width">
            <h2>👥 Fast Login Accounts</h2>
            <p style="color: #888; font-size: 12px; margin-bottom: 15px;">Each account can have custom callback data. <span style="color: #28a745;">All fields below are optional.</span></p>
            <div id="accountsContainer">
                ${adminConfig.accounts.map((acc, i) => `
                <div class="account-row">
                    <div class="account-header">
                        <input type="text" class="acc-username" value="${acc.username}" placeholder="08018001">
                        <input type="text" class="acc-name" value="${acc.name}" placeholder="User Name">
                        <button type="button" onclick="this.closest('.account-row').remove()" style="background: #dc3545; padding: 8px 16px;">X</button>
                    </div>
                    <div class="account-fields">
                        <div class="field-group">
                            <label>otp <span style="color: #666;">(optional)</span></label>
                            <input type="text" class="acc-otp" value="${acc.customOtp || ''}" placeholder="auto-generate">
                        </div>
                        <div class="field-group">
                            <label>state_native <span style="color: #666;">(optional)</span></label>
                            <input type="text" class="acc-state" value="${acc.stateNative || ''}" placeholder="from request">
                        </div>
                        <div class="field-group">
                            <label>execution_type <span style="color: #666;">(optional)</span></label>
                            <input type="text" class="acc-exec" value="${acc.executionType || ''}" placeholder="login">
                        </div>
                    </div>
                    <div class="account-errors">
                        <div class="field-group">
                            <label>error_code <span style="color: #666;">(optional)</span></label>
                            <input type="text" class="acc-errcode" value="${acc.errorCode || ''}" placeholder="empty = success">
                        </div>
                        <div class="field-group">
                            <label>error_description <span style="color: #666;">(optional)</span></label>
                            <input type="text" class="acc-errdesc" value="${acc.errorDescription || ''}" placeholder="error message">
                        </div>
                    </div>
                </div>
                `).join('')}
            </div>
            <button type="button" onclick="addAccount()" style="background: #28a745;">+ Add Account</button>
        </div>

        <div class="card">
            <h2>📋 Current Config</h2>
            <div class="current-config" id="currentConfig">${JSON.stringify(adminConfig, null, 2)}</div>
        </div>
    </div>

    <div class="btn-group" style="margin-top: 20px;">
        <button onclick="saveConfig()">💾 Save Config</button>
        <button class="btn-reset" onclick="resetConfig()">🔄 Reset to Default</button>
    </div>
    <div id="status" class="status"></div>

    <script>
        function addAccount() {
            const container = document.getElementById('accountsContainer');
            const div = document.createElement('div');
            div.className = 'account-row';
            div.innerHTML = \`
                <div class="account-header">
                    <input type="text" class="acc-username" value="" placeholder="08018001">
                    <input type="text" class="acc-name" value="" placeholder="User Name">
                    <button type="button" onclick="this.closest('.account-row').remove()" style="background: #dc3545; padding: 8px 16px;">X</button>
                </div>
                <div class="account-fields">
                    <div class="field-group"><label>otp <span style="color: #666;">(optional)</span></label><input type="text" class="acc-otp" placeholder="auto-generate"></div>
                    <div class="field-group"><label>state_native <span style="color: #666;">(optional)</span></label><input type="text" class="acc-state" placeholder="from request"></div>
                    <div class="field-group"><label>execution_type <span style="color: #666;">(optional)</span></label><input type="text" class="acc-exec" placeholder="login"></div>
                </div>
                <div class="account-errors">
                    <div class="field-group"><label>error_code <span style="color: #666;">(optional)</span></label><input type="text" class="acc-errcode" value="" placeholder="empty = success"></div>
                    <div class="field-group"><label>error_description <span style="color: #666;">(optional)</span></label><input type="text" class="acc-errdesc" placeholder="error message"></div>
                </div>
            \`;
            container.appendChild(div);
        }

        function toggleAndroidMode() {
            const useAppLinks = document.getElementById('android_useAppLinks').checked;
            document.getElementById('android_urlScheme_container').style.display = useAppLinks ? 'none' : 'block';
            document.getElementById('android_appLinks_container').style.display = useAppLinks ? 'block' : 'none';
        }

        function getAccounts() {
            const accounts = [];
            document.querySelectorAll('.account-row').forEach(row => {
                const username = row.querySelector('.acc-username')?.value.trim();
                if (username) {
                    accounts.push({
                        username: username,
                        name: row.querySelector('.acc-name')?.value.trim() || 'User',
                        customOtp: row.querySelector('.acc-otp')?.value.trim() || '',
                        stateNative: row.querySelector('.acc-state')?.value.trim() || '',
                        executionType: row.querySelector('.acc-exec')?.value.trim() || '',
                        errorCode: row.querySelector('.acc-errcode')?.value.trim() || '',
                        errorDescription: row.querySelector('.acc-errdesc')?.value.trim() || ''
                    });
                }
            });
            return accounts;
        }

        async function saveConfig() {
            const config = {
                callbackUrl: {
                    ios: document.getElementById('callbackUrl_ios').value,
                    android: {
                        useAppLinks: document.getElementById('android_useAppLinks').checked,
                        urlScheme: document.getElementById('android_urlScheme').value,
                        appLinks: document.getElementById('android_appLinks').value,
                    },
                },
                logout: {
                    includeIsLogout: document.getElementById('logout_includeIsLogout').checked,
                },
                accounts: getAccounts()
            };

            try {
                const res = await fetch('/admin/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(config)
                });
                const data = await res.json();
                showStatus(data.success ? 'success' : 'error', data.message);
                document.getElementById('currentConfig').textContent = JSON.stringify(config, null, 2);
            } catch (e) {
                showStatus('error', 'Failed to save: ' + e.message);
            }
        }

        async function resetConfig() {
            if (!confirm('Reset all config to default?')) return;
            try {
                const res = await fetch('/admin/config/reset', { method: 'POST' });
                const data = await res.json();
                showStatus('success', 'Config reset! Reloading...');
                setTimeout(() => location.reload(), 1000);
            } catch (e) {
                showStatus('error', 'Failed to reset: ' + e.message);
            }
        }

        function showStatus(type, message) {
            const el = document.getElementById('status');
            el.className = 'status ' + type;
            el.textContent = message;
            setTimeout(() => el.className = 'status', 3000);
        }
    </script>
</body>
</html>`;
        return html(res, adminPage);
    }

    // ============================================
    // POST /admin/config - Update config
    // ============================================
    if (pathname === '/admin/config' && req.method === 'POST') {
        const body = await parseBody(req);
        try {
            if (body.callback) Object.assign(adminConfig.callback, body.callback);
            if (body.token) Object.assign(adminConfig.token, body.token);
            if (body.user) Object.assign(adminConfig.user, body.user);
            if (body.callbackUrl) Object.assign(adminConfig.callbackUrl, body.callbackUrl);
            if (body.logout) Object.assign(adminConfig.logout, body.logout);
            if (body.accounts) adminConfig.accounts = body.accounts;
            console.log('[ADMIN] Config updated:', JSON.stringify(adminConfig, null, 2));
            return json(res, { success: true, message: 'Config saved!', config: adminConfig });
        } catch (e) {
            return json(res, { success: false, message: e.message }, 400);
        }
    }

    // ============================================
    // POST /admin/config/reset - Reset config
    // ============================================
    if (pathname === '/admin/config/reset' && req.method === 'POST') {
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
        console.log('[ADMIN] Config reset to default');
        return json(res, { success: true, message: 'Config reset to default' });
    }

    // ============================================
    // GET /admin/config - Get current config
    // ============================================
    if (pathname === '/admin/config' && req.method === 'GET') {
        return json(res, adminConfig);
    }

    json(res, { error: 'not_found' }, 404);
});

server.listen(PORT, HOST, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════════════════╗
║                      PKCE Mock Auth Server                            ║
╠═══════════════════════════════════════════════════════════════════════╣
║  Localhost:     http://localhost:${PORT}                                 ║
║  IP Address:    http://${LOCAL_IP}:${PORT}                               ║
╠═══════════════════════════════════════════════════════════════════════╣
║  FX SSO Endpoints:                                                    ║
║    Login:       /fxsso/oauth2/login                                   ║
║    Token:       /fxsso/oauth2/token                                   ║
║    Logout:      /fxsso/logout                                         ║
╠═══════════════════════════════════════════════════════════════════════╣
║  OAuth 2.0 Endpoints:                                                 ║
║    Authorize:   /oauth/authorize                                      ║
║    Token:       /oauth/token                                          ║
╠═══════════════════════════════════════════════════════════════════════╣
║  Tools:                                                               ║
║    Admin:       /admin                                                ║
║    Callback:    /callback                                             ║
╚═══════════════════════════════════════════════════════════════════════╝
    `);

    // Auto open browser
    const openUrl = `http://localhost:${PORT}`;
    const platform = process.platform;
    const command = platform === 'darwin' ? `open ${openUrl}` :
                    platform === 'win32' ? `start ${openUrl}` :
                    `xdg-open ${openUrl}`;

    exec(command, (err) => {
        if (err) {
            console.log(`[INFO] Could not auto-open browser. Please open ${openUrl} manually.`);
        } else {
            console.log(`[INFO] Browser opened: ${openUrl}`);
        }
    });
});

/**
 * FX SSO Routes - Mobile App Authentication
 */

const { adminConfig } = require('../config');
const { authCodes, tokens, generateCode, generateToken, verifyCodeChallenge, parseBody, json, html } = require('../utils');
const { loginPage, logoutPage, logoutCallbackPage, loginSuccessPage } = require('../pages/templates');

/**
 * Get callback URL based on channel
 */
function getCallbackUrl(channel) {
    if (channel === '59') {
        const androidConfig = adminConfig.callbackUrl.android;
        return androidConfig.useAppLinks ? androidConfig.appLinks : androidConfig.urlScheme;
    } else if (channel === '58') {
        return adminConfig.callbackUrl.ios;
    }
    return adminConfig.callbackUrl.ios; // Default to iOS
}

/**
 * Handle FX SSO routes
 */
async function handleFxSsoRoutes(req, res, pathname, query) {
    // GET/POST /fxsso/oauth2/login - Login Page
    if (pathname === '/fxsso/oauth2/login' && (req.method === 'GET' || req.method === 'POST')) {
        const {
            channel,
            code_challenge,
            code_challenge_native,
            state,
            state_native,
            redirect_uri,
            client_id,
            firebase_appcheck_token
        } = query;

        const actualChallenge = code_challenge_native || code_challenge;
        const actualState = state_native || state;

        const host = req.headers.host || 'localhost:3000';
        const protocol = req.headers['x-forwarded-proto'] || 'http';
        const baseUrl = `${protocol}://${host}`;

        let defaultRedirectUri;
        if (channel === '59') {
            const androidConfig = adminConfig.callbackUrl.android;
            defaultRedirectUri = androidConfig.useAppLinks ? androidConfig.appLinks : androidConfig.urlScheme;
        } else if (channel === '58') {
            defaultRedirectUri = adminConfig.callbackUrl.ios;
        } else {
            defaultRedirectUri = `${baseUrl}/callback`;
        }

        const actualRedirectUri = redirect_uri || defaultRedirectUri;
        const actualClientId = client_id || `channel-${channel}`;

        const platform = channel === '59' ? 'Android' : channel === '58' ? 'iOS' : 'Web';
        console.log('[SSO] Platform:', platform, '(channel:', channel + ')');
        console.log('[SSO] Redirect URI:', actualRedirectUri);

        if (!actualChallenge) {
            return json(res, { error: 'invalid_request', message: 'code_challenge_native required' }, 400);
        }

        const pageHtml = loginPage({
            channel,
            actualChallenge,
            actualState,
            actualRedirectUri,
            actualClientId,
            firebase_appcheck_token,
            accounts: adminConfig.accounts
        });
        return html(res, pageHtml);
    }

    // POST /fxsso/oauth2/login/submit - Handle login
    if (pathname === '/fxsso/oauth2/login/submit' && req.method === 'POST') {
        const body = await parseBody(req);
        const {
            username, password, channel, code_challenge, state,
            redirect_uri, client_id, simulate_error
        } = body;

        console.log('[SSO] Login submit:', { username, channel });

        const accountConfig = adminConfig.accounts.find(acc => acc.username === username) || {};
        console.log('[SSO] Account config:', accountConfig.username || 'not found, using defaults');

        // Check for error simulation
        const errorCode = accountConfig.errorCode || (adminConfig.callback.simulateError ? adminConfig.callback.errorCode : '') || simulate_error || '';
        const errorDesc = accountConfig.errorDescription || adminConfig.callback.errorDescription || '';
        const hasError = (errorCode && errorCode !== '0000') || errorDesc;

        if (hasError) {
            const errorState = accountConfig.stateNative || state;
            const errorUrl = `${redirect_uri}?error_code=${errorCode}&error_description=${encodeURIComponent(errorDesc)}&state_native=${errorState}`;
            console.log(`[SSO] Simulating error: code=${errorCode}, desc=${errorDesc}`);
            res.writeHead(302, { Location: errorUrl });
            return res.end();
        }

        // Generate OTP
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

        // Callback data format (Auth0 style)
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

    // POST /fxsso/oauth2/token - Token Endpoint
    if (pathname === '/fxsso/oauth2/token' && req.method === 'POST') {
        const body = await parseBody(req);
        const {
            grant_type, code, otp, code_verifier, code_verifier_native,
            channel, redirect_uri, client_id
        } = body;

        const actualOtp = otp || code;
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
            return json(res, { error: 'invalid_grant', message: 'PKCE verification failed' }, 400);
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

    // GET /fxsso/logout - Logout Endpoint
    if (pathname === '/fxsso/logout' && req.method === 'GET') {
        const { fxsso_webtoken, which_auth, redirect_uri, channel } = query;

        let defaultRedirectUri;
        if (channel === '59') {
            const androidConfig = adminConfig.callbackUrl.android;
            defaultRedirectUri = androidConfig.useAppLinks ? androidConfig.appLinks : androidConfig.urlScheme;
        } else if (channel === '58') {
            defaultRedirectUri = adminConfig.callbackUrl.ios;
        } else {
            defaultRedirectUri = adminConfig.callbackUrl.ios;
        }
        const actualRedirectUri = redirect_uri || defaultRedirectUri;

        const platform = channel === '59' ? 'Android' : channel === '58' ? 'iOS' : 'Unknown';
        console.log('[LOGOUT] Request received - Auto redirect after 400ms');
        console.log('[LOGOUT] Platform:', platform, '(channel:', channel + ')');
        console.log('[LOGOUT] redirect_uri:', actualRedirectUri);

        // Clear tokens
        tokens.forEach((value, key) => {
            if (value.fxsso_webtoken === fxsso_webtoken) {
                tokens.delete(key);
            }
        });

        const callbackUrl = adminConfig.logout.includeIsLogout
            ? `${actualRedirectUri}?isLogout`
            : actualRedirectUri;

        console.log('[LOGOUT] Will redirect to:', callbackUrl);
        return html(res, logoutPage(callbackUrl));
    }

    // GET /fxsso/logout/callback - Logout Callback (Web testing)
    if (pathname === '/fxsso/logout/callback' && req.method === 'GET') {
        const { isLogout } = query;
        return html(res, logoutCallbackPage(isLogout));
    }

    return false; // Route not handled
}

module.exports = { handleFxSsoRoutes, getCallbackUrl };

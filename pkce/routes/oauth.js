/**
 * Standard OAuth 2.0 Routes
 */

const { adminConfig } = require('../config');
const { authCodes, tokens, generateCode, generateToken, verifyCodeChallenge, parseBody, json, html } = require('../utils');

/**
 * Handle Standard OAuth routes
 */
async function handleOAuthRoutes(req, res, pathname, query) {
    // GET /oauth/authorize - Authorization endpoint
    if (pathname === '/oauth/authorize' && req.method === 'GET') {
        const {
            response_type, client_id, redirect_uri, scope, state,
            code_challenge, code_challenge_method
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

    // POST /oauth/authorize/decision - Handle decision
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

    // POST /oauth/token - Token endpoint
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
            return json(res, { error: 'invalid_request', message: 'code_verifier required for PKCE' }, 400);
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

        tokens.set(accessToken, {
            clientId: client_id,
            createdAt: Date.now()
        });

        return json(res, {
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: 3600,
            refresh_token: refreshToken,
            scope: 'openid profile email'
        });
    }

    return false; // Route not handled
}

module.exports = { handleOAuthRoutes };

/**
 * HTML Templates for PKCE Mock Server
 */

// Login page template
function loginPage(data) {
    const { channel, actualChallenge, actualState, actualRedirectUri, actualClientId, firebase_appcheck_token, accounts } = data;

    return `
<!DOCTYPE html>
<html>
<head>
    <title>FX SSO Login</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { height: 100%; width: 100%; }
        body {
            font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            display: flex;
            flex-direction: column;
            min-height: 100vh;
            -webkit-text-size-adjust: 100%;
        }
        .header { padding: 20px 15px; text-align: center; flex-shrink: 0; }
        .logo { font-size: 48px; margin-bottom: 8px; }
        h1 { color: #fff; font-size: 24px; font-weight: 300; }
        .login-container {
            flex: 1; display: flex; flex-direction: column; justify-content: flex-start;
            padding: 20px 15px; max-width: 500px; margin: 0 auto; width: 100%; overflow-y: auto;
        }
        label { display: block; margin-bottom: 6px; font-weight: 500; color: #aaa; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; }
        input[type="text"], input[type="password"] {
            width: 100%; padding: 16px; margin-bottom: 16px; border: 2px solid #333;
            border-radius: 10px; font-size: 16px; background: rgba(255,255,255,0.1);
            color: #fff; transition: all 0.3s ease; -webkit-appearance: none;
        }
        input::placeholder { color: #666; }
        input:focus { outline: none; border-color: #00d9ff; background: rgba(255,255,255,0.15); box-shadow: 0 0 15px rgba(0,217,255,0.2); }
        button {
            width: 100%; padding: 16px; font-size: 16px; cursor: pointer; border: none;
            border-radius: 10px; background: linear-gradient(135deg, #00d9ff 0%, #0099ff 100%);
            color: #000; font-weight: 700; text-transform: uppercase; letter-spacing: 2px;
            transition: all 0.2s ease; margin-top: 8px; touch-action: manipulation;
        }
        button:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(0,217,255,0.3); }
        button:active { transform: scale(0.98); }
        .divider { text-align: center; margin: 20px 0; color: #555; position: relative; font-size: 14px; }
        .divider::before, .divider::after { content: ''; position: absolute; top: 50%; width: 35%; height: 1px; background: #333; }
        .divider::before { left: 0; }
        .divider::after { right: 0; }
        .fast-login-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; }
        .fast-btn {
            padding: 14px 8px; font-size: 13px; background: linear-gradient(135deg, #6c5ce7 0%, #a29bfe 100%);
            color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600;
            transition: all 0.2s ease; width: 100%; touch-action: manipulation;
        }
        .fast-btn:active { transform: scale(0.95); box-shadow: 0 3px 10px rgba(108,92,231,0.4); }
        .info { margin-top: 20px; padding: 15px; background: rgba(0,0,0,0.3); border-radius: 10px; font-size: 11px; color: #666; }
        .info code { background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius: 4px; font-size: 10px; color: #00d9ff; word-break: break-all; }
        .info-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; gap: 10px; }
        .info-label { color: #888; flex-shrink: 0; }
        .check { color: #2ecc71; }
        .warn { color: #f39c12; }
        .admin-btn { background: transparent; border: 2px solid #6c757d; color: #aaa; margin-top: 12px; font-size: 14px; letter-spacing: 1px; }
        .admin-btn:hover { background: rgba(108, 117, 125, 0.2); border-color: #aaa; color: #fff; transform: none; box-shadow: none; }
        @media (max-width: 400px) {
            .header { padding: 15px 10px; }
            .logo { font-size: 40px; }
            h1 { font-size: 20px; }
            .login-container { padding: 15px 12px; }
            .fast-login-grid { grid-template-columns: repeat(2, 1fr); gap: 6px; }
            .fast-btn { padding: 12px 6px; font-size: 12px; }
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
            <input type="text" name="username" placeholder="Account number" required>
            <label>Password</label>
            <input type="password" name="password" placeholder="Enter your password" required>
            <button type="submit">Sign In</button>
        </form>
        <button type="button" class="admin-btn" onclick="window.location.href = window.location.origin + '/admin'">⚙️ Admin Panel</button>
        <div class="divider">Fast Login</div>
        <div class="fast-login-grid">
            ${accounts.map(acc => `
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
            <div class="info-row"><span class="info-label">Channel</span><code>${channel || 'N/A'}</code></div>
            <div class="info-row"><span class="info-label">Challenge</span><code>${actualChallenge?.substring(0, 20)}...</code></div>
            <div class="info-row"><span class="info-label">State</span><code>${actualState?.substring(0, 15)}...</code></div>
            <div class="info-row"><span class="info-label">Firebase</span><span class="${firebase_appcheck_token ? 'check' : 'warn'}">${firebase_appcheck_token ? '✓ Verified' : '⚠ Missing'}</span></div>
        </div>
    </div>
</body>
</html>`;
}

// Logout page template
function logoutPage(callbackUrl) {
    return `
<!DOCTYPE html>
<html>
<head>
    <title>Logging out...</title>
    <style>
        body { font-family: system-ui; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); color: white; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
        .container { text-align: center; }
        .spinner { width: 50px; height: 50px; border: 4px solid rgba(255,255,255,0.2); border-top-color: #00d9ff; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 20px; }
        @keyframes spin { to { transform: rotate(360deg); } }
        h1 { font-size: 24px; margin-bottom: 10px; }
        p { color: #888; }
    </style>
</head>
<body>
    <div class="container">
        <div class="spinner"></div>
        <h1>Logging out...</h1>
        <p>Redirecting to app...</p>
    </div>
    <script>
        setTimeout(() => { window.location.href = '${callbackUrl}'; }, 400);
    </script>
</body>
</html>`;
}

// Logout callback page template
function logoutCallbackPage(isLogout) {
    return `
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
                <li>PUSH reconnect</li>
                <li>Get symbol data</li>
            </ul>
        </div>
    </div>
</body>
</html>`;
}

// Login success page template
function loginSuccessPage(data) {
    const { otp, state_native, execution_type, error_code, error_description, redirect_uri, channel, username } = data;
    const hasError = (error_code && error_code !== '0000') || error_description;

    return `
<!DOCTYPE html>
<html>
<head>
    <title>${hasError ? 'Login Error' : 'Login Successful'}</title>
    <style>
        body { font-family: system-ui; max-width: 700px; margin: 30px auto; padding: 20px; background: #1a1a2e; color: #fff; }
        .card { background: #16213e; padding: 25px; border-radius: 12px; margin-bottom: 20px; }
        h1 { color: ${hasError ? '#dc3545' : '#2ecc71'}; margin-bottom: 20px; }
        .status { display: inline-block; padding: 8px 16px; border-radius: 20px; font-weight: bold; margin-bottom: 20px; background: ${hasError ? '#dc3545' : '#2ecc71'}; color: white; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #333; }
        th { color: #888; width: 180px; }
        td { color: #00d9ff; font-family: monospace; word-break: break-all; }
        .redirect-info { background: #0f3460; padding: 15px; border-radius: 8px; margin-top: 20px; }
        .redirect-info h3 { color: #f39c12; margin-bottom: 10px; }
        code { background: #1a1a2e; padding: 4px 8px; border-radius: 4px; font-size: 12px; display: block; overflow-x: auto; }
        .countdown { font-size: 48px; text-align: center; color: #00d9ff; margin: 20px 0; }
        .btn { display: inline-block; padding: 12px 24px; background: #00d9ff; color: #000; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 15px; }
    </style>
</head>
<body>
    <div class="card">
        <h1>${hasError ? '❌ Login Error' : '✅ Login Successful'}</h1>
        <span class="status">${hasError ? 'ERROR' : 'SUCCESS'}</span>
        <table>
            <tr><th>Username</th><td>${username || 'N/A'}</td></tr>
            <tr><th>Channel</th><td>${channel} (${channel === '59' ? 'Android' : channel === '58' ? 'iOS' : 'Web'})</td></tr>
            ${hasError ? `
            <tr><th>error_code</th><td style="color: #dc3545;">${error_code || '<em>N/A</em>'}</td></tr>
            <tr><th>error_description</th><td style="color: #dc3545;">${error_description || '<em>N/A</em>'}</td></tr>
            ` : `
            <tr><th>OTP</th><td>${otp}</td></tr>
            <tr><th>execution_type</th><td>${execution_type}</td></tr>
            `}
            <tr><th>state_native</th><td>${state_native}</td></tr>
        </table>
        <div class="redirect-info">
            <h3>📱 Callback URL</h3>
            <code>${redirect_uri}</code>
            <p style="color: #888; margin-top: 10px; font-size: 13px;">Redirecting in <span id="countdown">3</span> seconds...</p>
        </div>
    </div>
    <script>
        let count = 3;
        const countdown = document.getElementById('countdown');
        const timer = setInterval(() => {
            count--;
            countdown.textContent = count;
            if (count <= 0) {
                clearInterval(timer);
                window.location.href = '${redirect_uri}';
            }
        }, 1000);
    </script>
</body>
</html>`;
}

module.exports = {
    loginPage,
    logoutPage,
    logoutCallbackPage,
    loginSuccessPage
};

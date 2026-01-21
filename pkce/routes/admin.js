/**
 * Admin Panel Routes
 */

const { adminConfig, resetAdminConfig } = require('../config');
const { parseBody, json, html } = require('../utils');

/**
 * Generate admin page HTML
 */
function adminPageHtml() {
    return `
<!DOCTYPE html>
<html>
<head>
    <title>Admin - PKCE Mock Server</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <style>
        * { box-sizing: border-box; }
        body { font-family: system-ui, -apple-system, sans-serif; max-width: 900px; margin: 0 auto; padding: 15px; background: #1a1a2e; color: #eee; }
        h1 { color: #00d9ff; border-bottom: 2px solid #00d9ff; padding-bottom: 10px; font-size: 1.5rem; }
        h2 { color: #ff6b6b; margin-top: 20px; font-size: 1.1rem; margin-bottom: 15px; }
        .card { background: #16213e; padding: 15px; border-radius: 10px; margin-bottom: 15px; }
        label { display: block; margin-bottom: 5px; color: #aaa; font-size: 13px; }
        input[type="text"], input[type="number"], textarea {
            width: 100%; padding: 12px; margin-bottom: 12px; background: #0f3460;
            border: 1px solid #444; border-radius: 8px; color: #fff; font-family: monospace; font-size: 16px;
        }
        input:focus, textarea:focus { outline: none; border-color: #00d9ff; }
        button { background: #00d9ff; color: #000; border: none; padding: 14px 24px; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 16px; }
        button:hover { background: #00b8d4; }
        .btn-reset { background: #ff6b6b; margin-left: 10px; }
        .btn-reset:hover { background: #ee5a5a; }
        .status { padding: 12px; border-radius: 8px; margin-top: 10px; display: none; }
        .status.success { background: #2ecc71; display: block; }
        .status.error { background: #e74c3c; display: block; }
        .current-config { background: #0f3460; padding: 12px; border-radius: 8px; font-family: monospace; font-size: 11px; white-space: pre-wrap; max-height: 150px; overflow: auto; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
        .full-width { grid-column: span 2; }
        .account-row { background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px; margin-bottom: 12px; }
        .account-header { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
        .account-header input { flex: 1; min-width: 100px; }
        .account-fields { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
        .account-errors { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 8px; }
        .field-group label { font-size: 11px; color: #888; margin-bottom: 3px; }
        .field-group input { margin-bottom: 0; padding: 10px; font-size: 14px; }
        @media (max-width: 768px) {
            body { padding: 10px; }
            .grid { grid-template-columns: 1fr; gap: 12px; }
            .full-width { grid-column: span 1; }
            .account-fields { grid-template-columns: 1fr; }
            .account-errors { grid-template-columns: 1fr; }
            .account-header { flex-direction: column; }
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
                        <input type="checkbox" id="android_useAppLinks" ${adminConfig.callbackUrl.android.useAppLinks ? 'checked' : ''} style="width: 22px; height: 22px; accent-color: #3ddc84;" onchange="toggleAndroidMode()">
                        <label for="android_useAppLinks" style="color: #3ddc84; font-size: 14px; margin: 0; cursor: pointer;">Use App Links (HTTPS)</label>
                    </div>
                    <p style="color: #888; font-size: 11px; margin: 0;">✗ Unchecked: URL Scheme<br>✓ Checked: App Links (https://)</p>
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
                <p style="color: #aaa; font-size: 13px; margin: 10px 0 0 40px;">✓ Checked: <code style="color: #28a745;">callback?isLogout</code><br>✗ Unchecked: <code style="color: #ff6b6b;">callback</code> (no param)</p>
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
                        <div class="field-group"><label>otp <span style="color: #666;">(optional)</span></label><input type="text" class="acc-otp" value="${acc.customOtp || ''}" placeholder="auto-generate"></div>
                        <div class="field-group"><label>state_native <span style="color: #666;">(optional)</span></label><input type="text" class="acc-state" value="${acc.stateNative || ''}" placeholder="from request"></div>
                        <div class="field-group"><label>execution_type <span style="color: #666;">(optional)</span></label><input type="text" class="acc-exec" value="${acc.executionType || ''}" placeholder="login"></div>
                    </div>
                    <div class="account-errors">
                        <div class="field-group"><label>error_code <span style="color: #666;">(optional)</span></label><input type="text" class="acc-errcode" value="${acc.errorCode || ''}" placeholder="empty = success"></div>
                        <div class="field-group"><label>error_description <span style="color: #666;">(optional)</span></label><input type="text" class="acc-errdesc" value="${acc.errorDescription || ''}" placeholder="error message"></div>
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
                    <div class="field-group"><label>otp</label><input type="text" class="acc-otp" placeholder="auto-generate"></div>
                    <div class="field-group"><label>state_native</label><input type="text" class="acc-state" placeholder="from request"></div>
                    <div class="field-group"><label>execution_type</label><input type="text" class="acc-exec" placeholder="login"></div>
                </div>
                <div class="account-errors">
                    <div class="field-group"><label>error_code</label><input type="text" class="acc-errcode" value="" placeholder="empty = success"></div>
                    <div class="field-group"><label>error_description</label><input type="text" class="acc-errdesc" placeholder="error message"></div>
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
                logout: { includeIsLogout: document.getElementById('logout_includeIsLogout').checked },
                accounts: getAccounts()
            };
            try {
                const res = await fetch('/admin/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(config) });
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
}

/**
 * Handle Admin routes
 */
async function handleAdminRoutes(req, res, pathname) {
    // GET /admin - Admin page
    if (pathname === '/admin' && req.method === 'GET') {
        return html(res, adminPageHtml());
    }

    // POST /admin/config - Update config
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

    // POST /admin/config/reset - Reset config
    if (pathname === '/admin/config/reset' && req.method === 'POST') {
        resetAdminConfig();
        console.log('[ADMIN] Config reset to default');
        return json(res, { success: true, message: 'Config reset to default' });
    }

    // GET /admin/config - Get current config
    if (pathname === '/admin/config' && req.method === 'GET') {
        return json(res, adminConfig);
    }

    return false; // Route not handled
}

module.exports = { handleAdminRoutes };

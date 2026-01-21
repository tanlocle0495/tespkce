# Change History

## 2026-01-19

### Modular Code Structure

Split `server.js` (~1550 lines) into smaller modules for easier maintenance:

**New Files**
| File | Description |
|------|-------------|
| `config.js` | Server configuration, adminConfig, resetAdminConfig() |
| `utils.js` | Helper functions: authCodes, tokens, generateCode(), generateToken(), verifyCodeChallenge(), parseBody(), json(), html() |
| `routes/fxsso.js` | FX SSO routes: login, token, logout |
| `routes/admin.js` | Admin panel routes and HTML generation |
| `routes/oauth.js` | Standard OAuth 2.0 routes |
| `pages/templates.js` | HTML templates: loginPage(), logoutPage(), etc. |

**server.js** - Now main entry point (~165 lines), imports and routes requests to modules.

---

### Separate iOS/Android Callback URL Configuration

Added per-platform callback URL settings in Admin Panel:

**adminConfig.callbackUrl structure**
```javascript
callbackUrl: {
    ios: 'kabufxappclient://callback',
    android: {
        useAppLinks: false,
        urlScheme: 'kabufxappclient://callback',
        appLinks: 'https://example.com/callback',
    },
}
```

**Platform Detection**
- Channel 58 = iOS → uses `callbackUrl.ios`
- Channel 59 = Android → uses `callbackUrl.android.urlScheme` or `callbackUrl.android.appLinks`

---

### Android App Links Toggle

Added checkbox in Admin Panel for Android to switch between URL Scheme and App Links:

**Admin Panel - Android Config**
- Unchecked: Uses Custom URL Scheme (`kabufxappclient://callback`)
- Checked: Uses App Links (`https://example.com/callback`)

---

### Error Code Logic Update

Changed error callback logic - error triggered if **either** `error_code` or `error_description` has value:

```javascript
const hasError = (errorCode && errorCode !== '0000') || errorDesc;
```

Both `error_code` and `error_description` are always returned in callback URL (even if empty).

---

### Simplified Deployment

Removed environment differentiation - same behavior for local and deployed:

**Removed**
- `NODE_ENV` environment variable
- `IS_PRODUCTION` flag
- Auto-open browser feature
- Environment display in startup banner

**Kept**
- `PORT` from environment variable (default: 3000)
- `HOST` = '0.0.0.0' (listen on all interfaces)

---

### URL Scheme Renamed

Changed URL scheme from `kcfxauth` to `kabufxappclient`:

**Before**: `kcfxauth://callback`
**After**: `kabufxappclient://callback`

Updated in: server.js, config.js, README.md, CLAUDE.md, logout.md

---

## 2026-01-14

### Admin Panel Simplified

Removed unnecessary forms from admin panel. Per-account config now handles all callback settings.

**Removed Forms**
| Form | Reason |
|------|--------|
| Callback Response | Redundant - per-account config handles otp, state_native, execution_type, error_code, error_description |
| Token Response | Not needed for current testing workflow |
| User Info | Not needed for current testing workflow |

**Current Admin Panel Structure**
- Logout Config (with prominent isLogout checkbox)
- Fast Login Accounts (per-account callback data)

**Logout Config Enhancement**
- "Include isLogout parameter" checkbox made more prominent
- Green highlighted box with larger checkbox (28x28px)
- Clear visual indication of enabled state

---

### Mobile-Responsive UI

Updated Login page and Admin panel for better mobile display:

**Login Page**
- Viewport meta tag with touch optimization
- Input font-size 16px (prevents iOS zoom)
- Fast login grid: 3 columns (2 on small screens)
- Admin button added - redirects using `window.location.origin`
- Touch-friendly buttons with tap feedback

**Admin Panel**
- Responsive grid layout
- Account fields stack vertically on mobile
- Larger touch targets for checkboxes and buttons
- Button group stacks on mobile

---

### Default error_code = 0000

Account `error_code` now defaults to `'0000'` (success) instead of empty.

---

### Multi-Account Fast Login with Custom Data

Added support for multiple test accounts with per-account custom callback data:

**Account Configuration**
| Field | Description |
|-------|-------------|
| `username` | Account username (format: 080180xx) |
| `name` | Display name |
| `customOtp` | Custom OTP (empty for auto-generate) |
| `stateNative` | Custom state_native (empty for request state) |
| `executionType` | login, register, link_account, etc. |
| `errorCode` | Error code (if set, simulates error callback) |
| `errorDescription` | Error description for error simulation |

**Usage**
- Admin panel shows expandable account rows
- Each account can have unique callback data
- Click account button in login page to fast login with that account's config
- Set `errorCode` to simulate error callback for specific account

**Default Accounts**: 08018001 - 08018005

---

### run.sh Script

Added `run.sh` script that auto-kills existing port 3000 process before starting:

```bash
./run.sh
# 1. Kills any process on port 3000
# 2. Starts server
# 3. Auto opens browser
```

---

### Auto Open Browser

Server now automatically opens browser when started:

```bash
node server.js
# Browser auto opens: http://localhost:3000
```

**Supported Platforms**
| Platform | Command |
|----------|---------|
| macOS | `open` |
| Windows | `start` |
| Linux | `xdg-open` |

---

### Admin Logout Config Added

New admin panel section to configure logout behavior:

**Admin Config - Logout Section**
| Setting | Description |
|---------|-------------|
| `includeIsLogout` | Checkbox to control `?isLogout` parameter |
| `redirectUri` | Logout callback redirect URI |

**Callback Format**
- Checkbox checked: `kabufxappclient://callback?isLogout`
- Checkbox unchecked: `kabufxappclient://callback`

**Note**: Changed from `?isLogout=true` to just `?isLogout` (no value)

**Files Updated**
| File | Description |
|------|-------------|
| `server.js` | Added logout config to adminConfig, updated admin UI |
| `CLAUDE.md` | Updated with logout config documentation |

---

## 2026-01-13

### FX SSO Logout Endpoint Added

New logout endpoints to support Auth0 SSO logout flow:

**Endpoints**
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/fxsso/logout` | GET | Auto redirect to callback with `isLogout=true` |
| `/fxsso/logout/callback` | GET | Web callback for browser testing |

**Logout URL Format**
```
https://{domain}/fxsso/logout?fxsso_webtoken={TOKEN}&which_auth={AUTH_TYPE}
```

**Query Parameters**
| Param | Description |
|-------|-------------|
| `fxsso_webtoken` | Token from Login Post-Processing (Memory) |
| `which_auth` | Auth type from Login Post-Processing (Memory) |

**Callback Response**
```
kabufxappclient://callback?isLogout
```

| Param | Description |
|-------|-------------|
| `isLogout` | Flag xác nhận logout thành công (no value, just param name) |

**Platform Callbacks**
- iOS: Custom URL Scheme → `kabufxappclient://callback?isLogout`
- Android: Custom URL Scheme → `kabufxappclient://callback?isLogout`

**Post-Logout Processing (App should do)**
1. Clear session data (PUSH sessionId, SSO raptor_session_id, fxsso_webtoken, data.sso_session_id, data.which_auth)
2. PUSH reconnect
3. Get symbol data

**Test URLs**
```bash
# Mobile (default callback: kabufxappclient://callback)
http://localhost:3000/fxsso/logout?fxsso_webtoken=test123&which_auth=auth0

# Web browser testing
http://localhost:3000/fxsso/logout?fxsso_webtoken=test123&which_auth=auth0&redirect_uri=http://localhost:3000/fxsso/logout/callback
```

**Files Added/Updated**
| File | Description |
|------|-------------|
| `logout.md` | Logout flow documentation |
| `server.js` | Added logout endpoints |
| `CLAUDE.md` | Project guidance for Claude Code |

---

## 2026-01-06 (Update 2)

### Auth0 Style Callback Format

Updated mock server to match Auth0 callback format:

**Callback Data (sau khi login thành công)**
| Param | Description |
|-------|-------------|
| `otp` | One-time password/authorization code |
| `state_native` | State parameter để verify |
| `execution_type` | Type: login, register, link_account, etc. |

**Error Callback (khi có lỗi)**
| Param | Description |
|-------|-------------|
| `error_code` | Error code |
| `error_description` | Error description |
| `state_native` | State parameter |

**Platform Callbacks**
- iOS: Custom URL Scheme → `myapp://callback?otp=xxx&state_native=xxx`
- Android: App Links → `https://myapp.com/callback?otp=xxx&state_native=xxx`

### Token Exchange

```bash
curl -X POST http://localhost:3000/fxsso/oauth2/token \
  -d "grant_type=authorization_code" \
  -d "otp=<OTP_FROM_CALLBACK>" \
  -d "code_verifier_native=<YOUR_VERIFIER>" \
  -d "channel=59"
```

---

## 2026-01-06 (Update 1)

### FX SSO Endpoints Added

- `GET /fxsso/oauth2/login` - Custom SSO login page
- `POST /fxsso/oauth2/token` - Token endpoint with custom params

Custom params supported:
- `channel`, `code_challenge_native`, `state_native`, `firebase_appcheck_token`
- `code_verifier_native`, `otp`

---

## 2026-01-06

### Files Created

| File | Description |
|------|-------------|
| `index.html` | PKCE client demo page - generate code_verifier, code_challenge, auth URL, token request |
| `server.js` | Mock OAuth server local với PKCE support |
| `README.md` | Documentation giải thích PKCE flow |

### Features Implemented

**index.html**
- Generate PKCE parameters (code_verifier 128 chars, code_challenge SHA-256)
- Build authorization URL với tất cả params cần thiết
- Generate cURL command để exchange token
- Copy to clipboard functionality
- Auto-detect authorization code từ callback URL
- PKCE flow diagram

**server.js**
- `GET /oauth/authorize` - Authorization endpoint với consent page
- `POST /oauth/authorize/decision` - Handle user approve/deny
- `POST /oauth/token` - Token endpoint với PKCE verification
- `GET /userinfo` - Protected resource endpoint
- `GET /callback` - Demo callback page hiển thị auth code
- `GET /` - Server home page với instructions
- In-memory storage cho auth codes và tokens
- CORS support
- Request logging

### Configuration

Default endpoints configured for local testing:
- Authorization: `http://localhost:3000/oauth/authorize`
- Token: `http://localhost:3000/oauth/token`
- Callback: `http://localhost:3000/callback`
- Client ID: `my-test-client`

### How to Run

```bash
# Start mock server
node server.js

# Server runs at http://localhost:3000
# Open index.html in browser to test PKCE flow
```

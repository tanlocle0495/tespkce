# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PKCE mock server for testing OAuth 2.0 and FX SSO flows for mobile app authentication. Modular Node.js server with no external dependencies.

## Commands

```bash
# Start server (auto-opens browser, kills existing port 3000 process)
./run.sh

# Or start directly
node server.js

# Kill port 3000 manually if needed
lsof -ti:3000 | xargs kill -9
```

Server: `http://localhost:3000` (listens on `0.0.0.0`)

## Architecture

### Modular Structure

```
server.js          # Entry point, HTTP server, routing
config.js          # Environment vars, adminConfig, resetAdminConfig()
utils.js           # authCodes/tokens Maps, parseBody(), json(), html(), PKCE utils
routes/
  fxsso.js         # FX SSO endpoints (login, token, logout)
  admin.js         # Admin panel endpoints
  oauth.js         # Standard OAuth 2.0 endpoints
pages/
  templates.js     # HTML page templates
```

### Key Endpoints

**FX SSO:**
- `GET/POST /fxsso/oauth2/login` - Login page with fast login buttons + Admin button
- `POST /fxsso/oauth2/login/submit` - Handle login, uses per-account config
- `POST /fxsso/oauth2/token` - Token exchange with PKCE verification
- `GET /fxsso/logout` - Auto-redirect logout (400ms delay)

**Standard OAuth 2.0:**
- `GET /oauth/authorize` - Authorization consent page
- `POST /oauth/token` - Token exchange

**Admin Panel (`/admin`):**
- Logout Config: `includeIsLogout` toggle
- Callback URL Config: iOS and Android (App Links toggle)
- Fast Login Accounts: per-account callback data

### adminConfig (config.js)

```javascript
adminConfig = {
    callback: { simulateError, errorCode, errorDescription, executionType, customOtp },
    token: { simulateError, errorCode, errorDescription, customAccessToken, customRefreshToken, expiresIn, scope },
    user: { sub, name, email, emailVerified },
    callbackUrl: {
        ios: 'kabufxappclient://callback',
        android: { useAppLinks, urlScheme, appLinks }
    },
    logout: { includeIsLogout },
    accounts: [{ username, name, customOtp, stateNative, errorCode, errorDescription, executionType }]
}
```

### In-memory Storage (utils.js)

- `authCodes` Map - Stores authorization codes with PKCE challenges
- `tokens` Map - Stores access/refresh tokens

## Key Concepts

**Channel mapping:** 59 = Android, 58 = iOS

**Mobile callbacks:** `kabufxappclient://callback` (Custom URL Scheme for both platforms)

**Android App Links:** When `useAppLinks` is true, uses `appLinks` URL instead of `urlScheme`

**Logout flow:** Auto-redirect after 400ms, callback format controlled by `adminConfig.logout.includeIsLogout`:
- `true`: `kabufxappclient://callback?isLogout`
- `false`: `kabufxappclient://callback`

**Custom SSO params:** `code_challenge_native`, `code_verifier_native`, `state_native`, `otp`, `firebase_appcheck_token`

**Fast login accounts:** Format `080180xx`, all callback fields optional

**Account callback field defaults:**
- `otp` → auto-generate
- `state_native` → from request
- `execution_type` → 'login'
- `error_code` → '0000' (success)

**UI:** Login page and Admin panel are mobile-responsive. Login page has Admin button using `window.location.origin`.

## Documentation Files

- `logout.md` - Logout flow specs and implementation details
- `HISTORY.md` - Change history with feature documentation
- `README.md` - Full API documentation with examples

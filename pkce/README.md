# PKCE Mock Auth Server

Mock OAuth 2.0 server with PKCE support for testing mobile app SSO authentication.

## Quick Start

```bash
# Local development (auto-opens browser)
./run.sh

# Or
node server.js
```

Server: `http://localhost:3000`

## Deploy / Production

```bash
# Set environment variables
PORT=8080 NODE_ENV=production node server.js
```

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Server port |
| `NODE_ENV` | development | `production` = disable auto-open browser |

**Deploy platforms:**
- Heroku: automatically reads `PORT` from env
- Render/Railway: set `PORT` and `NODE_ENV=production`
- Docker: `docker run -e PORT=8080 -e NODE_ENV=production -p 8080:8080 image`

## Mobile App Integration

To test with mobile app, replace SSO URL in app code:

**Before (Production)**
```dart
// Login
'${AppConfig.kcfxSettings.baseSSOUrl}$_auth0LoginPath'

// Logout
'${AppConfig.kcfxSettings.baseSSOUrl}$_auth0LogoutPath'
```

**After (Mock Server)**
```dart
// Login
'http://<IP_ADDRESS>:3000/fxsso$_auth0LoginPath'

// Logout
'http://<IP_ADDRESS>:3000/fxsso$_auth0LogoutPath'
```

**Example:**
```dart
// Login URL
'http://192.168.1.100:3000/fxsso/oauth2/login'

// Token URL
'http://192.168.1.100:3000/fxsso/oauth2/token'

// Logout URL
'http://192.168.1.100:3000/fxsso/logout'
```

**Get IP Address:**

Server shows IP when started:

![Server IP Address](Screenshot%202026-01-14%20at%2018.04.42.png)

Or run: `ipconfig getifaddr en0` (macOS)

**Note:** Mobile device and server must be on the same network.

## Features

- **FX SSO Endpoints** - Custom mobile SSO flow with PKCE
- **Standard OAuth 2.0** - Authorization code flow with PKCE
- **Admin Panel** - Configure mock responses, simulate errors
- **Fast Login** - Multiple test accounts with custom callback data
- **Logout Flow** - Auto-redirect logout with configurable callback
- **Mobile-Responsive** - Login and Admin pages optimized for mobile

## Endpoints

### FX SSO (Mobile App)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/fxsso/oauth2/login` | GET/POST | Login page with fast login buttons |
| `/fxsso/oauth2/login/submit` | POST | Handle login form submission |
| `/fxsso/oauth2/token` | POST | Token exchange with PKCE |
| `/fxsso/logout` | GET | SSO logout (auto-redirect) |
| `/fxsso/logout/callback` | GET | Web callback for logout testing |

### Standard OAuth 2.0

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/oauth/authorize` | GET | Authorization consent page |
| `/oauth/token` | POST | Token exchange |

### Admin

| Endpoint | Description |
|----------|-------------|
| `/admin` | Admin panel UI |
| `/admin/config` | GET/POST config |
| `/admin/config/reset` | Reset to defaults |

## FX SSO Login Flow

```bash
# 1. Open login page
http://localhost:3000/fxsso/oauth2/login?channel=59&code_challenge_native=YOUR_CHALLENGE&state_native=YOUR_STATE

# 2. After login, callback:
kabufxappclient://callback?otp=xxx&state_native=xxx&execution_type=login

# 3. Exchange token
curl -X POST http://localhost:3000/fxsso/oauth2/token \
  -d "grant_type=authorization_code" \
  -d "otp=OTP_FROM_CALLBACK" \
  -d "code_verifier_native=YOUR_VERIFIER" \
  -d "channel=59"
```

## FX SSO Logout Flow

```bash
# Logout URL (auto-redirects after 400ms)
http://localhost:3000/fxsso/logout?fxsso_webtoken=TOKEN&which_auth=auth0

# Callback:
kabufxappclient://callback?isLogout
```

## Admin Panel

Access `/admin` to configure:

- **Callback URL Config** - iOS and Android callback URLs (App Links support)
- **Logout Config** - Include isLogout parameter toggle
- **Fast Login Accounts** - Per-account custom callback data

### Fast Login Accounts

Default accounts: `08018001` - `08018005`

Each account can have optional custom callback data (all fields are optional):
| Field | Description | Default |
|-------|-------------|---------|
| `customOtp` | Fixed OTP value | auto-generate |
| `stateNative` | Custom state | from request |
| `executionType` | login, register, link_account | `login` |
| `errorCode` | Error code | `0000` (success) |
| `errorDescription` | Error message | - |

## Channel Mapping

| Channel | Platform |
|---------|----------|
| 59 | Android |
| 58 | iOS |

## Mobile Callback

Both iOS and Android use Custom URL Scheme: `kabufxappclient://callback`

You can configure Callback URL in Admin Panel.

## PKCE Flow

```
┌──────────┐                                    ┌──────────────┐
│  Client  │                                    │  Auth Server │
└────┬─────┘                                    └──────┬───────┘
     │                                                 │
     │ 1. Generate code_verifier (random string)       │
     │ 2. code_challenge = SHA256(code_verifier)       │
     │                                                 │
     │ ─────── Authorization Request ─────────────────>│
     │         + code_challenge                        │
     │         + code_challenge_method=S256            │
     │                                                 │
     │ <────── Authorization Code (OTP) ──────────────│
     │                                                 │
     │ ─────── Token Request ─────────────────────────>│
     │         + otp                                   │
     │         + code_verifier (NOT challenge!)        │
     │                                                 │
     │         Server: SHA256(code_verifier) == challenge?
     │                                                 │
     │ <────── Access Token ───────────────────────────│
     │                                                 │
```

## Files

| File | Description |
|------|-------------|
| `server.js` | Entry point, HTTP server routing |
| `config.js` | Environment config, adminConfig |
| `utils.js` | Utilities, PKCE verification, in-memory storage |
| `routes/` | Route handlers (fxsso, admin, oauth) |
| `pages/` | HTML templates |
| `run.sh` | Start script (auto-kills port 3000, starts server) |
| `index.html` | PKCE client demo tool |

## References

- [RFC 7636 - PKCE](https://datatracker.ietf.org/doc/html/rfc7636)
- [OAuth 2.0 for Browser-Based Apps](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps)

---

# PKCE Mock Auth Server (日本語)

モバイルアプリのSSO認証テスト用のPKCE対応モックOAuth 2.0サーバー。

## 必要条件

- **Node.js**: v18.0.0 以上

## サーバー起動

```bash
# Node.jsバージョン確認
node -v

# サーバー起動（ブラウザ自動起動）
./run.sh

# または直接起動
node server.js
```

サーバーURL: `http://localhost:3000`

## クイックスタート

```bash
# ローカル開発（ブラウザ自動起動）
./run.sh

# または
node server.js
```

サーバー: `http://localhost:3000`

## デプロイ / 本番環境

```bash
# 環境変数を設定
PORT=8080 NODE_ENV=production node server.js
```

| 変数 | デフォルト | 説明 |
|------|-----------|------|
| `PORT` | 3000 | サーバーポート |
| `NODE_ENV` | development | `production` = ブラウザ自動起動を無効化 |

**デプロイプラットフォーム:**
- Heroku: envから`PORT`を自動読み取り
- Render/Railway: `PORT`と`NODE_ENV=production`を設定
- Docker: `docker run -e PORT=8080 -e NODE_ENV=production -p 8080:8080 image`

## モバイルアプリ連携

モバイルアプリでテストするには、アプリコード内のSSO URLを置き換えてください：

**変更前（本番環境）**
```dart
// ログイン
'${AppConfig.kcfxSettings.baseSSOUrl}$_auth0LoginPath'

// ログアウト
'${AppConfig.kcfxSettings.baseSSOUrl}$_auth0LogoutPath'
```

**変更後（モックサーバー）**
```dart
// ログイン
'http://<IPアドレス>:3000/fxsso$_auth0LoginPath'

// ログアウト
'http://<IPアドレス>:3000/fxsso$_auth0LogoutPath'
```

**例:**
```dart
// ログインURL
'http://192.168.1.100:3000/fxsso/oauth2/login'

// トークンURL
'http://192.168.1.100:3000/fxsso/oauth2/token'

// ログアウトURL
'http://192.168.1.100:3000/fxsso/logout'
```

**IPアドレスの取得:**

サーバー起動時にIPが表示されます：

![Server IP Address](Screenshot%202026-01-14%20at%2018.04.42.png)

または実行: `ipconfig getifaddr en0` (macOS)

**注意:** モバイルデバイスとサーバーは同じネットワーク上にある必要があります。

## 機能

- **FX SSOエンドポイント** - PKCE対応のカスタムモバイルSSOフロー
- **標準OAuth 2.0** - PKCE対応の認可コードフロー
- **管理パネル** - モックレスポンスの設定、エラーシミュレーション
- **クイックログイン** - カスタムコールバックデータ付きの複数テストアカウント
- **ログアウトフロー** - 設定可能なコールバック付き自動リダイレクトログアウト
- **モバイル対応** - モバイル向けに最適化されたログインと管理ページ

## エンドポイント

### FX SSO（モバイルアプリ）

| エンドポイント | メソッド | 説明 |
|---------------|---------|------|
| `/fxsso/oauth2/login` | GET/POST | クイックログインボタン付きログインページ |
| `/fxsso/oauth2/login/submit` | POST | ログインフォーム送信処理 |
| `/fxsso/oauth2/token` | POST | PKCE対応トークン交換 |
| `/fxsso/logout` | GET | SSOログアウト（自動リダイレクト） |
| `/fxsso/logout/callback` | GET | ログアウトテスト用Webコールバック |

### 標準OAuth 2.0

| エンドポイント | メソッド | 説明 |
|---------------|---------|------|
| `/oauth/authorize` | GET | 認可同意ページ |
| `/oauth/token` | POST | トークン交換 |

### 管理

| エンドポイント | 説明 |
|---------------|------|
| `/admin` | 管理パネルUI |
| `/admin/config` | 設定のGET/POST |
| `/admin/config/reset` | デフォルトにリセット |

## FX SSOログインフロー

```bash
# 1. ログインページを開く
http://localhost:3000/fxsso/oauth2/login?channel=59&code_challenge_native=YOUR_CHALLENGE&state_native=YOUR_STATE

# 2. ログイン後、コールバック:
kabufxappclient://callback?otp=xxx&state_native=xxx&execution_type=login

# 3. トークン交換
curl -X POST http://localhost:3000/fxsso/oauth2/token \
  -d "grant_type=authorization_code" \
  -d "otp=OTP_FROM_CALLBACK" \
  -d "code_verifier_native=YOUR_VERIFIER" \
  -d "channel=59"
```

## FX SSOログアウトフロー

```bash
# ログアウトURL（400ms後に自動リダイレクト）
http://localhost:3000/fxsso/logout?fxsso_webtoken=TOKEN&which_auth=auth0

# コールバック:
kabufxappclient://callback?isLogout
```

## 管理パネル

`/admin`にアクセスして設定:

- **コールバックURL設定** - iOSとAndroidのコールバックURL（App Links対応）
- **ログアウト設定** - isLogoutパラメータの切り替え
- **クイックログインアカウント** - アカウントごとのカスタムコールバックデータ

### クイックログインアカウント

デフォルトアカウント: `08018001` - `08018005`

各アカウントにオプションのカスタムコールバックデータを設定可能（全フィールドオプション）:
| フィールド | 説明 | デフォルト |
|-----------|------|-----------|
| `customOtp` | 固定OTP値 | 自動生成 |
| `stateNative` | カスタムstate | リクエストから |
| `executionType` | login, register, link_account | `login` |
| `errorCode` | エラーコード | `0000`（成功） |
| `errorDescription` | エラーメッセージ | - |

## チャンネルマッピング

| チャンネル | プラットフォーム |
|-----------|-----------------|
| 59 | Android |
| 58 | iOS |

## モバイルコールバック

iOSとAndroid両方でカスタムURLスキームを使用: `kabufxappclient://callback`

管理パネルでコールバックURLを設定できます。

## PKCEフロー

```
┌──────────┐                                    ┌──────────────┐
│ クライアント │                                    │  認証サーバー  │
└────┬─────┘                                    └──────┬───────┘
     │                                                 │
     │ 1. code_verifierを生成（ランダム文字列）          │
     │ 2. code_challenge = SHA256(code_verifier)       │
     │                                                 │
     │ ─────── 認可リクエスト ─────────────────────────>│
     │         + code_challenge                        │
     │         + code_challenge_method=S256            │
     │                                                 │
     │ <────── 認可コード (OTP) ──────────────────────│
     │                                                 │
     │ ─────── トークンリクエスト ─────────────────────>│
     │         + otp                                   │
     │         + code_verifier (challengeではない!)     │
     │                                                 │
     │         サーバー: SHA256(code_verifier) == challenge?
     │                                                 │
     │ <────── アクセストークン ────────────────────────│
     │                                                 │
```

## ファイル

| ファイル | 説明 |
|---------|------|
| `server.js` | エントリーポイント、HTTPサーバールーティング |
| `config.js` | 環境設定、adminConfig |
| `utils.js` | ユーティリティ、PKCE検証、インメモリストレージ |
| `routes/` | ルートハンドラー（fxsso, admin, oauth） |
| `pages/` | HTMLテンプレート |
| `run.sh` | 起動スクリプト（ポート3000を自動キル、サーバー起動） |
| `index.html` | PKCEクライアントデモツール |

## 参考資料

- [RFC 7636 - PKCE](https://datatracker.ietf.org/doc/html/rfc7636)
- [OAuth 2.0 for Browser-Based Apps](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps)

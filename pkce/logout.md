# Logout Flow Documentation

## Overview / Tổng quan

Logout flow bao gồm 2 phần chính:
1. **B.Logout API** - Gọi API logout đến Raptor server
2. **Auth0 Logout** - Mở browser để logout khỏi Auth0 SSO

---

## Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           LOGOUT FLOW (Auto Redirect)                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────┐     ┌─────────────┐     ┌─────────────┐     ┌───────────────┐ │
│  │  START  │────>│ B.Logout    │────>│ Open Auth0  │────>│ Auto Callback │ │
│  │         │     │ API         │     │ Logout URL  │     │ isLogout=true │ │
│  └─────────┘     └─────────────┘     └─────────────┘     └───────┬───────┘ │
│                        │                    │                     │         │
│                        │ (ignore result)    │ (auto redirect)     ▼         │
│                        ▼                    │              ┌─────────────┐  │
│                   Continue                  │              │ Clear       │  │
│                   regardless                │              │ Session     │  │
│                   of result                 │              │ Data        │  │
│                                             │              └──────┬──────┘  │
│                                             │                     │         │
│                                             │                     ▼         │
│                                             │              ┌─────────────┐  │
│                                             │              │ PUSH        │  │
│                                             │              │ Reconnect   │  │
│                                             │              └──────┬──────┘  │
│                                             │                     │         │
│                                             │                     ▼         │
│                                             │              ┌─────────────┐  │
│                                             │              │ Get Symbol  │  │
│                                             │              │ Data        │  │
│                                             │              └─────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Note:** Logout flow is automatic - no user confirmation required. When calling the logout URL, it will automatically redirect to callback with `isLogout=true`.

---

## Step 1: Call B.Logout API

### API Specification

| Item | Content |
|------|---------|
| HOST | Raptor |
| HTTP Method | POST |
| Service | loginService |
| Method | logout |

### Request Parameters

| # | Name | Type | Source | Required | Value |
|---|------|------|--------|----------|-------|
| 1 | ipAddress | String | Memory | - | Device IP address |
| 2 | sessionId | String | Memory | ○ | Session từ khi login |
| 3 | marketDivision | String | Fixed | ○ | OTC |
| 4 | whiteLabel | String | Fixed | ○ | eスマート証券 FX |

### Note
- **API処理の正常有無に関わらず、後続処理を行う**
- Thực hiện xử lý tiếp theo **bất kể API thành công hay thất bại**

---

## Step 2: Open Auth0 Logout URL in System Browser

### System Browser Config

| Platform | Implementation | Config |
|----------|----------------|--------|
| **iOS** | ASWebAuthenticationSession | prefersEphemeralWebBrowserSession: **true** |
| **Android** | Chrome Custom Tabs | - |

### Browser Launch Error Handling

Khi khởi động browser thất bại:

| Item | Value |
|------|-------|
| Message | エラーが発生いたしました。ご迷惑をおかけし申し訳ございません。 |
| Button | 閉じる (Close) |
| Action | Đóng dialog |

### Logout URL

```
https://{domain}/fxsso/logout?fxsso_webtoken={TOKEN}&which_auth={AUTH_TYPE}
```

| Component | Value | Source |
|-----------|-------|--------|
| domain | SSO server domain | Network config |
| fxsso_webtoken | Token từ Login Post-Processing | Memory |
| which_auth | Auth type từ Login Post-Processing | Memory |

### Example URL
```
https://sso.example.com/fxsso/logout?fxsso_webtoken=abc123xyz&which_auth=auth0
```

---

## Step 3: Handle Auth0 Callback

### Callback Config

| Platform | Method | URL Scheme |
|----------|--------|------------|
| **iOS** | Custom URL Scheme | `kabufxappclient://` |
| **Android** | Custom URL Scheme | `kabufxappclient://` |

**Note:** Cả iOS và Android đều sử dụng Custom URL Scheme `kabufxappclient://` để nhận callback.

### Callback Data

| Parameter | Type | Description |
|-----------|------|-------------|
| isLogout | String | Flag xác nhận logout thành công (`"true"`) |

### Callback URL Format
```
kabufxappclient://callback?isLogout=true
```

### Platform Implementation

**iOS:**
```swift
// ASWebAuthenticationSession will capture callback with URL Scheme
// Registered in Info.plist under CFBundleURLSchemes: "kabufxappclient"
```

**Android:**
```xml
<!-- AndroidManifest.xml -->
<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="kabufxappclient" android:host="callback" />
</intent-filter>
```

---

## Step 4: Post-Logout Processing

Khi nhận được `isLogout=true` từ callback:

### 4.1 Clear Session Data

| Category | Data to Clear |
|----------|---------------|
| **PUSH** | sessionId |
| **SSO** | raptor_session_id |
| | fxsso_webtoken |
| | data.sso_session_id |
| | data.which_auth |

### 4.2 PUSH Reconnect
- Thực hiện xử lý tái kết nối PUSH
- PUSH再接続処理を行う

### 4.3 Get Symbol Data
- Gọi API lấy dữ liệu symbol/銘柄データ取得

---

## K.Logout API (Demo Trade)

API logout riêng cho Demo Trade:

| Item | Content |
|------|---------|
| HOST | BFF (BanhMi) |
| HTTP Method | POST |
| API Service | user |
| API Method | logout |

**Note:** Refer to Request Header in Network.md

---

## Mock Server Implementation

### Test URL
```
http://localhost:3000/fxsso/logout?fxsso_webtoken=test123&which_auth=auth0
```

### Test URL (Web callback for browser testing)
```
http://localhost:3000/fxsso/logout?fxsso_webtoken=test123&which_auth=auth0&redirect_uri=http://localhost:3000/fxsso/logout/callback
```

**Note:** `redirect_uri` is optional. Default: `kabufxappclient://callback`

### Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/fxsso/logout` | GET | Auto redirect to callback with `isLogout=true` |
| `/fxsso/logout/callback` | GET | Web callback để test trên browser |

### Callback Response (Mobile)
```
kabufxappclient://callback?isLogout=true
```

### Callback Response (Web Testing)
```
http://localhost:3000/fxsso/logout/callback?isLogout=true
```

---

## Summary Checklist

- [ ] Call B.Logout API (ignore result)
- [ ] Open Auth0 logout URL in system browser
- [ ] Handle browser launch error with dialog
- [ ] Receive callback with isLogout parameter
- [ ] Clear all session data (PUSH, SSO)
- [ ] Perform PUSH reconnect
- [ ] Fetch symbol data

Logout Config i want  have checkbox if check callback will have isLogout if don't check callback will not have isLogout


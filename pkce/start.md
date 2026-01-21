# How to Run

## Start Server

```bash
cd /Users/locle/Desktop/pkce
node server.js
```

## Access URLs

| URL | Description |
|-----|-------------|
| http://localhost:3000 | Server home page |
| http://localhost:3000/index.html | PKCE demo tool |
| http://192.168.1.124:3000 | Access from mobile/other devices |

## Test FX SSO Login

Params có thể gửi qua: **query string**, **body (POST)**, hoặc **headers**

### Cách 1: Query String (GET)
```
http://localhost:3000/fxsso/oauth2/login?channel=59&code_challenge_native=YOUR_CHALLENGE&state_native=YOUR_STATE&firebase_appcheck_token=TOKEN
```

### Cách 2: Body (POST)
```bash
curl -X POST http://localhost:3000/fxsso/oauth2/login \
  -d "channel=59" \
  -d "code_challenge_native=YOUR_CHALLENGE" \
  -d "state_native=YOUR_STATE" \
  -d "firebase_appcheck_token=TOKEN"
```

### Cách 3: Headers
```bash
curl http://localhost:3000/fxsso/oauth2/login \
  -H "channel: 59" \
  -H "code_challenge_native: YOUR_CHALLENGE" \
  -H "state_native: YOUR_STATE" \
  -H "x-firebase-appcheck: TOKEN"
```

### Cách 4: Mix (query + headers)
```bash
curl "http://localhost:3000/fxsso/oauth2/login?channel=59" \
  -H "code_challenge_native: YOUR_CHALLENGE" \
  -H "state_native: YOUR_STATE" \
  -H "x-firebase-appcheck: TOKEN"
```

## Quick Start

```bash
./run.sh
```
 
## Stop Server

Press `Ctrl + C` in terminal

## Troubleshooting

### Port 3000 already in use

```bash
# Kill process đang dùng port 3000
lsof -ti:3000 | xargs kill -9

# Sau đó chạy lại
node server.js
```

## Requirements

- Node.js (no dependencies required)

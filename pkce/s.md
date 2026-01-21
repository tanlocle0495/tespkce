# Deploy to Fly.io

## 1. Install Fly CLI

```bash
# macOS
brew install flyctl

# hoặc
curl -L https://fly.io/install.sh | sh
```

## 2. Login

```bash
fly auth login
```

## 3. Launch App (lần đầu)

```bash
cd /Users/locle/Desktop/pkce
fly launch
```

Khi được hỏi:
- **App name**: `pkce-mock-server` (hoặc tên khác)
- **Region**: Chọn `sin` (Singapore) hoặc gần nhất
- **Would you like to set up a Postgresql database?**: `N`
- **Would you like to set up an Upstash Redis database?**: `N`
- **Would you like to deploy now?**: `Y`

## 4. Deploy (các lần sau)

```bash
fly deploy
```

## 5. Xem logs

```bash
fly logs
```

## 6. Mở app

```bash
fly open
```

## 7. Các lệnh hữu ích

```bash
# Xem status
fly status

# Xem app info
fly info

# Restart app
fly restart

# Scale (tăng/giảm instances)
fly scale count 1

# Xem secrets/env
fly secrets list

# Set env variable
fly secrets set MY_VAR=value
```

## Lưu ý

- Fly.io sẽ tự tạo file `fly.toml` sau khi chạy `fly launch`
- App URL sẽ có dạng: `https://pkce-mock-server.fly.dev`
- Free tier: 3 shared-cpu-1x VMs với 256MB RAM
- Server đã dùng `PORT` từ environment variable nên sẽ hoạt động với Fly.io

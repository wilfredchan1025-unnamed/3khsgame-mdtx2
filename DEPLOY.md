# 《紙上兵鋒》（Ink & Pike）公開上線部署指南

要讓其他玩家透過公開網址直接**註冊帳號、登入、累積銅錢並購買外觀**，必須將專案部署至支援 **Node.js（>= 22.5）與持久化磁碟**的伺服器環境（GitHub Pages 僅支援靜態網頁，無法執行後端與 SQLite）。

---

## 一、部署方案比較

| 方案 | 優點 | 適用情境 |
| :--- | :--- | :--- |
| **All-in-One 同網域部署（最推薦）** | 前端與 `/api/*` 在同一個網址下，Safari / iPhone / 手機瀏覽器 **Cookie 完全不會被跨站擋掉**，設定最簡單。 | Render、Railway、Fly.io、自架 VPS（Docker） |
| **GitHub Pages + 獨立後端（CORS）** | 保留原本 `*.github.io` 靜態網址，僅把 API 指向雲端後端。 | 已有 GitHub Pages 網域、需額外設定 `CORS_ORIGIN` 與 `SANGUO_API_BASE` |

---

## 二、All-in-One 推薦部署步驟

### 前置準備：推上 GitHub
```bash
git add -A
git commit -m "feat: add server-authoritative backend and deployment config"
git push origin main
```

### 選項 A：Railway / Fly.io（原生支援持久化 Volume保存資料庫）
1. 登入 **Railway** 或 **Fly.io**，選擇從你的 GitHub Repository 部署（會自動偵測專案內的 `Dockerfile`）。
2. 在平台後台新增一個持久化磁碟（Volume），掛載路徑設為 **`/data`**。
3. 確認環境變數設定如下（`Dockerfile` 已預填預設值）：
   - `DB_PATH=/data/sanguo.sqlite`
   - `TRUST_PROXY=true`
4. 部署完成後打開平台產生的 `https://...` 公開網址，點右上角 **「登入 / 雲端」** 即可註冊！

### 選項 B：Render 免費方案 + Turso 免費永久資料庫（最推薦・零月費）
1. 登入 **Turso**（https://app.turso.tech ，免信用卡），建立資料庫（例如 `inkandpike`），取得 `TURSO_DATABASE_URL` 與 `TURSO_AUTH_TOKEN`。
2. 登入 Render → **New +** → **Blueprint**，連結你的 GitHub 儲存庫（會自動讀取 `render.yaml`）。
3. 在 Render 服務的 **Environment** 分頁填入環境變數：
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
4. 重新部署後開啟 `/api/health`，若看到 `"db":"turso"` 即代表玩家帳號與銅錢已永久儲存於 Turso 雲端（Render 免費方案休眠喚醒也不會重置）！
5. 本機也可直接管理線上 Turso 資料庫：
   ```bash
   TURSO_DATABASE_URL="libsql://..." TURSO_AUTH_TOKEN="..." npm run admin -- list
   ```

### 選項 C：自架 VPS / Docker 主機
```bash
docker build -t inkandpike .
docker run -d --name inkandpike \
  -p 3000:3000 \
  -v sanguo_data:/data \
  --restart unless-stopped \
  inkandpike
```
搭配 Nginx / Caddy 加上 HTTPS 憑證後，反向代理至 `http://127.0.0.1:3000` 即可。

---

## 三、進階：保留 GitHub Pages 前端 + 獨立後端（CORS 模式）
1. 先依上方步驟將後端部署至雲端並取得網址（例如 `https://sanguo-api.onrender.com`）。
2. 在雲端後台設定環境變數：
   - `CORS_ORIGIN=https://你的帳號.github.io`（多個來源可用逗號分隔）
   - `TRUST_PROXY=true`
   - `COOKIE_SECURE=true`
3. 在 `index.html` 的 `<script defer src="js/api.js"></script>` 之前加入：
   ```html
   <script>window.SANGUO_API_BASE = 'https://sanguo-api.onrender.com';</script>
   ```
   > ⚠️ **提醒**：Safari 與部分手機瀏覽器預設會封鎖跨網域第三方 Cookie（`SameSite=None`），若發現手機登入後無法保持登入狀態，請改用**「All-in-One 同網域部署」**。

---

## 四、上線後管理員常用指令
部署至雲端後，在平台的 **Shell / Console**（或 `docker exec -it inkandpike sh`）中可直接執行管理員指令：

```bash
# 列出所有已註冊玩家與銅錢統計
npm run admin -- list

# 掃描異常帳號（帳本不符／超出理論上限／異常外觀）
npm run admin -- audit

# 調整指定帳號的銅錢餘額
npm run admin -- reset-wallet 帳號名稱 5000

# 全服玩家發放免費銅錢（同活動代碼不重複發放）
npm run admin -- grant-all 100 opening_gift

# 一鍵沒收作弊帳號銅錢、撤銷商店外觀並強制踢下線
npm run admin -- clawback 作弊帳號名稱
```

---

## 五、公開上線前安全檢查清單
- [ ] **更換開發者模式口令**：在瀏覽器 Console 執行 `Sanguo.DevMod.hashPasscode('你的強密碼')`，將輸出的雜湊值替換 [js/devmod.js](js/devmod.js) 內的 `PASSCODE_HASH`，並刪除該行預設口令註解。
- [ ] **確認 `/data` 持久磁碟已掛載**：確保 `DB_PATH=/data/sanguo.sqlite` 指向持久化 Volume，否則容器重啟時資料會遺失。
- [ ] **確認使用 HTTPS**：正式上線務必透過 HTTPS 提供服務，確保登入 Session Cookie 自動啟用 `Secure` 旗標防竊聽。

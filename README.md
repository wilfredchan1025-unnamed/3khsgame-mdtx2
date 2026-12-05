# 三國·謀定天下 (Three Kingdoms: Strategize the Realm)

A 1v1 Three Kingdoms strategy card game and Roguelike Northern Expedition built with vanilla HTML5, CSS3, and JavaScript — playable both as a zero-backend static web app (GitHub Pages) and with a lightweight Node.js (`>=22.5.0`) server-authoritative backend (SQLite / Turso libSQL).

- **Live Demo (Static):** https://wilfredchan1025-unnamed.github.io/3khsgame-mdtx2/
- **Current Version:** `v4.1` (`package.json`: `4.0.0`)
- **Cloud Deployment Guide:** [DEPLOY.md](DEPLOY.md)

---

## 遊戲特色 / Key Features

- **116 張可構築卡牌（76 張基礎卡 / 40 張擴充卡，另含 2 張衍生卡）：**涵蓋 **蜀、魏、吳、群** 四大勢力與中立牌，支援主副勢力混搭（副勢力最多 10 張且費用 ≤ 4）與「純基礎卡 AI 對戰模式」。
- **五格戰場與深度戰術機制：**包含相鄰護衛、換位、貫穿、臨時護甲、灼燒、中毒、依國力動態調整手牌上限（8 / 6 / 4），以及平滑糧草成長曲線（`1→2→3→4→5→5→6→6→7→7→8`）與儲備糧倉（上限 3）調度。
- **北伐／討伐 Roguelike 模式：**
  - **雙路線難度：**討伐模式（5 層，含 1 次「軍令重整」容錯）與北伐模式（7 層，硬核單命制）。
  - **12+6 主題軍包開局：**選擇勢力後從 3 組主題軍包挑 1 組，自動構築與驗證 18 張初始牌組曲線。
  - **雙岔行軍與軍需行腳商：**每層戰後提供強化鍛造卡三選一（5 種鍛造詞條）、下一關軍情預覽、雙岔路線抉擇，以及含 14 張刪卡下限防呆的行腳商隊。
  - **12 款三國軍印與 7 層 Boss 天命：**採 `mulberry32` 種子偽隨機、防 S/L 斷點存檔與 `O(1)` 預編譯快取（`G.campaignCache`），軍印效果與 Boss 天命全面接入實戰引擎，不影響既有 1v1 平衡。
- **軍需藏寶閣與權威伺服器經濟系統：**支援訪客／註冊帳號、不可篡改銅錢帳本、每日軍餉與每日八折精選、外觀商店（水墨卡背、武將邊框、戰場桌布、稱號），以及離線模式 `localStorage` 本地存檔（含匯出／匯入存檔代碼）。
- **PixelFX 戰鬥特效與雕版雙主題（v4.1）：**整合實時逐幀光柵化 PixelFX 特效系統（`js/pixelfx-bundle.js` + `js/vfx.js`）、Web Audio 音效合成、分類棄牌堆檢視、對局快捷表情／嘴砲互動（`BATTLE_COMMS`），以及「深墨夜戰 / 宣紙水墨」三國雕版純色雙主題。
- **多模式對戰：**支援 4 段難度 AI 對戰、本機雙人熱座、連線對戰（Room Code）與互動新手演武場。

---

## 快速開始 / Quick Start

### 線上遊玩（GitHub Pages）

直接開啟專案的 [GitHub Pages 網址](https://wilfredchan1025-unnamed.github.io/3khsgame-mdtx2/) 即可在桌機或手機瀏覽器遊玩，無須安裝或註冊帳號（離線模式將存檔保存於瀏覽器 `localStorage`）。

### 本機執行（Local Development）

#### 方式 A：完整全端模式（推薦，支援帳號系統、銅錢與藏寶閣）

需要 **Node.js `>= 22.5.0`**（內建 `node:sqlite`，無須額外安裝 npm 套件）：

```bash
git clone https://github.com/wilfredchan1025-unnamed/3khsgame-mdtx2.git
cd 3khsgame-mdtx2
npm start
```

啟動後於瀏覽器開啟 `http://127.0.0.1:3000` 即可遊玩。

常用管理與測試指令：

```bash
# 執行後端整合與防作弊測試
npm run test:backend

# 查看已註冊玩家與銅錢帳本統計
npm run admin -- list
```

#### 方式 B：純靜態前端模式（無須 Node.js）

```bash
git clone https://github.com/wilfredchan1025-unnamed/3khsgame-mdtx2.git
cd 3khsgame-mdtx2
python3 -m http.server 8080
```

接著在瀏覽器開啟 `http://localhost:8080` 即可開始。

### 雲端部署 / Cloud Deployment

本專案內建 `Dockerfile` 與 `render.yaml`（支援本地 SQLite Volume 或免費 **Turso libSQL** 永久雲端資料庫），完整部署步驟與環境變數說明請參閱 [DEPLOY.md](DEPLOY.md)。

---

## 專案結構 / Project Structure

```text
.
├── index.html              # 主入口與模組載入順序
├── package.json            # Node.js 啟動、管理與測試腳本
├── Dockerfile              # Docker 容器化部署設定
├── render.yaml             # Render Blueprint 一鍵部署設定
├── DEPLOY.md               # 公開上線與 Turso / Docker 部署指南
├── css/
│   ├── styles.css          # 深／淺雙主題與三國雕版純色樣式（零漸層）
│   └── vfx.css             # 戰鬥與技能視覺特效樣式
├── assets/                 # 大廳、戰場桌布、卡背與武將邊框美術素材
├── js/
│   ├── constants.js        # 勢力、糧草上限、棄牌分類與對戰互動常數
│   ├── sound.js            # Web Audio 音效合成
│   ├── cards.js            # 116+2 張卡牌資料、推薦牌組與自訂牌組管理
│   ├── stats.js            # 單局戰報高光（MVP、單回合最高傷、逆轉）
│   ├── api.js              # 後端 API 客戶端與離線降級橋接
│   ├── profile.js          # 成就圖鑑、外觀藏館與 localStorage 匯出／匯入
│   ├── shop.js             # 軍需藏寶閣商品目錄與每日精選折扣
│   ├── campaign.js         # 北伐／討伐 Roguelike 狀態機、軍印、鍛造與行腳商
│   ├── pixelfx-bundle.js   # PixelFX 逐幀光柵化特效核心
│   ├── vfx.js              # PixelFX 戰鬥視覺特效、技能橫幅與傷害動畫
│   ├── engine.js           # 1v1 核心對戰引擎、軍印與 Boss 天命實戰掛點
│   ├── ai.js               # AI 搜尋與決策模組
│   ├── tutorial.js         # 互動新手演武場
│   ├── ui.js               # 大廳、組牌工坊、對戰畫面、藏寶閣與北伐 UI
│   ├── devmod.js           # 開發者除錯面板（本機自動啟用／公開環境口令鎖）
│   └── simulate.js         # 雙勢力對局模擬腳本
└── server/
    ├── index.js            # HTTP 靜態服務與 REST API 路由
    ├── config.js           # 環境變數、商店目錄、成就與獎勵常數
    ├── db.js               # SQLite (node:sqlite) 與 Turso HTTP v2 雙引擎適配
    ├── auth.js             # 密碼雜湊、Session Cookie 與訪客／帳號升級
    ├── economy.js          # 伺服器權威銅錢發放、防瞬刷、防雙花與商店購買
    ├── admin.js            # CLI 帳號稽核、餘額調整與全服發獎工具
    └── test/
        └── backend.test.js # 後端 API、並發防刷與雲端設定自動化測試
```

---

## 版本紀錄 / Changelog

- **v4.1：**
  - 整合 `PixelFX` 實時逐幀光柵化戰鬥特效（`js/pixelfx-bundle.js`、`js/vfx.js`），區分普攻斬擊、破甲重斬、直擊國力、護盾、灼燒、中毒與回復動畫。
  - 新增對戰互動表情／三國嘴砲／現代吐槽氣泡（`BATTLE_COMMS`）與分類棄牌堆檢視（`DISCARD_CATEGORIES`）。
  - 新增 Node.js 伺服器權威後端（`server/`）、帳號／銅錢帳本、軍需藏寶閣（`js/shop.js`）、開發者面板（`js/devmod.js`），以及 `Dockerfile`、`render.yaml` 與 Turso libSQL 雲端資料庫支援。
- **v4.0 Phase 2–3：**12 款三國軍印快取效果、5 種鍛造詞條與 7 層 Boss 天命全面接入 `js/engine.js` 實戰引擎；實作軍需藏寶閣與銅錢經濟系統。
- **v4.0 Phase 1：**新增 `js/campaign.js` 北伐／討伐核心骨架（5/7 層路線、12+6 主題軍包、雙岔抉擇、行腳商與防 S/L 存檔）；全面清除 `styles.css` 與 `js/ui.js` 中的漸層，改採三國雕版古籍純色礦物色票系統。
- **v3.8.1：**分離敵方 AI 卡背與玩家裝備卡背、修正諸葛亮【八陣】選項提示、補齊淺色主題成就藏館高對比樣式，並將臨時護甲與卡池 FAQ 歸位至規則說明彈窗。
- **v3.8：**擴充至 116 張可構築卡牌（新增黃月英、龐統、甄姬、荀彧、孫尚香、魯肅、何太后、張繡、李儒）、重製蜀漢 5 名核心武將、新增呂布【無謀】，並將糧草曲線微調為 `1→2→3→4→5→5→6→6→7→7→8`。
- **v3.5–v3.7：**實作結算戰報高光回顧、成就圖鑑與外觀藏館、互動新手教學與純基礎卡 AI 模式。

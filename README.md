三國·謀定天下 (Three Kingdoms: Strategize the Realm)
A pure front-end 1v1 Three Kingdoms strategy card game and Roguelike Northern Expedition built with vanilla HTML, CSS, and JavaScript — designed for zero-backend deployment on GitHub Pages.

Live Demo: https://wilfredchan1025-unnamed.github.io/3khsgame-mdtx2/
Current Version: v4.0 Phase 1
遊戲特色 / Key Features
**116 張可構築卡牌（76 張基礎卡 / 40 張擴充卡）：**涵蓋 蜀、魏、吳、群 四大勢力，支援主副勢力混搭（副勢力限 ≤ 4 費）與「純基礎卡 AI 對戰模式」。
**五格戰場與深度戰術機制：**包含相鄰護衛、換位、貫穿、臨時護甲、灼燒、中毒，以及平滑糧草成長曲線（1→2→3→4→5→5→6→6→7→7→8）與儲備糧倉調度。
v4.0 北伐／討伐 Roguelike 模式（Phase 1）：
**雙路線難度：**討伐模式（5 層，含 1 次「軍令重整」容錯）與北伐模式（7 層，硬核單命制）。
**12+6 主題軍包開局：**選擇勢力後從 3 組主題軍包挑 1 組，自動驗證 18 張初始牌組曲線。
**雙岔行軍與軍需行腳商：**每層戰後提供強化鍛造卡三選一、下一關軍情預覽、雙岔路線抉擇，以及含 14 張刪卡下限防呆的行腳商隊。
**12 款三國軍印與防 S/L 斷點存檔：**採 mulberry32 種子偽隨機與 O(1) 預編譯快取（G.campaignCache），不影響既有的 1v1 平衡。
**成就圖鑑、外觀藏館與雕版雙主題：**支援 localStorage 本地存檔（含匯出／匯入存檔代碼）、水墨卡背與武將邊框換裝，以及「深墨夜戰 / 宣紙水墨」三國雕版純色雙主題。
**多模式對戰：**支援 4 段難度 AI 對戰、本機雙人熱座、連線對戰與 2 分鐘互動新手教學。
快速開始 / Quick Start
線上遊玩（GitHub Pages）
直接開啟專案的 GitHub Pages 網址即可在桌機或手機瀏覽器遊玩，無須安裝或註冊帳號。
本機執行（Local Development）
本專案為純靜態前端，無須建置工具或後端伺服器：

git clone https://github.com/wilfredchan1025-unnamed/3khsgame-mdtx2.git
cd 3khsgame-mdtx2
# 使用任意靜態伺服器啟動（例如 Python）
python3 -m http.server 8080

接著在瀏覽器開啟 http://localhost:8080 即可開始。
專案結構 / Project Structure
.
├── index.html          # 主入口與模組載入順序
└── css/
    ├── styles.css      # 深／淺雙主題與三國雕版純色樣式（零漸層）
    ├── vfx.css         # 戰鬥與技能視覺特效
├── assets/             # 大廳與戰場背景素材
└── js/
    ├── constants.js    # 勢力、糧草上限與基礎常數
    ├── sound.js        # Web Audio 音效合成
    ├── cards.js        # 116 張卡牌資料、推薦牌組與自訂牌組管理
    ├── stats.js        # 單局戰報高光（MVP、單回合最高傷、逆轉）
    ├── profile.js      # 成就圖鑑、外觀藏館與 localStorage 匯出／匯入
    ├── campaign.js     # v4.0 北伐／討伐 Roguelike 狀態機、軍印與行腳商
    ├── vfx.js          # 技能橫幅與傷害動畫
    ├── engine.js       # 1v1 核心對戰引擎與北伐低侵入掛點
    ├── ai.js           # AI 搜尋與決策模組
    ├── tutorial.js     # 互動新手演武場
    └── ui.js           # 大廳、組牌工坊、對戰畫面、成就與北伐 UI
版本紀錄 / Changelog
**v4.0 Phase 1：**新增 js/campaign.js 北伐／討伐核心骨架（5/7 層路線、12+6 主題軍包、雙岔抉擇、行腳商與防 S/L 存檔）；全面清除 styles.css 與 js/ui.js 中的 CSS/Tailwind 漸層，改採三國雕版古籍純色礦物色票系統。
**v3.8.1：**分離敵方 AI 卡背與玩家裝備卡背、修正諸葛亮【八陣】選項提示、補齊淺色主題成就藏館高對比樣式，並將臨時護甲與卡池 FAQ 歸位至規則說明彈窗。
**v3.8：**擴充至 116 張卡（新增黃月英、龐統、甄姬、荀彧、孫尚香、魯肅、何太后、張繡、李儒）、重製蜀漢 5 名核心武將、新增呂布【無謀】，並將糧草曲線微調為 1→2→3→4→5→5→6→6→7→7→8（600 場雙勢力模擬驗證均衡）。
**v3.5–v3.7：**實作結算戰報高光回顧、成就圖鑑與外觀藏館、互動新手教學與純基礎卡 AI 模式。
開發路線圖 / Roadmap
**v4.0 Phase 1：**去漸層雕版視覺升級＋北伐核心流程、軍包、雙岔路線與行腳商骨架
**v4.0 Phase 2：**12 款三國軍印快取效果、5 種鍛造詞條與 7 層 Boss 天命全面接入實戰引擎與 AI
**v4.0 Phase 3：**局外藏寶閣（js/shop.js）銅錢經濟連動、天命 1–5 階昇階難度與 600 場 1v1 零回歸測試

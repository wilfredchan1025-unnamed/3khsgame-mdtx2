(function (global) {
  'use strict';

  const Sanguo = global.Sanguo = global.Sanguo || {};

  const SHOP_CATALOG = [
    // 稱號 (2)
    { id: 'shop_title_strategist', category: 'TITLE', cosmeticId: '國士無雙', name: '稱號：國士無雙', desc: '於個人檔案與戰績頁顯示專屬稱號印記。', rarity: 'COMMON', price: 150, previewClass: 'shop-prev-title-gold', dailyEligible: false },
    { id: 'shop_title_unrivaled', category: 'TITLE', cosmeticId: '無雙猛將', name: '稱號：無雙猛將', desc: '彰顯萬軍叢中取敵首級的猛將威名。', rarity: 'COMMON', price: 150, previewClass: 'shop-prev-title-crimson', dailyEligible: false },

    // 水墨卡背 (4)
    { id: 'shop_cb_shu_jade', category: 'CARD_BACK', cosmeticId: 'shop_shu_jade', name: '蜀漢青龍竹簡', desc: '青竹底色配赤漢金印，溫潤沉穩。', rarity: 'RARE', price: 300, previewClass: 'shop-prev-cb-shu', dailyEligible: true },
    { id: 'shop_cb_wei_azure', category: 'CARD_BACK', cosmeticId: 'shop_wei_azure', name: '魏武玄鐵虎符', desc: '玄墨靛藍底面壓印銅金虎符紋。', rarity: 'RARE', price: 300, previewClass: 'shop-prev-cb-wei', dailyEligible: true },
    { id: 'shop_cb_wu_vermilion', category: 'CARD_BACK', cosmeticId: 'shop_wu_vermilion', name: '東吳赤焰樓船', desc: '江東碧波與赤壁硃砂火紋交織。', rarity: 'RARE', price: 300, previewClass: 'shop-prev-cb-wu', dailyEligible: true },
    { id: 'shop_cb_qun_crimson', category: 'CARD_BACK', cosmeticId: 'shop_qun_crimson', name: '群雄朱砂戰旗', desc: '玄黑壓底配赤金戰旗紋章。', rarity: 'RARE', price: 300, previewClass: 'shop-prev-cb-qun', dailyEligible: true },

    // 武將邊框 (3)
    { id: 'shop_frame_bronze', category: 'UNIT_FRAME', cosmeticId: 'shop_bronze', name: '青銅饕餮紋框', desc: '古樸青銅雙線雕版戰場武將框。', rarity: 'RARE', price: 350, previewClass: 'shop-prev-frame-bronze', dailyEligible: true },
    { id: 'shop_frame_gilded', category: 'UNIT_FRAME', cosmeticId: 'shop_gilded', name: '鎏金玉璽流光框', desc: '厚重泥金雕框配四角回紋印記。', rarity: 'EPIC', price: 500, previewClass: 'shop-prev-frame-gilded', dailyEligible: true },
    { id: 'shop_frame_ink_dragon', category: 'UNIT_FRAME', cosmeticId: 'shop_ink_dragon', name: '墨龍盤雲典藏框', desc: '黑金雙框壓印，盡顯主帥威儀。', rarity: 'LEGENDARY', price: 750, previewClass: 'shop-prev-frame-dragon', dailyEligible: true },

    // 戰場桌布 (3)
    { id: 'shop_board_bamboo', category: 'BOARD_SKIN', cosmeticId: 'bamboo_desk', name: '隆中竹簡案几', desc: '戰場桌面轉為沉靜松煙青竹色調。', rarity: 'EPIC', price: 450, previewClass: 'shop-prev-board-bamboo', dailyEligible: true },
    { id: 'shop_board_redcliff', category: 'BOARD_SKIN', cosmeticId: 'redcliff_night', name: '赤壁夜火江面', desc: '戰場轉為深褐赤焰夜戰氛圍。', rarity: 'EPIC', price: 550, previewClass: 'shop-prev-board-redcliff', dailyEligible: true },
    { id: 'shop_board_luoyang', category: 'BOARD_SKIN', cosmeticId: 'luoyang_palace', name: '洛陽皇城金殿', desc: '典藏暗金宮殿案台與赤紅邊飾。', rarity: 'LEGENDARY', price: 800, previewClass: 'shop-prev-board-luoyang', dailyEligible: true }
  ];

  function getTodayKey() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function isOwned(prof, item) {
    if (!prof || !prof.cosmetics || !item) return false;
    if (item.category === 'CARD_BACK') return (prof.cosmetics.unlockedCardBacks || []).includes(item.cosmeticId);
    if (item.category === 'UNIT_FRAME') return (prof.cosmetics.unlockedFrames || []).includes(item.cosmeticId);
    if (item.category === 'BOARD_SKIN') return (prof.cosmetics.unlockedBoardSkins || []).includes(item.cosmeticId);
    if (item.category === 'TITLE') return (prof.cosmetics.unlockedTitles || []).includes(item.cosmeticId);
    return false;
  }

  function isEquipped(prof, item) {
    if (!prof || !prof.cosmetics || !item) return false;
    if (item.category === 'CARD_BACK') return prof.cosmetics.equippedCardBack === item.cosmeticId;
    if (item.category === 'UNIT_FRAME') return prof.cosmetics.equippedFrame === item.cosmeticId;
    if (item.category === 'BOARD_SKIN') return prof.cosmetics.equippedBoardSkin === item.cosmeticId;
    if (item.category === 'TITLE') return prof.cosmetics.equippedTitle === item.cosmeticId;
    return false;
  }

  function getDailyDeal(prof) {
    const today = getTodayKey();
    const eligible = SHOP_CATALOG.filter(item => item.dailyEligible && !isOwned(prof, item));
    if (eligible.length === 0) return null;
    const idx = hashStr(today) % eligible.length;
    const item = eligible[idx];
    return {
      date: today,
      item,
      discount: 0.8,
      salePrice: Math.round(item.price * 0.8)
    };
  }

  function getItemPrice(prof, item) {
    const deal = getDailyDeal(prof);
    if (deal && deal.item.id === item.id) return deal.salePrice;
    return item.price;
  }

  function buyItem(itemId) {
    const Profile = Sanguo.Profile;
    if (!Profile) return { ok: false, msg: '個人檔案模組未載入' };
    const item = SHOP_CATALOG.find(x => x.id === itemId);
    if (!item) return { ok: false, msg: '找不到該商品' };
    const prof = Profile.load();
    if (isOwned(prof, item)) return { ok: false, msg: '已擁有此外觀' };
    const finalPrice = getItemPrice(prof, item);
    if ((prof.wallet.coins || 0) < finalPrice) {
      return { ok: false, msg: `銅錢不足（需要 ${finalPrice} 銅錢）` };
    }

    prof.wallet.coins -= finalPrice;
    prof.wallet.totalSpent = (prof.wallet.totalSpent || 0) + finalPrice;

    if (item.category === 'CARD_BACK' && !prof.cosmetics.unlockedCardBacks.includes(item.cosmeticId)) {
      prof.cosmetics.unlockedCardBacks.push(item.cosmeticId);
    } else if (item.category === 'UNIT_FRAME' && !prof.cosmetics.unlockedFrames.includes(item.cosmeticId)) {
      prof.cosmetics.unlockedFrames.push(item.cosmeticId);
    } else if (item.category === 'BOARD_SKIN' && !prof.cosmetics.unlockedBoardSkins.includes(item.cosmeticId)) {
      prof.cosmetics.unlockedBoardSkins.push(item.cosmeticId);
    } else if (item.category === 'TITLE' && !prof.cosmetics.unlockedTitles.includes(item.cosmeticId)) {
      prof.cosmetics.unlockedTitles.push(item.cosmeticId);
    }

    prof.shop = prof.shop || { purchasedLog: [] };
    if (!Array.isArray(prof.shop.purchasedLog)) prof.shop.purchasedLog = [];
    prof.shop.purchasedLog.push({ itemId: item.id, pricePaid: finalPrice, at: Date.now() });

    Profile.save(prof);
    return { ok: true, item, pricePaid: finalPrice, coinsLeft: prof.wallet.coins };
  }

  function equipItem(itemId) {
    const Profile = Sanguo.Profile;
    if (!Profile) return { ok: false, msg: '個人檔案模組未載入' };
    const item = SHOP_CATALOG.find(x => x.id === itemId);
    if (!item) return { ok: false, msg: '找不到該外觀' };
    const prof = Profile.load();
    if (!isOwned(prof, item)) return { ok: false, msg: '尚未擁有此外觀' };

    if (item.category === 'CARD_BACK') Profile.equipCardBack(item.cosmeticId);
    else if (item.category === 'UNIT_FRAME') Profile.equipFrame(item.cosmeticId);
    else if (item.category === 'BOARD_SKIN') Profile.equipBoardSkin(item.cosmeticId);
    else if (item.category === 'TITLE') Profile.equipTitle(item.cosmeticId);
    return { ok: true, item };
  }

  Sanguo.Shop = {
    SHOP_CATALOG,
    isOwned,
    isEquipped,
    getDailyDeal,
    getItemPrice,
    buyItem,
    equipItem
  };
})(typeof window !== 'undefined' ? window : globalThis);

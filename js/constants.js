(function (global) {
  'use strict';

  const FACTIONS = {
    SHU: {
      id: 'SHU', name: '蜀', title: '蜀・漢室精銳',
      color: '#991b1b', accent: '#c9a24b',
      badgeBg: 'faction-seal-SHU',
      ring: 'faction-seal-SHU',
      desc: '赤血忠義，擅長破甲突襲、連擊斬殺與相鄰協戰'
    },
    WEI: {
      id: 'WEI', name: '魏', title: '魏・霸府權謀',
      color: '#1e3a8a', accent: '#7fa6bf',
      badgeBg: 'faction-seal-WEI',
      ring: 'faction-seal-WEI',
      desc: '深謀遠慮，擅長護衛護甲、窺探手牌與斷糧權謀'
    },
    WU: {
      id: 'WU', name: '吳', title: '吳・江東水師',
      color: '#166534', accent: '#4cc38a',
      badgeBg: 'faction-seal-WU',
      ring: 'faction-seal-WU',
      desc: '碧水長江，擅長火攻灼燒、制衡調度與謀略連動'
    },
    QUN: {
      id: 'QUN', name: '群', title: '群・天下群雄',
      color: '#6b21a8', accent: '#c9a24b',
      badgeBg: 'faction-seal-QUN',
      ring: 'faction-seal-QUN',
      desc: '豪強並起，擅長高攻爆發、完殺壓制與破盾伏擊'
    },
    NEU: {
      id: 'NEU', name: '中立', title: '中立',
      color: '#475569', accent: '#8a847a',
      badgeBg: 'faction-seal-NEU',
      ring: 'faction-seal-NEU',
      desc: '任何主陣營卡組皆可攜帶'
    }
  };

  const FACTION_LIST = ['SHU', 'WEI', 'WU', 'QUN'];
  const BOARD_SIZE = 5;
  const SLOT_NAMES = ['1號位・左翼', '2號位・左輔', '3號位・中軍', '4號位・右輔', '5號位・右翼'];
  const MAX_HAND_SIZE = 8;
  const MAX_FOOD_CAP = 8;
  const MAX_EXPANDED_FOOD_CAP = 10;
  const MAX_RESERVE_FOOD = 3;
  const MAX_SUB_FACTION_CARDS = 10;
  const SUB_FACTION_MAX_COST = 4;
  const INITIAL_HP = 30;
  const INITIAL_HP_1V1 = 25;
  const DEFENSE_LINE_1V1 = 15;
  const DEFENSE_LINE_CAMPAIGN = 20;
  const DECK_SIZE = 30;
  const MAX_COPIES = 2;
  const EXPEDITION_MIN_DECK_SIZE = 18;
  const MAX_FORGE_MODS = 2;

  const RARITY_ORDER = ['N', 'R', 'SR', 'SSR', 'CURSE', 'TOKEN'];
  const RARITY_META = {
    N: {
      id: 'N',
      label: '凡',
      title: '凡（N）・牌庫骨幹',
      refineCost: 30,
      frameClass: 'rarity-N',
      badgeClass: 'rarity-badge-N',
      dropWeightsByStage: { 1: 55, 2: 45, 3: 25, 4: 15, 5: 10, 6: 5, 7: 5 }
    },
    R: {
      id: 'R',
      label: '良',
      title: '良（R）・戰術元件',
      refineCost: 45,
      frameClass: 'rarity-R',
      badgeClass: 'rarity-badge-R',
      dropWeightsByStage: { 1: 35, 2: 40, 3: 35, 4: 35, 5: 25, 6: 15, 7: 10 }
    },
    SR: {
      id: 'SR',
      label: '奇',
      title: '奇（SR）・流派引擎',
      refineCost: 60,
      frameClass: 'rarity-SR',
      badgeClass: 'rarity-badge-SR',
      dropWeightsByStage: { 1: 10, 2: 15, 3: 32, 4: 38, 5: 45, 6: 40, 7: 35 }
    },
    SSR: {
      id: 'SSR',
      label: '絕',
      title: '絕（SSR）・規則改寫',
      refineCost: 80,
      frameClass: 'rarity-SSR',
      badgeClass: 'rarity-badge-SSR',
      dropWeightsByStage: { 1: 0, 2: 0, 3: 8, 4: 12, 5: 20, 6: 40, 7: 50 }
    },
    CURSE: {
      id: 'CURSE',
      label: '詛咒',
      title: '詛咒（CURSE）・負面干擾',
      refineCost: 0,
      frameClass: 'rarity-CURSE',
      badgeClass: 'rarity-badge-CURSE',
      dropWeightsByStage: {}
    },
    TOKEN: {
      id: 'TOKEN',
      label: '衍生',
      title: '衍生（TOKEN）・臨時支援',
      refineCost: 0,
      frameClass: 'rarity-TOKEN',
      badgeClass: 'rarity-badge-TOKEN',
      dropWeightsByStage: {}
    }
  };

  function getHandLimit(hp, mode = '1v1') {
    if (mode === 'CAMPAIGN') {
      if (hp >= 21) return 8;
      if (hp >= 11) return 6;
      return 4;
    }
    if (hp >= 16) return 8;
    if (hp >= 9) return 6;
    return 4;
  }

  function isCountering() {
    return false;
  }

  const DISCARD_CATEGORIES = {
    ALL: { id: 'ALL', label: '全部', iconName: 'layers' },
    DEAD: { id: 'DEAD', label: '陣亡武將', iconName: 'skull' },
    TACTIC: { id: 'TACTIC', label: '已施放計策', iconName: 'scroll' },
    DISCARD: { id: 'DISCARD', label: '棄置／爆牌', iconName: 'wind' }
  };

  const BATTLE_COMMS = {
    COOLDOWN_MS: 2500,
    BUBBLE_DURATION_MS: 4200,
    AI_AUTONOMOUS_COOLDOWN_MS: 6500,
    AI_REPLY_COOLDOWN_MS: 2200,
    TABS: [
      { id: 'EMOJI', label: '表情' },
      { id: 'ROAST_CLASSIC', label: '三國嘴砲' },
      { id: 'ROAST_MODERN', label: '現代吐槽' },
      { id: 'POLITE', label: '禮貌互動' }
    ],
    ITEMS: [
      // 12 表情
      { id: 'em_smirk', tab: 'EMOJI', kind: 'emoji', emoji: '😏', label: '自信一笑', text: '自信一笑', tone: 'taunt' },
      { id: 'em_laugh', tab: 'EMOJI', kind: 'emoji', emoji: '🤣', label: '笑死', text: '笑死', tone: 'laugh' },
      { id: 'em_clown', tab: 'EMOJI', kind: 'emoji', emoji: '🤡', label: '小丑竟是你', text: '小丑竟是你', tone: 'taunt' },
      { id: 'em_fire', tab: 'EMOJI', kind: 'emoji', emoji: '🔥', label: '火力全開', text: '火力全開', tone: 'fire' },
      { id: 'em_skull', tab: 'EMOJI', kind: 'emoji', emoji: '💀', label: '直接帶走', text: '直接帶走', tone: 'taunt' },
      { id: 'em_shock', tab: 'EMOJI', kind: 'emoji', emoji: '😱', label: '大驚失色', text: '大驚失色', tone: 'shock' },
      { id: 'em_sweat', tab: 'EMOJI', kind: 'emoji', emoji: '🥵', label: '汗流浹背', text: '汗流浹背', tone: 'sweat' },
      { id: 'em_salute', tab: 'EMOJI', kind: 'emoji', emoji: '🫡', label: '甘拜下風', text: '甘拜下風', tone: 'gg' },
      { id: 'em_clap', tab: 'EMOJI', kind: 'emoji', emoji: '👏', label: '妙計好牌', text: '妙計好牌', tone: 'gg' },
      { id: 'em_doubt', tab: 'EMOJI', kind: 'emoji', emoji: '🤨', label: '就這？', text: '就這？', tone: 'taunt' },
      { id: 'em_mad', tab: 'EMOJI', kind: 'emoji', emoji: '😤', label: '氣急敗壞', text: '氣急敗壞', tone: 'fire' },
      { id: 'em_tea', tab: 'EMOJI', kind: 'emoji', emoji: '☕', label: '喝茶看戲', text: '喝茶看戲', tone: 'taunt' },

      // 10 三國嘴砲
      { id: 'rc_1', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '⚔️', label: '插標賣首', text: '「插標賣首爾，安敢犯我陣前」', tone: 'taunt' },
      { id: 'rc_2', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '😤', label: '厚顏無恥', text: '「我從未見過如此厚顏無恥之人」', tone: 'taunt' },
      { id: 'rc_3', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '🤨', label: '班門弄斧', text: '「匹夫之勇，也敢班門弄斧？」', tone: 'taunt' },
      { id: 'rc_4', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '😏', label: '雕蟲小技', text: '「此乃雕蟲小技，不足掛齒」', tone: 'taunt' },
      { id: 'rc_5', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '💀', label: '下馬受降', text: '「無名鼠輩，還不快快下馬受降」', tone: 'fire' },
      { id: 'rc_6', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '🤡', label: '自掘墳墓', text: '「算無遺策？我看是自掘墳墓」', tone: 'laugh' },
      { id: 'rc_7', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '🔥', label: '垂死掙扎', text: '「大勢已去，何苦垂死掙扎？」', tone: 'taunt' },
      { id: 'rc_8', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '😱', label: '臥龍借牌', text: '「閣下這手牌，莫非是臥龍借來的？」', tone: 'shock' },
      { id: 'rc_9', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '🤣', label: '幫我清場', text: '「主公莫慌，對面只是在幫我們清場」', tone: 'laugh' },
      { id: 'rc_10', tab: 'ROAST_CLASSIC', kind: 'text', emoji: '🥵', label: '既生瑜亮', text: '「既生瑜，何生亮……這手神抽太過分了」', tone: 'sweat' },

      // 10 現代吐槽
      { id: 'rm_1', tab: 'ROAST_MODERN', kind: 'text', emoji: '😏', label: '就這？', text: '「就這？我還以為你要開大了呢😏」', tone: 'taunt' },
      { id: 'rm_2', tab: 'ROAST_MODERN', kind: 'text', emoji: '😱', label: '發牌員親戚', text: '「對面發牌員是不是你親戚？」', tone: 'shock' },
      { id: 'rm_3', tab: 'ROAST_MODERN', kind: 'text', emoji: '🥵', label: '汗流浹背', text: '「汗流浹背了吧老弟💦」', tone: 'taunt' },
      { id: 'rm_4', tab: 'ROAST_MODERN', kind: 'text', emoji: '🤡', label: '臥底操作', text: '「這操作我看傻了，你是臥底吧？」', tone: 'laugh' },
      { id: 'rm_5', tab: 'ROAST_MODERN', kind: 'text', emoji: '☕', label: '建議退出', text: '「建議直接點退出，省點時間☕」', tone: 'taunt' },
      { id: 'rm_6', tab: 'ROAST_MODERN', kind: 'text', emoji: '💀', label: '別想了', text: '「別想了，再想三分鐘也是輸」', tone: 'fire' },
      { id: 'rm_7', tab: 'ROAST_MODERN', kind: 'text', emoji: '💀', label: '臉黑手牌', text: '「手牌比臉還黑，這怎麼玩啊💀」', tone: 'sweat' },
      { id: 'rm_8', tab: 'ROAST_MODERN', kind: 'text', emoji: '🔥', label: '血壓拉滿', text: '「好一招神抽，我血壓直接拉滿」', tone: 'shock' },
      { id: 'rm_9', tab: 'ROAST_MODERN', kind: 'text', emoji: '☕', label: '茶都涼了', text: '「這回合結束了嗎？我茶都涼了🍵」', tone: 'taunt' },
      { id: 'rm_10', tab: 'ROAST_MODERN', kind: 'text', emoji: '🤣', label: '差點信了', text: '「差一點我就信你要翻盤了🤣」', tone: 'laugh' },

      // 6 禮貌互動
      { id: 'pl_1', tab: 'POLITE', kind: 'text', emoji: '🤝', label: '幸會指教', text: '「幸會幸會，請多指教」', tone: 'gg' },
      { id: 'pl_2', tab: 'POLITE', kind: 'text', emoji: '👏', label: '佩服佩服', text: '「好一招妙計，佩服佩服」', tone: 'gg' },
      { id: 'pl_3', tab: 'POLITE', kind: 'text', emoji: '🫡', label: '承讓險勝', text: '「承讓承讓，險勝一招」', tone: 'gg' },
      { id: 'pl_4', tab: 'POLITE', kind: 'text', emoji: '🤔', label: '思考三秒', text: '「稍等片刻，容我思考三秒」', tone: 'neutral' },
      { id: 'pl_5', tab: 'POLITE', kind: 'text', emoji: '✨', label: '這局過癮', text: '「打得漂亮，這局真過癮」', tone: 'gg' },
      { id: 'pl_6', tab: 'POLITE', kind: 'text', emoji: '🙇', label: '下局再戰', text: '「甘拜下風，下局再戰」', tone: 'gg' }
    ],
    AI_REPLIES: {
      ON_PLAYER_TAUNT: [
        { emoji: '😏', text: '「嘴硬無用，沙場見真章」', tone: 'taunt' },
        { emoji: '🤣', text: '「閣下很會講笑話，待會可別輸」', tone: 'laugh' },
        { emoji: '🔥', text: '「囂張不了幾回合了，看我破陣」', tone: 'fire' },
        { emoji: '☕', text: '「儘管放馬過來，我茶還沒喝完」', tone: 'taunt' }
      ],
      ON_PLAYER_POLITE: [
        { emoji: '🤝', text: '「彼此彼此，請接招」', tone: 'gg' },
        { emoji: '🫡', text: '「閣下風度翩翩，但本將手下不留情」', tone: 'gg' },
        { emoji: '👏', text: '「英雄惜英雄，痛快一戰」', tone: 'gg' }
      ],
      ON_PLAYER_SHOCK: [
        { emoji: '😏', text: '「這才剛開始呢，穩住別慌」', tone: 'taunt' },
        { emoji: '🤣', text: '「連發牌員都站在正義這一方」', tone: 'laugh' },
        { emoji: '🔥', text: '「神機妙算，一切盡在掌握」', tone: 'fire' }
      ],
      ON_AI_KILL: [
        { emoji: '💀', text: '「又斬一員大將，下一個換誰？」', tone: 'taunt' },
        { emoji: '⚔️', text: '「此等陣容，不堪一擊」', tone: 'fire' },
        { emoji: '😏', text: '「多謝相讓，這格空位我就不客氣了」', tone: 'taunt' }
      ],
      ON_AI_BIG_HIT: [
        { emoji: '🔥', text: '「防線守得住嗎？這波直接灌滿」', tone: 'fire' },
        { emoji: '🥵', text: '「主公血壓還好嗎？先喝口茶吧」', tone: 'taunt' },
        { emoji: '🤣', text: '「國力見底了，準備寫降表吧」', tone: 'laugh' }
      ],
      ON_AI_LOW_HP: [
        { emoji: '😤', text: '「區區皮外傷，休想動搖軍心」', tone: 'fire' },
        { emoji: '🥵', text: '「這波算你狠，但還沒結束」', tone: 'sweat' },
        { emoji: '😱', text: '「怎麼可能？發牌員你出來解釋一下」', tone: 'shock' }
      ],
      ON_AI_TACTIC: [
        { emoji: '📜', text: '「計出連環，請君入甕」', tone: 'taunt' },
        { emoji: '😏', text: '「算無遺策，閣下看懂這手了嗎？」', tone: 'taunt' }
      ],
      ON_GAMEOVER_AI_WIN: [
        { emoji: '🏆', text: '「承讓承讓，大勢已定，下局再會」', tone: 'gg' },
        { emoji: '🤣', text: '「就這？早說讓你先發三張牌了」', tone: 'laugh' }
      ],
      ON_GAMEOVER_AI_LOSE: [
        { emoji: '🫡', text: '「甘拜下風，閣下這手牌算計得漂亮」', tone: 'gg' },
        { emoji: '😤', text: '「此仇必報，下局別讓我在對面抽到神牌」', tone: 'sweat' }
      ]
    }
  };

  global.Sanguo = global.Sanguo || {};
  Object.assign(global.Sanguo, {
    FACTIONS,
    FACTION_LIST,
    BOARD_SIZE,
    SLOT_NAMES,
    MAX_HAND_SIZE,
    MAX_FOOD_CAP,
    MAX_EXPANDED_FOOD_CAP,
    MAX_RESERVE_FOOD,
    MAX_SUB_FACTION_CARDS,
    SUB_FACTION_MAX_COST,
    INITIAL_HP,
    INITIAL_HP_1V1,
    DEFENSE_LINE_1V1,
    DEFENSE_LINE_CAMPAIGN,
    DECK_SIZE,
    MAX_COPIES,
    EXPEDITION_MIN_DECK_SIZE,
    MAX_FORGE_MODS,
    RARITY_ORDER,
    RARITY_META,
    getHandLimit,
    isCountering,
    DISCARD_CATEGORIES,
    BATTLE_COMMS
  });
})(window);

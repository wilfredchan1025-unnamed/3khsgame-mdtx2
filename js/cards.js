(function (global) {
  'use strict';

  const { FACTIONS, FACTION_LIST, DECK_SIZE, MAX_COPIES, MAX_SUB_FACTION_CARDS, SUB_FACTION_MAX_COST } = global.Sanguo;

  const CARD_DB = {
    // --- Special Tokens ---
    rapid_march: {
      id: 'rapid_march', name: '急行軍', type: 'TACTIC', faction: 'NEU', cost: 0, token: true,
      target: 'none', icon: '🐎',
      text: '後手專屬：本回合臨時獲得 1 點糧草。',
      flavor: '「兵貴神速，日行三百里以奪先機。」'
    },
    qun_yellow_turban: {
      id: 'qun_yellow_turban', name: '黃巾力士', type: 'GENERAL', faction: 'QUN', cost: 1, atk: 1, hp: 2, armor: 0,
      token: true, keywords: [], icon: '🔱', skillName: '起義',
      text: '【起義】由《張角》召喚的黃巾精兵。'
    },

    // ==========================================
    // 蜀 SHU (12 Generals + 5 Tactics = 17 cards)
    // ==========================================
    shu_liaohua: {
      id: 'shu_liaohua', name: '廖化', type: 'GENERAL', faction: 'SHU', cost: 1, atk: 2, hp: 2, armor: 0,
      keywords: [], icon: '🗡️', skillName: '先鋒',
      text: '【先鋒】登場：若相鄰格有友軍，自身 +1 攻。'
    },
    shu_guanping: {
      id: 'shu_guanping', name: '關平', type: 'GENERAL', faction: 'SHU', cost: 2, atk: 2, hp: 2, armor: 1,
      keywords: ['ARMOR', 'GUARD'], icon: '🛡️', skillName: '龍吟',
      text: '【龍吟】護衛。每回合限 1 次，當相鄰友軍發動普通攻擊後，使其本回合 +1 攻；若該友軍為「關羽」，改為抽 1 張牌。'
    },
    shu_weiyan: {
      id: 'shu_weiyan', name: '魏延', type: 'GENERAL', faction: 'SHU', cost: 3, atk: 3, hp: 4, armor: 0,
      keywords: [], icon: '⚔️', skillName: '狂骨・子午奇謀',
      text: '【狂骨】每當魏延造成傷害後（含防守反擊），回復自身 1 點生命；若魏延當時已為滿血，改為永久獲得 +1 攻（每回合最多觸發 1 次加攻）。【子午奇謀】登場：若部署於邊翼（1 號左翼或 5 號右翼），本回合獲得「突襲」，且本回合攻擊敵方國力時額外造成 1 點傷害（但自身承受 1 點反噬傷害）。'
    },
    shu_fazheng: {
      id: 'shu_fazheng', name: '法正', type: 'GENERAL', faction: 'SHU', cost: 3, atk: 2, hp: 4, armor: 0,
      keywords: [], icon: '📜', skillName: '奇謀',
      text: '【奇謀】登場：若我方手牌少於敵方，抽 2 張牌並使敵方最高攻武將 -2 攻（1大回合）；否則抽 1 張牌，並使一名友方武將本回合獲得狙擊。'
    },
    shu_wangping: {
      id: 'shu_wangping', name: '王平', type: 'GENERAL', faction: 'SHU', cost: 3, atk: 2, hp: 4, armor: 1,
      keywords: ['ARMOR', 'GUARD'], icon: '🏔️', skillName: '無當',
      text: '【無當】受到攻擊力 ≤ 2 的武將攻擊時，傷害 -1。'
    },
    shu_huangzhong: {
      id: 'shu_huangzhong', name: '黃忠', type: 'GENERAL', faction: 'SHU', cost: 4, atk: 3, hp: 4, armor: 0,
      keywords: ['SNIPE', 'KILL'], icon: '🏹', skillName: '烈弓',
      text: '【烈弓】狙擊。攻擊受相鄰護衛保護的敵方武將時，本次傷害 +2 且無視護甲。斬殺：抽 1 張牌。'
    },
    shu_zhaoyun: {
      id: 'shu_zhaoyun', name: '趙雲', type: 'GENERAL', faction: 'SHU', cost: 4, atk: 3, hp: 4, armor: 1,
      keywords: ['COMBO', 'ARMOR'], icon: '🐉', skillName: '龍膽・七進七出',
      activeSkill: { name: '七進七出', cost: 1, desc: '移動至任一空位或與友將換位，解除自身減益並本回合+1攻；若正面有敵將本回合獲破甲' },
      text: '【龍膽】連擊。每回合首次攻擊後，趙雲獲得 +1 臨時護甲（1 大回合）。【七進七出】主動(1糧)：將趙雲移動至任一友方空位（或與一名友將互換位置），解除自身負面減益並本回合 +1 攻；若移動後正面有敵方武將，本回合獲得「破甲」。'
    },
    shu_zhangfei: {
      id: 'shu_zhangfei', name: '張飛', type: 'GENERAL', faction: 'SHU', cost: 4, atk: 4, hp: 4, armor: 0,
      keywords: ['RUSH'], icon: '🦁', skillName: '咆哮',
      text: '【咆哮】突襲。登場：對敵方正面（同號位）及其相鄰格的所有敵將造成 1 點傷害，並使其中攻擊力最高者下回合「無法攻擊」（若該三格皆空，改使敵方最高攻武將 -2 攻，持續 1 大回合）。'
    },
    shu_guanyu: {
      id: 'shu_guanyu', name: '關羽', type: 'GENERAL', faction: 'SHU', cost: 5, atk: 4, hp: 5, armor: 1,
      keywords: ['ARMOR', 'PIERCE', 'KILL'], icon: '🌙', skillName: '武聖',
      text: '【武聖】破甲。登場：若敵方場上有武將，對敵方攻擊力最高的武將造成 2 點傷害；斬殺：抽 1 張牌，對敵方國力造成 1 點傷害，並回復關羽 1 點生命。'
    },
    shu_machao: {
      id: 'shu_machao', name: '馬超', type: 'GENERAL', faction: 'SHU', cost: 5, atk: 5, hp: 4, armor: 0,
      keywords: ['RUSH', 'PIERCE'], icon: '🐎', skillName: '鐵騎・神威',
      text: '【鐵騎】突襲、破甲。攻擊敵方武將前，先使目標本回合陷入「臨時沉默」（封鎖其護衛、減傷、反傷與遺計效果再結算傷害）；若目標原為護衛，本次傷害 +1。【神威】馬超攻擊擊殺敵方武將時，將溢出傷害直接貫穿至敵方國力（單次上限 2 點）。'
    },
    shu_jiangwei: {
      id: 'shu_jiangwei', name: '姜維', type: 'GENERAL', faction: 'SHU', cost: 5, atk: 4, hp: 5, armor: 0,
      keywords: [], icon: '🌟', skillName: '繼志・九伐',
      text: '【繼志】登場：若我方場上有諸葛亮，獲得 +2/+2 與護衛。【九伐】攻擊國力且敵方國力 ≤ 13 時，額外 +2 傷。'
    },
    shu_zhugeliang: {
      id: 'shu_zhugeliang', name: '諸葛亮', type: 'GENERAL', faction: 'SHU', cost: 6, atk: 2, hp: 5, armor: 1,
      keywords: ['ARMOR', 'SHROUD'], icon: '🪶', skillName: '觀星・八陣',
      activeSkill: { name: '八陣', cost: 1, desc: '二選一：全友軍+1臨時護甲並移除減益／存2點糧倉' },
      text: '【觀星】帷幕。登場：抽 2 張牌（若為謀略牌則費用 -1，最低 1，持續 2 大回合）。【八陣】主動(1糧，二選一)：全友軍 +1 臨時護甲並移除負面減益／往己方糧倉存入 2 點糧草。'
    },
    shu_guagu: {
      id: 'shu_guagu', name: '刮骨療毒', type: 'TACTIC', faction: 'SHU', cost: 1, target: 'ally_general', icon: '🩺',
      text: '移除一名友方武將的負面減益（包含灼燒）；若無負面減益，則回復其 2 點生命。',
      flavor: '「關羽刮骨療毒，飲酒食肉，談笑弈棋，神色自若。」'
    },
    shu_muniuliuma: {
      id: 'shu_muniuliuma', name: '木牛流馬', type: 'TACTIC', faction: 'SHU', cost: 2, target: 'none', icon: '🐂',
      text: '往己方糧倉存入 2 點糧草（上限 3），並抽 1 張牌。',
      flavor: '「諸葛亮北伐造木牛流馬，運糧崎嶇蜀道而不絕。」'
    },
    shu_taoyuan: {
      id: 'shu_taoyuan', name: '桃園結義', type: 'TACTIC', faction: 'SHU', cost: 4, target: 'none', icon: '🍑',
      text: '所有友方武將永久獲得 +1/+1，並回復己方國力 2 點。',
      flavor: '「不求同年同月同日生，但願同年同月同日死。」'
    },
    shu_kongcheng: {
      id: 'shu_kongcheng', name: '空城計', type: 'TACTIC', faction: 'SHU', cost: 3, target: 'none', icon: '🏯',
      text: '所有友方武將獲得 +2 臨時護甲（持續 2 大回合），並抽 1 張牌。',
      flavor: '「西城樓上撫琴焚香，談笑退司馬十五萬大軍。」'
    },
    shu_jushui: {
      id: 'shu_jushui', name: '據水斷橋', type: 'TACTIC', faction: 'SHU', cost: 3, target: 'ally_general', icon: '🌉',
      text: '指定一名友方武將獲得「護衛」與 +2 臨時護甲（1大回合），並使敵方最高攻武將下回合無法攻擊；若目標為「張飛」，額外抽 1 張牌。',
      flavor: '「張飛據水斷橋，橫矛立馬，曹軍無人敢近。」'
    },
    shu_beifa: {
      id: 'shu_beifa', name: '出師北伐', type: 'TACTIC', faction: 'SHU', cost: 4, target: 'enemy_general', icon: '📜',
      text: '指定一名敵方武將造成 4 點傷害；若擊殺目標則抽 1 張牌。',
      flavor: '「今當遠離，臨表涕零，不知所言。」'
    },

    // ==========================================
    // 魏 WEI (13 Generals + 5 Tactics = 18 cards)
    // ==========================================
    wei_yuejin: {
      id: 'wei_yuejin', name: '樂進', type: 'GENERAL', faction: 'WEI', cost: 1, atk: 1, hp: 3, armor: 1,
      keywords: ['ARMOR'], icon: '🛡️', skillName: '驍果',
      text: '【驍果】攻擊生命值不低於自身的敵方武將時，本回合 +1 攻；若目標為護衛武將，改為 +2 攻。'
    },
    wei_xuhuang: {
      id: 'wei_xuhuang', name: '徐晃', type: 'GENERAL', faction: 'WEI', cost: 2, atk: 2, hp: 3, armor: 0,
      keywords: [], icon: '🪓', skillName: '斷糧',
      text: '【斷糧】登場：敵方最高攻武將 -1 攻（2大回合），並扣除敵方 1 點糧倉。'
    },
    wei_guojia: {
      id: 'wei_guojia', name: '郭嘉', type: 'GENERAL', faction: 'WEI', cost: 3, atk: 2, hp: 3, armor: 0,
      keywords: ['DEATHRATTLE'], icon: '🕯️', skillName: '奇佐・遺計',
      activeSkill: { name: '奇佐', cost: 1, maxUses: 2, desc: '抽 1 張牌，若為謀略牌則該牌本回合費用 -1（最低 1）' },
      text: '【奇佐】主動(1糧，每場限 2 次)：抽 1 張牌，若為謀略牌則該牌本回合費用 -1（最低 1）。【遺計】陣亡：抽 1 張牌；若我方手牌少於敵方，改為抽 2 張牌。'
    },
    wei_caoren: {
      id: 'wei_caoren', name: '曹仁', type: 'GENERAL', faction: 'WEI', cost: 3, atk: 2, hp: 4, armor: 2,
      keywords: ['ARMOR', 'GUARD'], icon: '🏰', skillName: '據守',
      activeSkill: { name: '據守', cost: 1, desc: '自己與相鄰友軍 +1 臨時護甲（1大回合）' },
      text: '【據守】主動(1糧)：自己與相鄰友軍 +1 臨時護甲（本回合與下個敵方回合）。'
    },
    wei_zhangliao: {
      id: 'wei_zhangliao', name: '張遼', type: 'GENERAL', faction: 'WEI', cost: 4, atk: 3, hp: 4, armor: 0,
      keywords: [], icon: '⚡', skillName: '止啼・威震',
      text: '【止啼】登場：指定一名敵方武將失去技能。【威震】敵方對張遼發動普通攻擊時，攻擊力 -1（最低 0）。'
    },
    wei_xiahoudun: {
      id: 'wei_xiahoudun', name: '夏侯惇', type: 'GENERAL', faction: 'WEI', cost: 4, atk: 4, hp: 4, armor: 1,
      keywords: ['ARMOR'], icon: '👁️', skillName: '剛烈',
      text: '【剛烈】每當夏侯惇受到傷害後，本回合攻擊力 +2（每回合限 1 次）。'
    },
    wei_dianwei: {
      id: 'wei_dianwei', name: '典韋', type: 'GENERAL', faction: 'WEI', cost: 4, atk: 3, hp: 4, armor: 1,
      keywords: ['ARMOR', 'GUARD', 'DEATHRATTLE'], icon: '🔱', skillName: '強襲・死戰',
      activeSkill: { name: '強襲', cost: 1, maxUses: 2, desc: '每場限2次：自損1生命（無視護甲），對指定敵將造成2點傷害（無視護衛）' },
      text: '【強襲】主動(1糧，每場限2次)：典韋自損 1 點生命（無視護甲），對指定敵方武將造成 2 點傷害（無視護衛）。【死戰】遺計：典韋陣亡時，使相鄰友軍獲得 +2 臨時護甲（1大回合），並回復己方國力 2 點。'
    },
    wei_dengai: {
      id: 'wei_dengai', name: '鄧艾', type: 'GENERAL', faction: 'WEI', cost: 4, atk: 3, hp: 3, armor: 0,
      keywords: ['RUSH'], icon: '🏔️', skillName: '急襲',
      text: '【急襲】可無視敵方場上武將直接攻擊敵方國力（登場當回合無法攻擊敵方國力）。'
    },
    wei_zhanghe: {
      id: 'wei_zhanghe', name: '張郃', type: 'GENERAL', faction: 'WEI', cost: 4, atk: 3, hp: 4, armor: 0,
      keywords: [], icon: '🎯', skillName: '料敵',
      text: '【料敵】登場：查看敵方最高費手牌，若為謀略牌則費用 +1（2大回合），若為武將牌則 -1/-1（2大回合）。'
    },
    wei_xunyou: {
      id: 'wei_xunyou', name: '荀攸', type: 'GENERAL', faction: 'WEI', cost: 4, atk: 2, hp: 4, armor: 0,
      keywords: [], icon: '🧭', skillName: '奇策',
      text: '【奇策】登場（三選一）：抽 2 張牌／對敵方武將造成 3 傷／全友軍 +1/+1。'
    },
    wei_xuchu: {
      id: 'wei_xuchu', name: '許褚', type: 'GENERAL', faction: 'WEI', cost: 5, atk: 4, hp: 5, armor: 1,
      keywords: ['ARMOR', 'SNIPE'], icon: '🐯', skillName: '裸衣・虎痴',
      text: '【裸衣】登場（二選一）：① 自身自損 2 生命、永久獲得 +2 攻，並在本回合獲得突襲；② 獲得護衛與 +2 臨時護甲（1大回合）。【虎痴】狙擊，攻擊時無視護衛。'
    },
    wei_simayi: {
      id: 'wei_simayi', name: '司馬懿', type: 'GENERAL', faction: 'WEI', cost: 5, atk: 3, hp: 4, armor: 1,
      keywords: ['ARMOR', 'SHROUD'], icon: '🐺', skillName: '隱忍・反噬',
      activeSkill: { name: '反噬', cost: 1, maxUses: 1, desc: '需 ≥2 層權謀（限1次）：消耗全部權謀，對敵全體造成層數點傷害，自身永久 +2/+2' },
      text: '【隱忍】帷幕。登場：存 1 點糧倉，敵全體本回合與下個敵方回合 -1 攻。【反噬】敵方打謀略牌或用主動技時，獲 1 層權謀（上限3，用主動技後失效）並打敵國力 1 傷。主動(1糧，需≥2層，限1次)：耗全部權謀對敵全體造層數點傷並自身永久 +2/+2。'
    },
    wei_caocao: {
      id: 'wei_caocao', name: '曹操', type: 'GENERAL', faction: 'WEI', cost: 6, atk: 4, hp: 6, armor: 1,
      keywords: ['ARMOR', 'SHROUD'], icon: '👑', skillName: '奸雄・魏武',
      text: '【奸雄】帷幕。登場(二選一)：全友軍本回合 +2 攻／抽 2 張牌並存 1 點糧倉。【魏武】每當我方對敵將施加減攻或打出謀略牌時，對敵最高攻造 1 傷（每回合限 2 次；空場則打敵國力 1 傷）。'
    },
    wei_wangmei: {
      id: 'wei_wangmei', name: '望梅止渴', type: 'TACTIC', faction: 'WEI', cost: 1, target: 'ally_general', icon: '🍑',
      text: '指定一名友方武將本回合獲得 +1 攻；若其帶有「突襲」，改為 +2 攻。',
      flavor: '「前有大梅林，饒子，甘酸可以解渴。」'
    },
    wei_xietianzi: {
      id: 'wei_xietianzi', name: '號令天下', type: 'TACTIC', faction: 'WEI', cost: 3, target: 'none', icon: '👑',
      text: '全友軍本回合 +1 攻，敵全體武將 -1 攻（1大回合），並抽 1 張牌。',
      flavor: '「奉天子以令不臣，號令天下莫敢不從。」'
    },
    wei_duanliang: {
      id: 'wei_duanliang', name: '斷糧奇兵', type: 'TACTIC', faction: 'WEI', cost: 2, target: 'none', icon: '🔥',
      text: '掠奪敵方最多 2 點糧倉轉為己方臨時糧草（若敵方無糧倉改為抽 1 張牌），並使敵方最高攻武將 -1 攻（2大回合）。',
      flavor: '「兵馬未動，糧草先行；斷其輜重，敵陣自潰。」'
    },
    wei_jianbi: {
      id: 'wei_jianbi', name: '堅壁清野', type: 'TACTIC', faction: 'WEI', cost: 2, target: 'none', icon: '🧱',
      text: '所有友方武將獲得 +1 臨時護甲（1大回合）；敵方下回合糧草收入 -1（最低 0，不影響糧草上限）。',
      flavor: '「堅壁清野，使敵無所掠，糧盡自退。」'
    },
    wei_quhu: {
      id: 'wei_quhu', name: '驅虎吞狼', type: 'TACTIC', faction: 'WEI', cost: 3, target: 'enemy_general', icon: '🐯',
      text: '指定一名敵方武將造成 3 點傷害，並使其攻擊力 -2（持續 2 大回合）；若擊殺目標，往己方糧倉存入 1 點糧草。',
      flavor: '「荀彧獻二虎競食、驅虎吞狼之計，令劉備呂布自相殘殺。」'
    },
    wei_guandu: {
      id: 'wei_guandu', name: '奇襲烏巢', type: 'TACTIC', faction: 'WEI', cost: 3, target: 'none', icon: '🔥',
      text: '敵方糧草上限 -1（最低 1），己方本回合獲得 +1 臨時糧草，並對敵方最高攻武將造成 2 點傷害。',
      flavor: '「官渡夜襲烏巢，盡焚袁軍萬車軍糧，一戰定北方。」'
    },

    // ==========================================
    // 吳 WU (12 Generals + 5 Tactics = 17 cards)
    // ==========================================
    wu_lingtong: {
      id: 'wu_lingtong', name: '凌統', type: 'GENERAL', faction: 'WU', cost: 1, atk: 1, hp: 2, armor: 0,
      keywords: [], icon: '🌊', skillName: '死戰',
      text: '【死戰】首次受到致命傷害時，保留 1 點生命並獲得 +1 攻擊力（每場遊戲一次）。'
    },
    wu_huanggai: {
      id: 'wu_huanggai', name: '黃蓋', type: 'GENERAL', faction: 'WU', cost: 2, atk: 3, hp: 3, armor: 0,
      keywords: [], icon: '🔥', skillName: '苦肉',
      activeSkill: { name: '苦肉', cost: 0, maxUses: 2, desc: '己方國力 -2，抽 1 牌並獲得 +1 臨時糧草（每場限 2 次）' },
      text: '【苦肉】主動(0糧，每場限 2 次)：己方國力 -2，抽 1 張牌並獲得 +1 臨時糧草。'
    },
    wu_ganning: {
      id: 'wu_ganning', name: '甘寧', type: 'GENERAL', faction: 'WU', cost: 3, atk: 3, hp: 2, armor: 0,
      keywords: ['RUSH'], icon: '⚓', skillName: '劫營',
      text: '【劫營】登場：敵方隨機棄 1 張手牌。'
    },
    wu_taishici: {
      id: 'wu_taishici', name: '太史慈', type: 'GENERAL', faction: 'WU', cost: 3, atk: 2, hp: 4, armor: 0,
      keywords: ['COMBO'], icon: '🏹', skillName: '神射',
      text: '【神射】登場：對指定敵方武將造成 2 點傷害（無反擊）；若目標陣亡，自身 +1/+1。'
    },
    wu_zhugejin: {
      id: 'wu_zhugejin', name: '諸葛瑾', type: 'GENERAL', faction: 'WU', cost: 3, atk: 2, hp: 4, armor: 0,
      keywords: [], icon: '🕊️', skillName: '緩兵・緩釋',
      text: '【緩兵】登場：指定一名敵方武將下回合無法攻擊。【緩釋】在場時，我方其他武將受到的謀略牌與技能傷害 -1（最低 1）。'
    },
    wu_zhanghong: {
      id: 'wu_zhanghong', name: '張紘', type: 'GENERAL', faction: 'WU', cost: 3, atk: 2, hp: 4, armor: 0,
      keywords: [], icon: '✒️', skillName: '文采',
      text: '【文采】每當我方打出謀略牌時，張紘獲得 +1/+1。'
    },
    wu_lumeng: {
      id: 'wu_lumeng', name: '呂蒙', type: 'GENERAL', faction: 'WU', cost: 4, atk: 3, hp: 4, armor: 1,
      keywords: ['ARMOR'], icon: '⛵', skillName: '攻心',
      text: '【攻心】登場：指定一名敵方武將，其技能在之後 2 大回合無效，且攻擊力 -1（2大回合）。'
    },
    wu_sunce: {
      id: 'wu_sunce', name: '孫策', type: 'GENERAL', faction: 'WU', cost: 4, atk: 4, hp: 3, armor: 0,
      keywords: ['COMBO', 'KILL'], icon: '🦅', skillName: '激昂',
      text: '【激昂】斬殺：自身獲得 +1/+1。'
    },
    wu_zhouyu: {
      id: 'wu_zhouyu', name: '周瑜', type: 'GENERAL', faction: 'WU', cost: 5, atk: 3, hp: 4, armor: 1,
      keywords: ['ARMOR'], icon: '🔥', skillName: '英姿・火計',
      activeSkill: { name: '火計', cost: 1, desc: '指定敵將：已灼燒造2傷並本回合-1攻；未灼燒施灼燒(2回合)並抽1牌' },
      text: '【英姿】登場：對敵全體造成 1 傷並施加灼燒（2回合）；若場上有「小喬」，額外抽 1 張牌。【火計】主動(1糧，每回合限1次)：指定一名敵將，若其已灼燒，造成 2 傷並使其本回合 -1 攻；若未灼燒，施加灼燒（2回合）並抽 1 張牌。'
    },
    wu_sunquan: {
      id: 'wu_sunquan', name: '孫權', type: 'GENERAL', faction: 'WU', cost: 5, atk: 3, hp: 5, armor: 1,
      keywords: ['ARMOR'], icon: '🐯', skillName: '制衡・坐斷東南',
      activeSkill: { name: '制衡', cost: 0, desc: '0糧：選棄1~3張手牌並摸等量牌（棄≥2張額外多抽1牌並存1糧倉）' },
      text: '【制衡】主動(0糧，每回合限 1 次)：選棄 1～3 張手牌（洗回牌庫）並摸等量牌；若棄 ≥ 2 張，額外多抽 1 張牌並存 1 點糧倉。【坐斷東南】回合結束時，若我方手牌 ≥ 敵方，回國力 2 點並使相鄰友軍 +1 攻（1大回合）；若手牌 ≥ 6 張，額外打敵國力 2 傷。'
    },
    wu_zhoutai: {
      id: 'wu_zhoutai', name: '周泰', type: 'GENERAL', faction: 'WU', cost: 5, atk: 2, hp: 8, armor: 0,
      keywords: ['GUARD'], icon: '🛡️', skillName: '不屈',
      text: '【不屈】周泰的生命值不會低於 1（每場遊戲最多觸發 2 次）。'
    },
    wu_luxun: {
      id: 'wu_luxun', name: '陸遜', type: 'GENERAL', faction: 'WU', cost: 6, atk: 3, hp: 5, armor: 1,
      keywords: ['ARMOR', 'SHROUD'], icon: '🏮', skillName: '謙遜・連營・度勢',
      text: '【謙遜】帷幕。【連營】登場：指定一名敵方武將造成 2 傷並施加灼燒（2回合），火勢向其左右相鄰敵將蔓延（各受 1 傷並灼燒 2 回合）。【度勢】回合結束：若敵方場上有 ≥ 2 名灼燒武將，對所有灼燒敵將造成 1 傷，並對敵方國力造成 2 點傷害。'
    },
    wu_kurouji: {
      id: 'wu_kurouji', name: '苦肉計', type: 'TACTIC', faction: 'WU', cost: 1, target: 'ally_general', icon: '🩸',
      text: '指定一名友方武將受到 1 點傷害；若其存活，抽 1 張牌並獲得 +2 攻（本回合）。',
      flavor: '「周瑜打黃蓋，一個願打，一個願挨。」'
    },
    wu_shensu: {
      id: 'wu_shensu', name: '兵貴神速', type: 'TACTIC', faction: 'WU', cost: 1, target: 'ally_general', icon: '💨',
      text: '使一名友方武將立即解除整備（非中軍格額外 +1 攻）；若其本回合擊殺敵將，抽 1 張牌。',
      flavor: '「江東水師乘風破浪，出其不意直搗敵營。」'
    },
    wu_lianhuan: {
      id: 'wu_lianhuan', name: '連環計', type: 'TACTIC', faction: 'WU', cost: 2, target: 'enemy_general', icon: '⛓️',
      text: '指定一名敵方武將造成 2 點傷害並施加灼燒（持續 3 回合），抽 1 張牌。',
      flavor: '「龐統獻連環鐵索鎖戰船，為赤壁大火鋪下絕境。」'
    },
    wu_dongfeng: {
      id: 'wu_dongfeng', name: '東風助火', type: 'TACTIC', faction: 'WU', cost: 2, target: 'none', icon: '🌬️',
      text: '對所有已灼燒敵將造成 2 點傷害，並對敵方國力造成「灼燒武將數」點傷害；若場上無灼燒敵將，改為敵全體灼燒（2回合）並抽 1 張牌。',
      flavor: '「東風既起，火借風勢，赤壁一炬破曹軍。」'
    },
    wu_huogong: {
      id: 'wu_huogong', name: '火燒赤壁', type: 'TACTIC', faction: 'WU', cost: 4, target: 'none', icon: '🔥',
      text: '對敵方所有武將造成 2 點傷害，並施加灼燒（每回合扣 1 血，持續 2 回合）。',
      flavor: '「東風夜放花千樹，赤壁烈焰照徹長江。」'
    },
    wu_jiangdong: {
      id: 'wu_jiangdong', name: '江東水師', type: 'TACTIC', faction: 'WU', cost: 4, target: 'none', icon: '⛵',
      text: '對敵方國力造成 2 點傷害，並使所有友方武將獲得 +1 攻及 +1 臨時護甲（持續 2 大回合）。',
      flavor: '「樓船千艘列江岸，江東精銳莫敢當。」'
    },

    // ==========================================
    // 群 QUN (13 Generals + 4 Tactics = 17 cards)
    // ==========================================
    qun_huaxiong: {
      id: 'qun_huaxiong', name: '華雄', type: 'GENERAL', faction: 'QUN', cost: 2, atk: 3, hp: 2, armor: 0,
      keywords: ['KILL'], icon: '🪓', skillName: '耀武',
      text: '【耀武】斬殺：自身獲得 +2/+1。'
    },
    qun_diaochan: {
      id: 'qun_diaochan', name: '貂蟬', type: 'GENERAL', faction: 'QUN', cost: 3, atk: 1, hp: 3, armor: 0,
      keywords: [], icon: '🌸', skillName: '閉月・離間',
      activeSkill: { name: '離間', cost: 1, maxUses: 2, desc: '敵方最高攻武將 -2 攻（1大回合，每場限 2 次）' },
      text: '【閉月】回合結束：國力 +1、相鄰友軍回 1 血。【離間】主動(1糧，限用 2 次)：敵最高攻 -2 攻（1大回合）。'
    },
    qun_yanliang: {
      id: 'qun_yanliang', name: '顏良', type: 'GENERAL', faction: 'QUN', cost: 3, atk: 4, hp: 3, armor: 0,
      keywords: [], icon: '⚔️', skillName: '雙雄',
      text: '【雙雄】登場：若我方場上有文醜，顏良與文醜各獲得 +1/+1。'
    },
    qun_wenchou: {
      id: 'qun_wenchou', name: '文醜', type: 'GENERAL', faction: 'QUN', cost: 3, atk: 3, hp: 4, armor: 1,
      keywords: ['ARMOR', 'GUARD'], icon: '🛡️', skillName: '雙雄',
      text: '【雙雄】登場：若我方場上有顏良，顏良與文醜各獲得 +1/+1。'
    },
    qun_xiliang: {
      id: 'qun_xiliang', name: '西涼鐵騎', type: 'GENERAL', faction: 'QUN', cost: 3, atk: 3, hp: 2, armor: 0,
      keywords: ['RUSH'], icon: '🐎', skillName: '奔襲',
      text: '【奔襲】突襲。登場：若己方糧倉 ≥ 1，消耗 1 點糧倉並獲得 +1/+1 與破甲；若我方場上有「馬騰」，額外獲得 +1 攻。'
    },
    qun_jiaxu: {
      id: 'qun_jiaxu', name: '賈詡', type: 'GENERAL', faction: 'QUN', cost: 4, atk: 2, hp: 4, armor: 0,
      keywords: ['SHROUD'], icon: '☠️', skillName: '完殺・亂武',
      activeSkill: { name: '亂武', cost: 1, maxUses: 1, desc: '迫使敵方棄1張手牌，或敵全體受1傷且-1攻（1大回合）；若無手牌則敵全體2傷' },
      text: '【完殺】帷幕。登場：指定一名敵將清除其所有正向增益（攻／甲／護衛增益）。【亂武】主動(1糧，每場限1次)：迫使敵方二選一——棄置 1 張手牌，或使其全體武將受 1 傷且 -1 攻（1大回合）；若敵方無手牌，改為對敵全體造成 2 傷。'
    },
    qun_zhangjiao: {
      id: 'qun_zhangjiao', name: '張角', type: 'GENERAL', faction: 'QUN', cost: 4, atk: 2, hp: 4, armor: 0,
      keywords: ['DEATHRATTLE'], icon: '⚡', skillName: '黃天・雷擊',
      activeSkill: { name: '雷擊', cost: 1, desc: '獻祭1名黃巾力士（或耗1糧倉），對指定敵將造3傷並回自身1血' },
      text: '【黃天】登場：在空位召喚 1 名 1/2「黃巾力士」。【雷擊】主動(1糧)：獻祭 1 名黃巾力士（或耗 1 糧倉），對指定敵將造 3 傷並回自身 1 血。遺計：對敵全體造成 1 傷。'
    },
    qun_mateng: {
      id: 'qun_mateng', name: '馬騰', type: 'GENERAL', faction: 'QUN', cost: 4, atk: 4, hp: 3, armor: 0,
      keywords: ['RUSH'], icon: '🐴', skillName: '鐵騎',
      text: '【鐵騎】攻擊護衛武將時，傷害 +1。'
    },
    qun_zhangren: {
      id: 'qun_zhangren', name: '張任', type: 'GENERAL', faction: 'QUN', cost: 4, atk: 3, hp: 4, armor: 0,
      keywords: [], icon: '🏹', skillName: '伏擊',
      text: '【伏擊】防守時若攻擊力 ≥ 攻擊者生命值，直接反殺且不受傷害。'
    },
    qun_yuanshu: {
      id: 'qun_yuanshu', name: '袁術', type: 'GENERAL', faction: 'QUN', cost: 5, atk: 5, hp: 5, armor: 0,
      keywords: [], icon: '🏺', skillName: '稱帝・眾叛',
      text: '【稱帝】登場：隨機棄 1 張手牌，自身獲得 +2/+2 與護衛。【眾叛】每回合結束：己方國力 -2。'
    },
    qun_yuanshao: {
      id: 'qun_yuanshao', name: '袁紹', type: 'GENERAL', faction: 'QUN', cost: 5, atk: 3, hp: 5, armor: 1,
      keywords: ['ARMOR'], icon: '🚩', skillName: '亂擊',
      text: '【亂擊】登場：對敵全體造成 1 傷，友方全體 +1 攻（持續 1 大回合）。'
    },
    qun_dongzhuo: {
      id: 'qun_dongzhuo', name: '董卓', type: 'GENERAL', faction: 'QUN', cost: 5, atk: 4, hp: 5, armor: 1,
      keywords: ['ARMOR'], icon: '👹', skillName: '暴政・酒池',
      activeSkill: { name: '酒池', cost: 1, maxUses: 2, desc: '每場限2次：消耗己方2點國力，回復董卓2點生命、永久+1攻並抽1張牌' },
      text: '【暴政】登場：己方國力 -3，對敵方最高攻武將造成 1 點傷害並使其 -1 攻（1大回合）。【酒池】主動(1糧，每場限2次)：消耗己方 2 點國力，回復董卓 2 點生命、使其永久 +1 攻並抽 1 張牌。'
    },
    qun_lubu: {
      id: 'qun_lubu', name: '呂布', type: 'GENERAL', faction: 'QUN', cost: 7, atk: 6, hp: 6, armor: 0,
      keywords: ['RUSH', 'PIERCE', 'KILL'], icon: '🔱', skillName: '無雙',
      text: '【無雙】突襲、破甲。斬殺：本回合可額外攻擊 1 次（每回合限 1 次），並對敵方國力造成 2 點傷害。【無謀】受到謀略牌造成的傷害 +1。'
    },
    qun_ertao: {
      id: 'qun_ertao', name: '二桃殺三士', type: 'TACTIC', faction: 'QUN', cost: 1, target: 'enemy_adjacent_pair', icon: '🍑',
      text: '指定兩名相鄰的敵方武將，各 -1 攻（1大回合）；若兩者攻擊力相同，抽 1 張牌。',
      flavor: '「二桃殺三士，誰為晏子謀。」'
    },
    qun_manli: {
      id: 'qun_manli', name: '鐵騎突襲', type: 'TACTIC', faction: 'QUN', cost: 2, target: 'enemy_general', icon: '🐎',
      text: '指定一名敵方武將造成 3 點傷害。',
      flavor: '「涼州鐵騎捲地而來，瞬息衝破前線陣列。」'
    },
    qun_wushuang: {
      id: 'qun_wushuang', name: '天下無雙', type: 'TACTIC', faction: 'QUN', cost: 3, target: 'ally_general', icon: '⚡',
      text: '指定一名友方武將獲得 +3 攻擊力與 +1 臨時護甲（持續 1 大回合）。',
      flavor: '「虎牢關前獨戰三英，畫戟所指無人能攖其鋒。」'
    },
    qun_meirenji: {
      id: 'qun_meirenji', name: '美人計', type: 'TACTIC', faction: 'QUN', cost: 3, target: 'enemy_general', icon: '🌺',
      text: '指定一名敵方武將，攻擊力 -2（2大回合）；若其為敵方最高攻武將，改為 -3 攻（2大回合）。',
      flavor: '「王允設連環美人計，呂布董卓相爭於鳳儀亭。」'
    },
    qun_huoshao: {
      id: 'qun_huoshao', name: '焚城掠地', type: 'TACTIC', faction: 'QUN', cost: 4, target: 'none', icon: '🔥',
      text: '對敵方所有武將造成 2 點傷害，並對敵方國力造成 2 點傷害。',
      flavor: '「董卓遷都長安，縱火焚燒洛陽宮室，千里焦土。」'
    },
    qun_pofuchenzhou: {
      id: 'qun_pofuchenzhou', name: '破釜沈舟', type: 'TACTIC', faction: 'QUN', cost: 2, target: 'none', icon: '🔥',
      text: '本回合所有友方武將獲得 +1 攻與破甲；本回合結束時，己方國力 -3。',
      flavor: '「破釜沈舟，百二秦關終屬楚；背水死戰，不破敵陣誓不還。」'
    },

    // ==========================================
    // 中立 NEUTRAL (6 Generals + 7 Tactics = 13 cards)
    // ==========================================

    // ==========================================
    // v3.3 NEW GENERALS (18 Cards)
    // ==========================================
    wei_yujin: {
      id: 'wei_yujin', name: '于禁', type: 'GENERAL', faction: 'WEI', cost: 2, atk: 2, hp: 4, armor: 2,
      keywords: ['ARMOR'], icon: '🛡️', skillName: '節潰',
      text: '【節潰】當于禁生命值 ≤ 1 時，永久失去護甲且攻擊力 -1（最低為 0）。'
    },
    wei_zhonghui: {
      id: 'wei_zhonghui', name: '鍾會', type: 'GENERAL', faction: 'WEI', cost: 3, atk: 3, hp: 3, armor: 0,
      keywords: ['SHROUD'], icon: '🗡️', skillName: '自立',
      text: '【自立】帷幕。回合結束時，若己方糧倉 ≥ 2，消耗 2 點糧倉，使鍾會永久獲得 +2/+2、破甲並抽 1 張牌（每場遊戲限觸發 1 次）。'
    },
    wei_lidian: {
      id: 'wei_lidian', name: '李典', type: 'GENERAL', faction: 'WEI', cost: 2, atk: 1, hp: 4, armor: 1,
      keywords: ['ARMOR', 'GUARD', 'DEATHRATTLE'], icon: '🏯', skillName: '恂恂',
      text: '【恂恂】護衛。遺計：往己方糧倉存入 1 點糧草，並使相鄰友軍獲得 +1 攻與 +1 臨時護甲（1 大回合）。'
    },
    wei_xiahouyuan: {
      id: 'wei_xiahouyuan', name: '夏侯淵', type: 'GENERAL', faction: 'WEI', cost: 3, atk: 3, hp: 3, armor: 0,
      keywords: ['RUSH'], icon: '🐎', skillName: '虎步',
      text: '【虎步】突襲。登場：若敵方場上武將數 ≥ 我方，夏侯淵本回合獲得 +1 攻與連擊。'
    },

    shu_liubei: {
      id: 'shu_liubei', name: '劉備', type: 'GENERAL', faction: 'SHU', cost: 6, atk: 2, hp: 6, armor: 1,
      keywords: ['ARMOR'], icon: '👑', skillName: '昭烈・激將',
      text: '【昭烈】登場：所有友方武將獲得 +1/+1；若場上有「關羽」或「張飛」，額外回復己方國力 2 點並抽 1 張牌。【激將】相鄰友軍發動攻擊時，本回合攻擊力 +1。'
    },
    shu_liushan: {
      id: 'shu_liushan', name: '劉禪', type: 'GENERAL', faction: 'SHU', cost: 2, atk: 1, hp: 4, armor: 0,
      keywords: [], icon: '🏮', skillName: '放權',
      activeSkill: { name: '放權', cost: 0, maxUses: 2, desc: '本回合無法攻擊，+1臨時糧草並使友將+1攻（孔明/姜維額外抽1牌）' },
      text: '【放權】主動(0糧，每場限 2 次)：劉禪本回合無法攻擊，使己方本回合有額外 1 點臨時糧草並使一名友方武將本回合 +1 攻；若目標為「諸葛亮」或「姜維」，額外抽 1 張牌。'
    },
    shu_menghuo: {
      id: 'shu_menghuo', name: '孟獲', type: 'GENERAL', faction: 'SHU', cost: 5, atk: 4, hp: 5, armor: 0,
      keywords: ['DEATHRATTLE'], icon: '🐘', skillName: '再起',
      text: '【再起】遺計：若己方國力 ≥ 17，在原位重新召喚 1 名 2/3/0、無遺計的「孟獲」。'
    },
    shu_masu: {
      id: 'shu_masu', name: '馬謖', type: 'GENERAL', faction: 'SHU', cost: 3, atk: 2, hp: 3, armor: 0,
      keywords: [], icon: '📜', skillName: '心戰・才氣',
      text: '【心戰】登場：查看敵方隨機 2 張手牌；若其中包含謀略牌，抽 1 張牌並對敵方最高攻武將造成 1 點傷害。【才氣】每回合我方打出的第一張謀略牌費用 -1（最低為 1）。'
    },
    shu_liyan: {
      id: 'shu_liyan', name: '李嚴', type: 'GENERAL', faction: 'SHU', cost: 4, atk: 2, hp: 4, armor: 1,
      keywords: ['ARMOR'], icon: '🌾', skillName: '督糧',
      activeSkill: { name: '督糧', cost: 0, desc: '耗1糧倉獲2臨時糧草；若無糧倉則存1糧倉' },
      text: '【督糧】登場：往己方糧倉存入 2 點糧草。主動(0糧)：若己方糧倉 ≥ 1，消耗 1 點糧倉獲得 2 點臨時糧草；否則存 1 點糧倉。在場時糧倉上限 +1（4點）；回合結束糧倉為 0 則國力 -1。'
    },

    wu_dingfeng: {
      id: 'wu_dingfeng', name: '丁奉', type: 'GENERAL', faction: 'WU', cost: 2, atk: 2, hp: 2, armor: 0,
      keywords: ['RUSH'], icon: '🗡️', skillName: '短兵',
      text: '【短兵】突襲。攻擊擁有護甲或護衛的敵方武將時，本回合 +2 攻並獲得破甲。'
    },
    wu_xusheng: {
      id: 'wu_xusheng', name: '徐盛', type: 'GENERAL', faction: 'WU', cost: 4, atk: 3, hp: 4, armor: 1,
      keywords: ['ARMOR', 'GUARD'], icon: '🏯', skillName: '疑城・破軍',
      text: '【疑城】護衛。登場：若我方手牌 ≥ 4 張，獲得 +2 臨時護甲（2大回合）與帷幕（1大回合）。【破軍】登場：清除指定敵將護甲並凍結下回合；若目標為護衛則額外造成 2 傷。'
    },
    wu_guyong: {
      id: 'wu_guyong', name: '顧雍', type: 'GENERAL', faction: 'WU', cost: 2, atk: 1, hp: 4, armor: 0,
      keywords: [], icon: '📖', skillName: '慎行',
      activeSkill: { name: '慎行', cost: 1, desc: '棄1手牌，存1糧倉抽1牌（棄謀略改抽2牌）' },
      text: '【慎行】主動(1糧)：棄 1 張手牌（洗回牌庫），往己方糧倉存入 1 點糧草並抽 1 張牌；若棄置的是謀略牌，改為抽 2 張牌。'
    },
    wu_xiaoqiao: {
      id: 'wu_xiaoqiao', name: '小喬', type: 'GENERAL', faction: 'WU', cost: 3, atk: 1, hp: 4, armor: 0,
      keywords: [], icon: '🌺', skillName: '天香',
      text: '【天香】每當小喬受到普通攻擊傷害時，傷害 -1（最低 0），並對敵方最高攻武將施加灼燒（持續 2 回合）；若我方場上有「周瑜」，額外抽 1 張牌。'
    },
    wu_zhangzhao: {
      id: 'wu_zhangzhao', name: '張昭', type: 'GENERAL', faction: 'WU', cost: 3, atk: 1, hp: 5, armor: 1,
      keywords: ['ARMOR'], icon: '🏛️', skillName: '固政',
      text: '【固政】每當我方棄置手牌時，回復己方國力 1 點並往己方糧倉存入 1 點糧草（每回合限 1 次）。登場：可棄 1 張牌（洗回牌庫）並抽 1 張牌；若我方場上有「張紘」，抽 1 張牌。'
    },

    qun_jiling: {
      id: 'qun_jiling', name: '紀靈', type: 'GENERAL', faction: 'QUN', cost: 3, atk: 3, hp: 4, armor: 0,
      keywords: [], icon: '🔱', skillName: '雙刃',
      text: '【雙刃】每當紀靈主動攻擊敵方武將時，同時對目標相鄰的敵方武將造成 1 點傷害；若主目標陣亡，額外對敵方國力造成 1 點傷害。'
    },
    qun_tianfeng: {
      id: 'qun_tianfeng', name: '田豐', type: 'GENERAL', faction: 'QUN', cost: 1, atk: 1, hp: 2, armor: 0,
      keywords: ['DEATHRATTLE'], icon: '📜', skillName: '死諫',
      text: '【死諫】遺計：抽 1 張牌；若陣亡時我方手牌數為 0，改為抽 2 張牌並對敵方最高攻武將造成 2 點傷害。'
    },
    qun_gaoshun: {
      id: 'qun_gaoshun', name: '高順', type: 'GENERAL', faction: 'QUN', cost: 4, atk: 4, hp: 4, armor: 1,
      keywords: ['ARMOR', 'PIERCE'], icon: '⚔️', skillName: '陷陣',
      text: '【陷陣】破甲。攻擊護衛武將或敵方國力時，傷害 +1；若我方場上有「呂布」，高順獲得突襲。'
    },
    qun_jushou: {
      id: 'qun_jushou', name: '沮授', type: 'GENERAL', faction: 'QUN', cost: 3, atk: 2, hp: 4, armor: 0,
      keywords: [], icon: '🧭', skillName: '漸營',
      text: '【漸營】每當我方在單一回合內打出第 2 張牌時，抽 1 張牌並獲得 1 點臨時糧草；在單一回合內打出第 3 張牌時，使全友軍 +0/+1。'
    },
    // ==========================================
    // v3.6 陣營精銳兵種 (6張)
    // ==========================================
    shu_baier: {
      id: 'shu_baier', name: '白毦兵', type: 'GENERAL', faction: 'SHU', cost: 2, atk: 2, hp: 3, armor: 1,
      keywords: ['ARMOR', 'GUARD'], icon: '🛡️', skillName: '護駕',
      text: '【護駕】護衛。相鄰蜀將每回合首次受到的技能／謀略傷害 -1；若相鄰為「劉備」，白毦兵永久 +0/+2。'
    },
    shu_wudang: {
      id: 'shu_wudang', name: '無當飛軍', type: 'GENERAL', faction: 'SHU', cost: 2, atk: 2, hp: 2, armor: 0,
      keywords: ['SNIPE'], icon: '🏹', skillName: '飛矢',
      text: '【飛矢】狙擊。攻擊擁有護甲的敵將時本次攻擊獲得破甲；若場上有「王平」，登場抽 1 張牌。'
    },
    wei_qingzhou: {
      id: 'wei_qingzhou', name: '青州兵', type: 'GENERAL', faction: 'WEI', cost: 1, atk: 1, hp: 3, armor: 0,
      keywords: ['DEATHRATTLE'], icon: '🌾', skillName: '屯戍',
      text: '【屯戍】遺計：往己方糧倉存入 1 點糧草，並使隨機一名友軍獲得 +1 臨時護甲（1大回合）。'
    },
    wei_hubao: {
      id: 'wei_hubao', name: '虎豹騎', type: 'GENERAL', faction: 'WEI', cost: 3, atk: 3, hp: 3, armor: 1,
      keywords: ['RUSH', 'ARMOR'], icon: '🐎', skillName: '鐵騎突陣',
      text: '【鐵騎突陣】突襲、護甲。攻擊正處於減攻狀態的敵方武將時，本次傷害 +2。'
    },
    wu_jinfan: {
      id: 'wu_jinfan', name: '錦帆賊', type: 'GENERAL', faction: 'WU', cost: 2, atk: 2, hp: 2, armor: 0,
      keywords: ['RUSH'], icon: '⛵', skillName: '劫掠',
      text: '【劫掠】突襲。造成傷害後，若目標帶有「灼燒」，抽 1 張牌（每回合限 1 次）。'
    },
    wu_danyang: {
      id: 'wu_danyang', name: '丹陽兵', type: 'GENERAL', faction: 'WU', cost: 2, atk: 2, hp: 3, armor: 1,
      keywords: ['ARMOR'], icon: '⚔️', skillName: '死士',
      text: '【死士】護甲。每當我方打出謀略牌時，丹陽兵本回合獲得 +1 攻並獲得「護衛」。'
    },

    neu_chengong: {
      id: 'neu_chengong', name: '陳宮', type: 'GENERAL', faction: 'NEU', cost: 2, atk: 2, hp: 3, armor: 0,
      keywords: [], icon: '📜', skillName: '明策',
      text: '【明策】登場（二選一）：① 指定一名其他友方武將，本回合獲得 +1 攻且本次攻擊獲得破甲（無其他友軍則不可選）；② 自選「往己方糧倉存入 1 點糧草」或「消耗 1 點糧倉抽 1 張牌」。'
    },
    neu_huatuo: {
      id: 'neu_huatuo', name: '華佗', type: 'GENERAL', faction: 'NEU', cost: 4, atk: 1, hp: 4, armor: 0,
      keywords: [], icon: '🌿', skillName: '青囊',
      activeSkill: { name: '青囊', cost: 1, desc: '二選一：回復國力 2 點／全友軍回復 2 血（不超過上限）' },
      text: '【青囊】主動(1糧，二選一)：回復己方國力 2 點／回復所有友方武將 2 點生命（回復生命，不超過生命上限）。'
    },
    neu_tuntian: {
      id: 'neu_tuntian', name: '屯田積糧', type: 'TACTIC', faction: 'NEU', cost: 2, target: 'none', icon: '🌾',
      text: '己方糧草上限與當前最大糧草各 +1（個人上限最高 10）。',
      flavor: '「屯田於許下，歲得穀百萬斛，軍國之資足矣。」'
    },
    neu_huanwei: {
      id: 'neu_huanwei', name: '移形換位', type: 'TACTIC', faction: 'NEU', cost: 1, target: 'ally_general', icon: '🔄',
      text: '將指定友方武將與 3 號位互換（若已在 3 號位則與 2 號位互換），獲 +2 臨時護甲與護衛（1大回合）。',
      flavor: '「陣勢隨敵而變，奇正相生若環之無端。」'
    },
    neu_anfuminxin: {
      id: 'neu_anfuminxin', name: '安撫民心', type: 'TACTIC', faction: 'NEU', cost: 2, target: 'none', icon: '🏮',
      text: '回復己方國力 4 點。',
      flavor: '「得民心者得天下，輕徭薄賦以養生息。」'
    },
    neu_guwu: {
      id: 'neu_guwu', name: '擂鼓助威', type: 'TACTIC', faction: 'NEU', cost: 2, target: 'ally_general', icon: '🥁',
      text: '指定一名友方武將獲得 +2/+2。',
      flavor: '「一鼓作氣，三軍士氣大振。」'
    },
    neu_pojia: {
      id: 'neu_pojia', name: '破甲強弩', type: 'TACTIC', faction: 'NEU', cost: 2, target: 'enemy_general', icon: '🎯',
      text: '指定一名敵方武將，清除其當前護甲並造成 2 點傷害。',
      flavor: '「連弩穿鐵甲，百步破堅陣。」'
    },
    neu_fudichouxin: {
      id: 'neu_fudichouxin', name: '釜底抽薪', type: 'TACTIC', faction: 'NEU', cost: 2, target: 'enemy_general', icon: '🪓',
      text: '指定一名敵方武將，使其沉默（失去技能）1 大回合並清除所有正向增益（攻／護甲／護衛增益），並抽 1 張牌。',
      flavor: '「揚湯止沸，不如釜底抽薪。」'
    },
    neu_jianyu: {
      id: 'neu_jianyu', name: '萬箭齊發', type: 'TACTIC', faction: 'NEU', cost: 3, target: 'none', icon: '🏹',
      text: '對敵方所有武將造成 1 點傷害，並抽 1 張牌。',
      flavor: '「箭如飛蝗蔽天日，敵陣一時難立。」'
    }
,
    // ==========================================
    // v3.8 新增九位武將 (EXPANSION)
    // ==========================================
    shu_huangyueying: {
      id: 'shu_huangyueying', name: '黃月英', type: 'GENERAL', faction: 'SHU', cost: 3, atk: 2, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: [], icon: '⚙️', skillName: '集智・巧械',
      text: '【集智】每當我方打出謀略牌時，往己方糧倉存入 1 點糧草並抽 1 張牌（每回合限 1 次）。【巧械】登場：若我方場上有「諸葛亮」，本回合我方打出的第一張謀略牌費用 -1（最低 0）並使黃月英獲得「帷幕」。'
    },
    shu_pangtong: {
      id: 'shu_pangtong', name: '龐統', type: 'GENERAL', faction: 'SHU', cost: 5, atk: 3, hp: 4, armor: 1,
      set: 'EXPANSION', keywords: ['ARMOR'], icon: '🔥', skillName: '連環・獻策',
      activeSkill: { name: '連環', cost: 1, maxUses: 2, desc: '指定一名敵將施加「鐵索」（2大回合），受傷時左右相鄰敵將同步受 1 傷' },
      text: '【連環】主動(1糧，每場限 2 次)：指定一名敵方武將施加「鐵索」（2 大回合）；每當該目標受到傷害時，其左右相鄰敵將同步承受 1 點濺射傷害。【獻策】登場：選擇敵方一名武將 -1 攻（2 大回合）並造成 2 點傷害，並同時施加「鐵索」；若場上有「諸葛亮」，額外抽 1 張牌。'
    },
    wei_zhenji: {
      id: 'wei_zhenji', name: '甄姬', type: 'GENERAL', faction: 'WEI', cost: 3, atk: 2, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: ['SHROUD'], icon: '🌙', skillName: '傾城・傾國',
      activeSkill: { name: '傾國', cost: 1, desc: '使敵方最高攻武將 -2 攻（1大回合）' },
      text: '【傾城】帷幕。每當敵方武將被施加減攻效果時，使隨機一名友方武將獲得 +1 臨時護甲（每回合限 2 次）。【傾國】主動(1糧，每回合限 1 次)：使敵方最高攻武將 -2 攻（1 大回合）。'
    },
    wei_xunyu: {
      id: 'wei_xunyu', name: '荀彧', type: 'GENERAL', faction: 'WEI', cost: 5, atk: 2, hp: 5, armor: 1,
      set: 'EXPANSION', keywords: ['ARMOR'], icon: '📜', skillName: '王佐・驅虎',
      activeSkill: { name: '驅虎', cost: 1, maxUses: 2, desc: '指定一名敵將對相鄰敵將造成等同自身攻擊力傷害（無相鄰則受2傷且-2攻2大回合）' },
      text: '【王佐】登場：己方個人糧草上限 +1（最高 10）並往糧倉存入 1 點糧草；若場上有「曹操」，額外抽 1 張牌。【驅虎】主動(1糧，每場限 2 次)：指定一名敵將，使其對相鄰的另一名敵將造成等同於自身攻擊力的傷害（無相鄰敵將則改為對其造成 2 傷並 -2 攻 2 大回合）。'
    },
    wu_sunshangxiang: {
      id: 'wu_sunshangxiang', name: '孫尚香', type: 'GENERAL', faction: 'WU', cost: 4, atk: 2, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: ['SNIPE'], icon: '🏹', skillName: '梟姬・結姻',
      activeSkill: { name: '結姻', cost: 1, desc: '棄1張手牌(洗回牌庫)，自身與一名受傷友軍各回2血並本回合+1攻；若目標為蜀將額外抽1牌' },
      text: '【梟姬】狙擊。每當我方打出謀略牌或對孫尚香施加正向增益時，孫尚香永久獲得 +1 攻（每回合限 1 次）。登場：若我方手牌 ≥ 5 張，本回合獲得「突襲」。【結姻】主動(1糧，每回合限 1 次)：棄 1 張手牌（洗回牌庫），使自身與一名受傷友方武將各回復 2 點生命並本回合 +1 攻；若目標為蜀武將，額外抽 1 張牌。'
    },
    wu_lusu: {
      id: 'wu_lusu', name: '魯肅', type: 'GENERAL', faction: 'WU', cost: 4, atk: 2, hp: 5, armor: 1,
      set: 'EXPANSION', keywords: ['ARMOR'], icon: '🤝', skillName: '好施・締盟',
      activeSkill: { name: '締盟', cost: 1, maxUses: 2, desc: '棄1張手牌(洗回牌庫)，迫敵隨機棄1牌並抽1牌；棄謀略牌則敵失1糧倉' },
      text: '【好施】登場：雙方各抽 1 張牌；若結算後我方手牌數 > 敵方，往己方糧倉存入 1 點糧草並使相鄰友軍 +1/+1。【締盟】主動(1糧，每場限 2 次)：棄 1 張手牌（洗回牌庫），迫使敵方隨機棄 1 張手牌並抽 1 張牌；若我方棄置謀略牌，敵方額外失去 1 點糧倉。'
    },
    qun_hetaihou: {
      id: 'qun_hetaihou', name: '何太后', type: 'GENERAL', faction: 'QUN', cost: 2, atk: 1, hp: 3, armor: 0,
      set: 'EXPANSION', keywords: [], icon: '🧪', skillName: '鴆毒・戚亂',
      activeSkill: { name: '戚亂', cost: 1, maxUses: 2, desc: '二選一：①耗3國力對全中毒敵將造1傷並抽1牌(擊殺回2國力) ②耗1國力對敵將施毒' },
      text: '【鴆毒】登場：對指定敵方武將施加「中毒」（每回合扣 1 血且攻擊力 -1，持續 2 回合）。【戚亂】主動(1糧，每場限 2 次)：1. 消耗己方 3 點國力，對所有「中毒」敵將造成 1 點傷害並抽 1 張牌，若擊殺目標，回復己方國力 2 點；2. 消耗己方 1 點國力，對指定敵方武將施加「中毒」（不能疊加）。'
    },
    qun_zhangxiu: {
      id: 'qun_zhangxiu', name: '張繡', type: 'GENERAL', faction: 'QUN', cost: 5, atk: 4, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: ['RUSH', 'SNIPE'], icon: '🔱', skillName: '雄亂',
      activeSkill: { name: '雄亂', cost: 1, maxUses: 1, desc: '本回合封鎖敵方全體護衛與主動技，自身+2攻；回合結束後自身陷入永久沉默' },
      text: '【雄亂】突襲、狙擊。主動(1糧，每場限 1 次)：本回合封鎖敵方所有武將的「護衛」與主動技，自身 +2 攻，但回合結束後自身陷入永久沉默。'
    },
    qun_liru: {
      id: 'qun_liru', name: '李儒', type: 'GENERAL', faction: 'QUN', cost: 4, atk: 2, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: [], icon: '☠️', skillName: '滅計・輔虐',
      text: '【滅計】登場：查看敵方隨機 2 張手牌，指定其中 1 張謀略牌使其費用 +2（2 大回合；若無謀略牌則使敵最高攻中毒 2 回合）。【輔虐】若場上有「董卓」，李儒獲得「帷幕」，且董卓發動【暴政】或【酒池】時國力消耗 -1。'
    },

    // ==========================================
    // v4.4 擴展版新武將 (8張)
    // ==========================================
    wei_caozhang: {
      id: 'wei_caozhang', name: '曹彰', type: 'GENERAL', faction: 'WEI', cost: 4, atk: 4, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: ['RUSH', 'DEATHRATTLE'], icon: '🦁', skillName: '將馳',
      activeSkill: { name: '將馳', cost: 1, desc: '限攻擊前（每回限1次）：① 本回+1攻、回合末自損1血（無視護甲）；② 本回無法攻擊，+2臨時護甲並抽1牌' },
      text: '【將馳】突襲。主動（1 糧，每回合限 1 次，限攻擊前）：① 本回合 +1 攻，回合末自損 1 血（無視護甲）；② 本回合無法攻擊，改獲 +2 臨時護甲（1 大回合）並抽 1 牌。遺計：放一張《虎豹騎》入手牌。'
    },
    wei_chengyu: {
      id: 'wei_chengyu', name: '程昱', type: 'GENERAL', faction: 'WEI', cost: 5, atk: 2, hp: 5, armor: 1,
      set: 'EXPANSION', keywords: ['ARMOR', 'SHROUD'], icon: '🦅', skillName: '設伏・賁育',
      activeSkill: { name: '賁育', cost: 1, maxUses: 1, desc: '（限1次）對 1 名攻擊力 ≤ 2 敵將造 3 傷，並使敵下回合糧草收入 -1' },
      text: '【設伏】帷幕。登場：敵方正面及相鄰敵將 -1 攻（2 大回合）並扣敵 1 糧倉（無糧倉則各造 1 傷）。【賁育】主動（1 糧，每場限 1 次）：對 1 名攻擊力 ≤ 2 的敵將造 3 傷並使敵下回合糧草收入 -1。'
    },
    shu_zhurong: {
      id: 'shu_zhurong', name: '祝融', type: 'GENERAL', faction: 'SHU', cost: 4, atk: 3, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: ['SNIPE'], icon: '🔥', skillName: '烈刃・巨象',
      text: '【烈刃】狙擊。每次主動攻擊敵將後施加「灼燒」（2 回合）；若目標原已灼燒，本次攻擊傷害 +2。【巨象】登場：對敵正面敵將造 1 傷並灼燒（2 回合）；場上有「孟獲」時永久 +1/+1 且本回合獲「突襲」。'
    },
    shu_mizhu: {
      id: 'shu_mizhu', name: '糜竺', type: 'GENERAL', faction: 'SHU', cost: 2, atk: 1, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: [], icon: '💰', skillName: '資助・散財',
      activeSkill: { name: '散財', cost: 1, maxUses: 2, desc: '（限2次）指定 1 名友將永久 +1/+1 並回國力 1 點（蜀將再獲 +1 臨時護甲 1 大回合）' },
      text: '【資助】登場：本回合獲得 +1 臨時糧草並回己方國力 2 點；場上有「劉備」額外抽 1 牌。【散財】主動（1 糧，每場限 2 次）：指定 1 名友將永久 +1/+1 並回國力 1 點（蜀將再獲 +1 臨時護甲 1 大回合）。'
    },
    wu_zhugeke: {
      id: 'wu_zhugeke', name: '諸葛恪', type: 'GENERAL', faction: 'WU', cost: 3, atk: 3, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: [], icon: '📜', skillName: '專權',
      activeSkill: { name: '專權', cost: 1, maxUses: 2, desc: '（限2次）選棄 1～2 張手牌洗回牌庫，每棄 1 張對敵全體武將造 1 傷（未擊殺則己方國力 -1）' },
      text: '【專權】主動（1 糧，每場限 2 次）：選棄 1～2 張手牌（洗回牌庫），每棄 1 張對敵方全體武將造成 1 點傷害；若本次未擊殺任何敵將，己方國力 -1。'
    },
    wu_sunjian: {
      id: 'wu_sunjian', name: '孫堅', type: 'GENERAL', faction: 'WU', cost: 5, atk: 4, hp: 5, armor: 0,
      set: 'EXPANSION', keywords: ['RUSH', 'PIERCE', 'DEATHRATTLE'], icon: '🐯', skillName: '破虜・英魂',
      text: '【破虜】突襲、破甲。登場：若己方國力 ≤ 16 或低於敵方，自身永久 +1/+1 且相鄰友軍本回合 +1 攻。【英魂】遺計：抽 1 牌並使隨機友將永久 +1/+1（場上有孫策／孫權／孫尚香改為全友軍本回合 +1 攻並存 1 糧倉）。'
    },
    qun_kuailiang: {
      id: 'qun_kuailiang', name: '蒯良', type: 'GENERAL', faction: 'QUN', cost: 3, atk: 2, hp: 4, armor: 0,
      set: 'EXPANSION', keywords: [], icon: '🧭', skillName: '治荊・審時',
      activeSkill: { name: '審時', cost: 1, maxUses: 2, desc: '（限2次）己方國力 ≤ 敵方：抽 2 牌且敵最高攻 -1 攻（2 大回合）；否則存 1 糧倉並使 1 友將 +0/+2' },
      text: '【治荊】登場：回己方國力 2 點，使生命最低的友將獲 +2 臨時護甲（1 大回合）。【審時】主動（1 糧，每場限 2 次）：己方國力 ≤ 敵方時抽 2 牌並使敵最高攻 -1 攻（2 大回合）；否則存 1 糧倉並使 1 友將永久 +0/+2。'
    },
    qun_chendeng: {
      id: 'qun_chendeng', name: '陳登', type: 'GENERAL', faction: 'QUN', cost: 2, atk: 2, hp: 3, armor: 0,
      set: 'EXPANSION', keywords: [], icon: '🌊', skillName: '湖海・周旋',
      text: '【湖海】位於邊翼（1／5 號位）時獲「帷幕」。【周旋】登場（二選一）：① 存 1 糧倉並使相鄰友軍本回合 +1 攻；② 指定 1 名敵將下回合無法攻擊，敵抽 1 牌（敵場 ≤ 2 將時不觸發敵抽牌）。'
    }

  };


  // v3.8: 基本版 (BASIC) 與擴展版 (EXPANSION) 卡池分級
  // 確保所有預設起手卡組 (STARTER_DECKS) 皆為基本版，進階機制、勢力精銳兵種與 v3.8 新武將歸入擴展版
  const EXPANSION_CARD_IDS = new Set([
    // v3.8 九位新武將
    'shu_huangyueying', 'shu_pangtong', 'wei_zhenji', 'wei_xunyu',
    'wu_sunshangxiang', 'wu_lusu', 'qun_hetaihou', 'qun_zhangxiu', 'qun_liru',
    // v3.6 勢力精銳兵種
    'shu_baier', 'shu_wudang', 'wei_qingzhou', 'wei_hubao', 'wu_jinfan', 'wu_danyang',
    // 進階連動／高複雜度武將與謀略
    'shu_liushan', 'shu_masu', 'shu_liyan', 'shu_menghuo', 'shu_liubei',
    'wei_yujin', 'wei_lidian', 'wei_zhonghui', 'wei_simayi', 'wei_dengai',
    'wu_dingfeng', 'wu_guyong', 'wu_xiaoqiao', 'wu_zhangzhao', 'wu_xusheng', 'wu_luxun',
    'qun_jiling', 'qun_jushou', 'qun_jiaxu', 'qun_zhangjiao', 'qun_gaoshun', 'qun_yuanshu',
    'qun_pofuchenzhou', 'neu_fudichouxin', 'neu_tuntian',
    // v4.4 新武將
    'wei_caozhang', 'wei_chengyu', 'shu_zhurong', 'shu_mizhu',
    'wu_zhugeke', 'wu_sunjian', 'qun_kuailiang', 'qun_chendeng'
  ]);

  const SSR_CARD_IDS = new Set([
    'shu_zhugeliang', 'shu_liubei', 'shu_guanyu', 'shu_machao',
    'wei_caocao', 'wei_simayi', 'wei_xunyu',
    'wu_zhouyu', 'wu_luxun', 'wu_sunquan',
    'qun_lubu', 'qun_dongzhuo', 'qun_yuanshao', 'qun_zhangjiao'
  ]);

  const SR_CARD_IDS = new Set([
    'shu_zhaoyun', 'shu_zhangfei', 'shu_huangzhong', 'shu_jiangwei', 'shu_pangtong', 'shu_menghuo', 'shu_taoyuan', 'shu_kongcheng', 'shu_zhurong',
    'wei_xuchu', 'wei_dianwei', 'wei_zhangliao', 'wei_guojia', 'wei_xunyou', 'wei_xietianzi', 'wei_caozhang', 'wei_chengyu',
    'wu_sunshangxiang', 'wu_sunce', 'wu_sunjian', 'wu_zhoutai', 'wu_lusu', 'wu_huogong', 'wu_lianhuan',
    'qun_jiaxu', 'qun_diaochan', 'qun_zhangxiu', 'qun_yuanshu', 'qun_wushuang'
  ]);

  const R_CARD_IDS = new Set([
    'shu_weiyan', 'shu_fazheng', 'shu_guanping', 'shu_wangping', 'shu_huangyueying', 'shu_liyan', 'shu_mizhu', 'shu_guagu', 'shu_muniuliuma', 'shu_jushui', 'shu_beifa',
    'wei_xuhuang', 'wei_caoren', 'wei_xiahoudun', 'wei_dengai', 'wei_zhanghe', 'wei_zhenji', 'wei_xiahouyuan', 'wei_zhonghui', 'wei_duanliang', 'wei_jianbi', 'wei_quhu', 'wei_guandu',
    'wu_ganning', 'wu_taishici', 'wu_lumeng', 'wu_huanggai', 'wu_xiaoqiao', 'wu_xusheng', 'wu_zhugeke', 'wu_dongfeng', 'wu_jiangdong',
    'qun_huaxiong', 'qun_yanliang', 'qun_wenchou', 'qun_liru', 'qun_gaoshun', 'qun_mateng', 'qun_kuailiang', 'qun_chendeng', 'qun_meirenji', 'qun_huoshao',
    'neu_huatuo', 'neu_jianyu'
  ]);

  Object.values(CARD_DB).forEach(c => {
    if (!Array.isArray(c.modes)) c.modes = ['1v1', 'expedition'];
    if (c.token) {
      c.set = 'BASIC';
      if (!c.rarity) c.rarity = 'TOKEN';
    } else {
      if (!c.set) {
        c.set = EXPANSION_CARD_IDS.has(c.id) ? 'EXPANSION' : 'BASIC';
      }
      if (!c.rarity) {
        if (SSR_CARD_IDS.has(c.id)) c.rarity = 'SSR';
        else if (SR_CARD_IDS.has(c.id)) c.rarity = 'SR';
        else if (R_CARD_IDS.has(c.id)) c.rarity = 'R';
        else c.rarity = 'N';
      }
    }
  });

  function getCardsForMode(mode = '1v1', includeTokens = false) {
    return Object.values(CARD_DB).filter(c => {
      if (!c) return false;
      if (!includeTokens && c.token) return false;
      if (Array.isArray(c.modes) && !c.modes.includes(mode)) return false;
      return true;
    });
  }

  function isBasicCard(cardOrId) {
    const c = typeof cardOrId === 'string' ? CARD_DB[cardOrId] : cardOrId;
    return Boolean(c && c.set !== 'EXPANSION');
  }

  function buildBasicDeckForFaction(faction) {
    // 優先使用該勢力全基本版卡池自動構築穩定 30 張基本卡組
    const pool = getCardsForMode('1v1', false).filter(c => c.set === 'BASIC' && (c.faction === faction || c.faction === 'NEU'));
    const facGenerals = pool.filter(c => c.faction === faction && c.type === 'GENERAL').sort((a, b) => a.cost - b.cost);
    const facTactics = pool.filter(c => c.faction === faction && c.type === 'TACTIC').sort((a, b) => a.cost - b.cost);
    const neuCards = pool.filter(c => c.faction === 'NEU').sort((a, b) => a.cost - b.cost);
    const deck = [];
    const counts = {};
    const add = (id) => {
      if (deck.length >= DECK_SIZE) return false;
      if ((counts[id] || 0) >= MAX_COPIES) return false;
      counts[id] = (counts[id] || 0) + 1;
      deck.push(id);
      return true;
    };
    // 1. 先塞入各費基本武將（低中費各 2 張，高費各 1 張）
    for (const c of facGenerals) {
      add(c.id);
      if (c.cost <= 4) add(c.id);
    }
    // 2. 塞入基本謀略牌
    for (const c of facTactics) {
      add(c.id);
      if (c.cost <= 3 && deck.length < 26) add(c.id);
    }
    // 3. 補齊中立基本牌或高費第 2 張
    for (const c of neuCards) {
      add(c.id);
    }
    for (const c of facGenerals) add(c.id);
    for (const c of facTactics) add(c.id);
    for (const c of neuCards) add(c.id);
    return deck.slice(0, DECK_SIZE);
  }

  const STARTER_DECKS = {
    SHU: [
      'shu_liaohua', 'shu_liaohua',
      'shu_guanping', 'shu_guanping',
      'shu_fazheng', 'shu_fazheng',
      'shu_wangping', 'shu_wangping',
      'shu_weiyan', 'shu_huangzhong',
      'shu_zhaoyun', 'shu_zhaoyun',
      'shu_zhangfei', 'shu_zhangfei',
      'shu_guanyu', 'shu_jiangwei',
      'shu_machao', 'shu_zhugeliang',
      'shu_muniuliuma', 'shu_muniuliuma',
      'shu_taoyuan', 'shu_jushui',
      'shu_kongcheng', 'shu_beifa',
      'shu_baier', 'shu_wudang',
      'shu_guagu', 'neu_fudichouxin',
      'neu_pojia', 'neu_huanwei'
    ],
    WEI: [
      'wei_yuejin', 'wei_yuejin',
      'wei_xuhuang', 'wei_xuhuang',
      'wei_guojia', 'wei_guojia',
      'wei_caoren', 'wei_caoren',
      'wei_zhangliao', 'wei_zhanghe',
      'wei_xunyou', 'wei_dengai',
      'wei_xiahoudun', 'wei_dianwei',
      'wei_xuchu', 'wei_simayi',
      'wei_caocao', 'wei_caocao',
      'wei_xietianzi', 'wei_xietianzi',
      'wei_duanliang', 'wei_jianbi',
      'wei_quhu', 'wei_quhu',
      'wei_guandu', 'wei_wangmei',
      'neu_huatuo', 'neu_tuntian',
      'neu_pojia', 'neu_huanwei'
    ],
    WU: [
      'wu_lingtong', 'wu_lingtong',
      'wu_huanggai', 'wu_huanggai',
      'wu_ganning', 'wu_taishici',
      'wu_zhugejin', 'wu_zhanghong',
      'wu_zhanghong', 'wu_lumeng',
      'wu_sunce', 'wu_sunce',
      'wu_zhouyu', 'wu_sunquan',
      'wu_zhoutai', 'wu_luxun',
      'wu_shensu', 'wu_shensu',
      'wu_lianhuan', 'wu_lianhuan',
      'wu_dongfeng', 'wu_huogong',
      'wu_huogong', 'wu_jiangdong',
      'wu_kurouji', 'neu_tuntian',
      'neu_fudichouxin', 'neu_anfuminxin',
      'neu_pojia', 'neu_jianyu'
    ],
    QUN: [
      'qun_huaxiong', 'qun_huaxiong',
      'qun_diaochan', 'qun_diaochan',
      'qun_yanliang', 'qun_yanliang',
      'qun_wenchou', 'qun_wenchou',
      'qun_xiliang', 'qun_xiliang',
      'qun_jiaxu', 'qun_zhangjiao',
      'qun_mateng', 'qun_zhangren',
      'qun_yuanshu', 'qun_yuanshao',
      'qun_dongzhuo', 'qun_lubu',
      'qun_manli', 'qun_manli',
      'qun_ertao', 'qun_meirenji',
      'qun_huoshao', 'qun_huoshao',
      'qun_tianfeng', 'neu_chengong',
      'neu_chengong', 'neu_tuntian',
      'neu_pojia', 'neu_jianyu'
    ]
  };

  function validateDeck(faction, cardIds, subFaction = null) {
    const errors = [];
    if (!FACTION_LIST.includes(faction)) {
      errors.push('必須選擇有效的主陣營（蜀、魏、吳、群）。');
    }
    if (subFaction && (!FACTION_LIST.includes(subFaction) || subFaction === faction)) {
      errors.push('副陣營必須與主陣營不同且為有效陣營。');
    }
    if (!Array.isArray(cardIds) || cardIds.length !== DECK_SIZE) {
      errors.push(`卡組必須剛好為 ${DECK_SIZE} 張（目前 ${cardIds ? cardIds.length : 0} 張）。`);
    }
    const counts = {};
    const subFactionsFound = new Set();
    let subCount = 0;

    for (const id of (cardIds || [])) {
      const card = CARD_DB[id];
      if (!card || card.token) {
        errors.push(`無效卡牌：${id}`);
        continue;
      }
      if (Array.isArray(card.modes) && !card.modes.includes('1v1')) {
        errors.push(`【${card.name}】為北伐專屬卡牌，不可帶入 1v1 對戰卡組。`);
        continue;
      }
      if (card.faction !== faction && card.faction !== 'NEU') {
        if (subFaction && card.faction !== subFaction) {
          errors.push(`【${card.name}】不屬於主陣營（${FACTIONS[faction].name}）、副陣營（${FACTIONS[subFaction].name}）或中立卡牌。`);
        } else {
          subFactionsFound.add(card.faction);
          subCount += 1;
          if (card.cost > SUB_FACTION_MAX_COST) {
            errors.push(`副陣營卡牌【${card.name}】費用為 ${card.cost}，超過副陣營上限（最高 ${SUB_FACTION_MAX_COST} 費）。`);
          }
        }
      }
      counts[id] = (counts[id] || 0) + 1;
      if (counts[id] > MAX_COPIES) {
        errors.push(`【${card.name}】同名卡牌最多攜帶 ${MAX_COPIES} 張。`);
      }
    }
    if (subFactionsFound.size > 1) {
      errors.push('每副卡組最多只能選擇 1 個副陣營。');
    }
    if (subCount > MAX_SUB_FACTION_CARDS) {
      errors.push(`副陣營卡牌最多攜帶 ${MAX_SUB_FACTION_CARDS} 張（目前 ${subCount} 張）。`);
    }
    const resolvedSub = subFaction || (subFactionsFound.size === 1 ? Array.from(subFactionsFound)[0] : null);
    return { valid: errors.length === 0, errors, subFaction: resolvedSub, subCount };
  }

  const customDecks = {};
  try {
    const saved = global.localStorage && global.localStorage.getItem('sanguo_custom_decks_v3');
    if (saved) {
      const parsed = JSON.parse(saved);
      for (const f of FACTION_LIST) {
        if (parsed[f] && validateDeck(f, parsed[f]).valid) {
          customDecks[f] = parsed[f];
        }
      }
    }
  } catch (_) {}

  const RECOMMENDED_DECKS = {
    SHU: {
      id: 'rec_shu',
      name: '神速桃園・連擊中速',
      faction: 'SHU',
      subFaction: 'WU',
      desc: '外掛吳國兵貴神速與太史慈，搭配關羽／趙雲高爆發破防與劉備鋪場壓制。',
      cards: [
        'shu_liaohua', 'shu_liaohua',
        'shu_guanping', 'shu_guanping',
        'shu_fazheng', 'shu_fazheng',
        'shu_wangping', 'shu_wangping',
        'shu_huangzhong', 'shu_huangzhong',
        'shu_zhaoyun', 'shu_zhaoyun',
        'shu_zhangfei', 'shu_zhangfei',
        'shu_guanyu', 'shu_guanyu',
        'shu_machao',
        'shu_zhugeliang',
        'shu_liubei',
        'shu_muniuliuma', 'shu_muniuliuma',
        'shu_taoyuan',
        'shu_beifa', 'shu_beifa',
        'wu_lingtong', 'wu_lingtong',
        'wu_taishici', 'wu_taishici',
        'wu_shensu', 'wu_shensu'
      ]
    },
    WEI: {
      id: 'rec_wei',
      name: '霸府權謀・蓄糧魏武',
      faction: 'WEI',
      subFaction: 'SHU',
      desc: '外掛蜀國木牛流馬與法正，速養鍾會並以減攻與謀略連發觸發曹操【魏武】。',
      cards: [
        'wei_yuejin',
        'wei_xuhuang', 'wei_xuhuang',
        'wei_yujin', 'wei_yujin',
        'wei_lidian', 'wei_lidian',
        'wei_guojia', 'wei_guojia',
        'wei_zhonghui', 'wei_zhonghui',
        'wei_xiahouyuan', 'wei_xiahouyuan',
        'wei_xunyou', 'wei_xunyou',
        'wei_xiahoudun',
        'wei_simayi', 'wei_simayi',
        'wei_caocao', 'wei_caocao',
        'wei_xietianzi', 'wei_xietianzi',
        'wei_duanliang',
        'wei_quhu', 'wei_quhu',
        'shu_muniuliuma', 'shu_muniuliuma',
        'shu_fazheng', 'shu_fazheng',
        'shu_zhangfei'
      ]
    },
    WU: {
      id: 'rec_wu',
      name: '江東熾焰・制衡火攻',
      faction: 'WU',
      subFaction: 'QUN',
      desc: '孫權制衡維持手牌優勢護航徐盛，周瑜與陸遜灼燒連動收割，外掛鐵騎突襲點解。',
      cards: [
        'wu_lingtong', 'wu_lingtong',
        'wu_huanggai', 'wu_huanggai',
        'wu_dingfeng', 'wu_dingfeng',
        'wu_ganning', 'wu_ganning',
        'wu_taishici', 'wu_taishici',
        'wu_zhanghong', 'wu_zhanghong',
        'wu_sunce', 'wu_sunce',
        'wu_xusheng', 'wu_xusheng',
        'wu_zhouyu', 'wu_zhouyu',
        'wu_sunquan', 'wu_sunquan',
        'wu_zhoutai',
        'wu_luxun',
        'wu_shensu', 'wu_shensu',
        'wu_lianhuan', 'wu_lianhuan',
        'wu_huogong', 'wu_huogong',
        'qun_manli', 'qun_manli'
      ]
    },
    QUN: {
      id: 'rec_qun',
      name: '天下無雙・漸營突襲',
      faction: 'QUN',
      subFaction: 'WU',
      desc: '沮授低費連打補牌回糧，顏良文醜與袁術搶佔中盤，高順＋呂布＋兵貴神速收盤。',
      cards: [
        'qun_tianfeng', 'qun_tianfeng',
        'qun_huaxiong', 'qun_huaxiong',
        'qun_yanliang', 'qun_yanliang',
        'qun_wenchou', 'qun_wenchou',
        'qun_jushou', 'qun_jushou',
        'qun_gaoshun', 'qun_gaoshun',
        'qun_mateng', 'qun_mateng',
        'qun_yuanshu', 'qun_yuanshu',
        'qun_yuanshao', 'qun_yuanshao',
        'qun_lubu', 'qun_lubu',
        'qun_manli', 'qun_manli',
        'qun_huoshao', 'qun_huoshao',
        'wu_lingtong', 'wu_lingtong',
        'wu_taishici', 'wu_taishici',
        'wu_shensu', 'wu_shensu'
      ]
    }
  };

  function buildRandomLegalDeck(mainFaction) {
    const subCandidates = FACTION_LIST.filter(f => f !== mainFaction);
    const subFaction = Math.random() < 0.72
      ? subCandidates[Math.floor(Math.random() * subCandidates.length)]
      : null;

    const mainAndNeuPool = getCardsForMode('1v1', false).filter(
      c => (c.faction === mainFaction || c.faction === 'NEU')
    );
    const subPool = subFaction
      ? getCardsForMode('1v1', false).filter(
          c => c.faction === subFaction && c.cost <= SUB_FACTION_MAX_COST
        )
      : [];

    const deck = [];
    const counts = {};
    let subCount = 0;
    let guard = 0;

    while (deck.length < DECK_SIZE && guard < 2000) {
      guard += 1;
      const useSub = subPool.length > 0 && subCount < MAX_SUB_FACTION_CARDS && Math.random() < 0.28;
      const pool = useSub ? subPool : mainAndNeuPool;
      const card = pool[Math.floor(Math.random() * pool.length)];
      if (!card || (counts[card.id] || 0) >= MAX_COPIES) continue;

      deck.push(card.id);
      counts[card.id] = (counts[card.id] || 0) + 1;
      if (useSub) subCount += 1;
    }
    return deck.length === DECK_SIZE ? deck : STARTER_DECKS[mainFaction].slice();
  }

  const MAX_SAVED_DECK_SLOTS = 4;
  const savedDeckSlots = [null, null, null, null];
  try {
    const rawSlots = global.localStorage && global.localStorage.getItem('sanguo_saved_decks_v32');
    if (rawSlots) {
      const parsed = JSON.parse(rawSlots);
      if (Array.isArray(parsed)) {
        for (let i = 0; i < MAX_SAVED_DECK_SLOTS; i++) {
          const slot = parsed[i];
          if (slot && FACTION_LIST.includes(slot.faction) && Array.isArray(slot.cards) && validateDeck(slot.faction, slot.cards, slot.subFaction || null).valid) {
            savedDeckSlots[i] = {
              name: String(slot.name || `自訂卡組 ${i + 1}`).slice(0, 20),
              faction: slot.faction,
              subFaction: slot.subFaction || null,
              cards: slot.cards.slice()
            };
          }
        }
      }
    }
  } catch (_) {}

  function persistSavedDeckSlots() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem('sanguo_saved_decks_v32', JSON.stringify(savedDeckSlots));
      }
    } catch (_) {}
  }

  function saveDeckToSlot(slotIdx, name, faction, cards, subFaction = null) {
    if (slotIdx < 0 || slotIdx >= MAX_SAVED_DECK_SLOTS) return false;
    const check = validateDeck(faction, cards, subFaction);
    if (!check.valid) return false;
    savedDeckSlots[slotIdx] = {
      name: String(name || `${FACTIONS[faction].name}自訂 ${slotIdx + 1}`).trim().slice(0, 20) || `自訂卡組 ${slotIdx + 1}`,
      faction,
      subFaction: check.subFaction,
      cards: cards.slice()
    };
    customDecks[faction] = cards.slice();
    persistSavedDeckSlots();
    try {
      if (global.localStorage) {
        global.localStorage.setItem('sanguo_custom_decks_v3', JSON.stringify(customDecks));
      }
    } catch (_) {}
    return true;
  }

  function deleteDeckSlot(slotIdx) {
    if (slotIdx < 0 || slotIdx >= MAX_SAVED_DECK_SLOTS) return false;
    savedDeckSlots[slotIdx] = null;
    persistSavedDeckSlots();
    return true;
  }

  function getDeckForFaction(faction) {
    return (customDecks[faction] || STARTER_DECKS[faction]).slice();
  }

  function saveCustomDeck(faction, cards) {
    customDecks[faction] = cards.slice();
    try {
      if (global.localStorage) {
        global.localStorage.setItem('sanguo_custom_decks_v3', JSON.stringify(customDecks));
      }
    } catch (_) {}
  }

  global.Sanguo = global.Sanguo || {};
  Object.assign(global.Sanguo, {
    CARD_DB,
    EXPANSION_CARD_IDS,
    getCardsForMode,
    isBasicCard,
    buildBasicDeckForFaction,
    STARTER_DECKS,
    RECOMMENDED_DECKS,
    buildRandomLegalDeck,
    customDecks,
    MAX_SAVED_DECK_SLOTS,
    savedDeckSlots,
    saveDeckToSlot,
    deleteDeckSlot,
    validateDeck,
    getDeckForFaction,
    saveCustomDeck
  });
})(window);
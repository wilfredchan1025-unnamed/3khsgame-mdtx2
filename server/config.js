'use strict';

const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'sanguo.sqlite');
const TURSO_DATABASE_URL = (process.env.TURSO_DATABASE_URL || '').trim();
const TURSO_AUTH_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim();
const SESSION_TTL_MS = Number(process.env.SESSION_TTL_MS) || (30 * 24 * 60 * 60 * 1000);
const COOKIE_NAME = 'sanguo_sid';
const TRUST_PROXY = process.env.TRUST_PROXY === 'true' || Boolean(process.env.PORT);
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
const CORS_ORIGINS = Object.freeze(
  String(process.env.CORS_ORIGIN || '')
    .split(',')
    .map(s => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)
);
const MIN_MATCH_DURATION_MS = process.env.MIN_MATCH_DURATION_MS !== undefined
  ? Math.max(0, Number(process.env.MIN_MATCH_DURATION_MS) || 0)
  : 3000;

const VALID_FACTIONS = Object.freeze(['SHU', 'WEI', 'WU', 'QUN']);
const VALID_MATCH_MODES = Object.freeze(['AI', 'HOTSEAT', 'ONLINE']);
const VALID_CAMPAIGN_MODES = Object.freeze(['CRUSADE', 'EXPEDITION']);
const VALID_OVERTIME_ROUTES = Object.freeze(['luoyang_234', 'wu_betrayal', 'seven_stars']);
const VALID_OVERTIME_STAMPS = Object.freeze(['luoyang', 'wu', 'seven_stars']);
const OVERTIME_ROUTE_TO_STAMP = Object.freeze({
  luoyang_234: 'luoyang',
  wu_betrayal: 'wu',
  seven_stars: 'seven_stars'
});
const STAGE_COIN_CURVE = Object.freeze([5, 8, 12, 18, 25, 35, 50, 65, 80, 100]);
const DAILY_BONUS_COINS = 50;
const ONE_TIME_BONUS_COINS = 500;
const ONE_TIME_BONUS_ID = 'one_time_bonus_500';

const DEFAULT_COSMETICS = Object.freeze({
  cardBack: 'default',
  frame: 'default',
  boardSkin: 'default',
  title: ''
});

const SHOP_CATALOG = Object.freeze([
  Object.freeze({ id: 'shop_title_strategist', category: 'TITLE', cosmeticId: '國士無雙', name: '稱號：國士無雙', price: 150, dailyEligible: false }),
  Object.freeze({ id: 'shop_title_unrivaled', category: 'TITLE', cosmeticId: '無雙猛將', name: '稱號：無雙猛將', price: 150, dailyEligible: false }),
  Object.freeze({ id: 'shop_cb_shu_jade', category: 'CARD_BACK', cosmeticId: 'shop_shu_jade', name: '蜀漢青龍竹簡', price: 300, dailyEligible: true }),
  Object.freeze({ id: 'shop_cb_wei_azure', category: 'CARD_BACK', cosmeticId: 'shop_wei_azure', name: '魏武玄鐵虎符', price: 300, dailyEligible: true }),
  Object.freeze({ id: 'shop_cb_wu_vermilion', category: 'CARD_BACK', cosmeticId: 'shop_wu_vermilion', name: '東吳赤焰樓船', price: 300, dailyEligible: true }),
  Object.freeze({ id: 'shop_cb_qun_crimson', category: 'CARD_BACK', cosmeticId: 'shop_qun_crimson', name: '群雄朱砂戰旗', price: 300, dailyEligible: true }),
  Object.freeze({ id: 'shop_frame_bronze', category: 'UNIT_FRAME', cosmeticId: 'shop_bronze', name: '青銅饕餮紋框', price: 350, dailyEligible: true }),
  Object.freeze({ id: 'shop_frame_gilded', category: 'UNIT_FRAME', cosmeticId: 'shop_gilded', name: '鎏金玉璽流光框', price: 500, dailyEligible: true }),
  Object.freeze({ id: 'shop_frame_ink_dragon', category: 'UNIT_FRAME', cosmeticId: 'shop_ink_dragon', name: '墨龍盤雲典藏框', price: 750, dailyEligible: true }),
  Object.freeze({ id: 'shop_board_bamboo', category: 'BOARD_SKIN', cosmeticId: 'bamboo_desk', name: '隆中竹簡案几', price: 450, dailyEligible: true }),
  Object.freeze({ id: 'shop_board_redcliff', category: 'BOARD_SKIN', cosmeticId: 'redcliff_night', name: '赤壁夜火江面', price: 550, dailyEligible: true }),
  Object.freeze({ id: 'shop_board_luoyang', category: 'BOARD_SKIN', cosmeticId: 'luoyang_palace', name: '洛陽皇城金殿', price: 800, dailyEligible: true })
]);

const ACHIEVEMENTS = Object.freeze([
  Object.freeze({ id: 'shu_5', name: '興復漢室', rewardType: 'cardBack', rewardId: 'shu_bamboo', rewardLabel: '卡背【蜀・臥龍竹影】' }),
  Object.freeze({ id: 'wei_5', name: '魏武遺風', rewardType: 'cardBack', rewardId: 'wei_tiger', rewardLabel: '卡背【魏・玄金虎符】' }),
  Object.freeze({ id: 'wu_5', name: '江東霸業', rewardType: 'cardBack', rewardId: 'wu_flame', rewardLabel: '卡背【吳・赤壁焰紋】' }),
  Object.freeze({ id: 'qun_5', name: '群雄逐鹿', rewardType: 'cardBack', rewardId: 'qun_ink', rewardLabel: '卡背【群・無雙裂墨】' }),
  Object.freeze({ id: 'all_factions_3', name: '四海歸心', rewardType: 'frame', rewardId: 'gold_dragon', rewardLabel: '邊框【鎏金蟠龍框】' }),
  Object.freeze({ id: 'burn_kill_3', name: '火燒連營', rewardType: 'frame', rewardId: 'crimson_flame', rewardLabel: '邊框【赤焰流光框】' }),
  Object.freeze({ id: 'defense_comeback', name: '絕地反擊', rewardType: 'title', rewardId: '背水奇謀', rewardLabel: '稱號【背水奇謀】' }),
  Object.freeze({ id: 'burst_20', name: '一騎當千', rewardType: 'frame', rewardId: 'blood_ink', rewardLabel: '邊框【破軍血墨框】' }),
  Object.freeze({ id: 'clean_win_25', name: '兵不血刃', rewardType: 'frame', rewardId: 'jade_scroll', rewardLabel: '邊框【青玉竹簡框】' }),
  Object.freeze({ id: 'luanwu_empty', name: '毒士亂武', rewardType: 'title', rewardId: '幕後毒士', rewardLabel: '稱號【幕後毒士】' }),
  Object.freeze({ id: 'taoyuan_trio', name: '桃園結義', rewardType: 'title', rewardId: '桃園同心', rewardLabel: '稱號【桃園同心】' }),
  Object.freeze({ id: 'campaign_normal', name: '初戰告捷', rewardType: 'cardBack', rewardId: 'campaign_dragon', rewardLabel: '卡背【北伐・金箔龍印】' }),
  Object.freeze({ id: 'campaign_hard', name: '克復中原', rewardType: 'frame', rewardId: 'dark_iron', rewardLabel: '邊框【玄鐵霸業框】' }),
  Object.freeze({ id: 'expedition_title_restore', name: '興復漢室・北伐', rewardType: 'title', rewardId: '克復中原', rewardLabel: '稱號【克復中原】' }),
  Object.freeze({ id: 'expedition_clear_10', name: '星落不滅・逆天改命', rewardType: 'title', rewardId: '武侯再世', rewardLabel: '稱號【武侯再世】＋對應終章印章（三印全亮解鎖傳說起始印璽）' }),
  Object.freeze({ id: 'campaign_all_4', name: '四路北伐', rewardType: 'cardBack', rewardId: 'mountain_river', rewardLabel: '卡背【山河墨韻】' }),
  Object.freeze({ id: 'campaign_4_relics', name: '運籌帷幄', rewardType: 'title', rewardId: '臥龍鳳雛', rewardLabel: '稱號【臥龍鳳雛】' }),
  Object.freeze({ id: 'matches_30', name: '百戰將軍', rewardType: 'title', rewardId: '百戰將軍', rewardLabel: '稱號【百戰將軍】' }),
  // 《武侯印譜》隱藏／密卷成就（純榮譽獎勵，0 銅錢／無數值加成）
  Object.freeze({ id: 'ach_empty_fort', name: '空城奇謀', rewardType: 'title', rewardId: '空城計師', rewardLabel: '稱號【空城計師】', honorOnly: true }),
  Object.freeze({ id: 'ach_white_robe_broken', name: '白袍折戟', rewardType: 'stamp', rewardId: '天水伏龍', rewardLabel: '印章【天水伏龍】', honorOnly: true }),
  Object.freeze({ id: 'ach_zero_deck_kill', name: '彈盡絕殺', rewardType: 'stamp', rewardId: '絕處逢生', rewardLabel: '印章【絕處逢生】', honorOnly: true }),
  Object.freeze({ id: 'ach_heal_without_medicine', name: '不藥而癒', rewardType: 'stamp', rewardId: '妙手避疫', rewardLabel: '印章【妙手避疫】', honorOnly: true }),
  Object.freeze({ id: 'ach_lone_rider', name: '單騎救主', rewardType: 'title', rewardId: '常山孤膽', rewardLabel: '稱號【常山孤膽】', honorOnly: true }),
  Object.freeze({ id: 'ach_watch_fire', name: '隔岸觀火', rewardType: 'stamp', rewardId: '隔岸觀火', rewardLabel: '印章【隔岸觀火】', honorOnly: true }),
  Object.freeze({ id: 'ach_self_duel', name: '吾與吾戰', rewardType: 'stamp', rewardId: '破境見己', rewardLabel: '印章【破境見己】', honorOnly: true }),
  Object.freeze({ id: 'ach_unfinished_campaign', name: '出師未捷', rewardType: 'title', rewardId: '長使英雄淚滿襟', rewardLabel: '稱號【長使英雄淚滿襟】', honorOnly: true })
]);

module.exports = {
  PORT,
  HOST,
  DB_PATH,
  TURSO_DATABASE_URL,
  TURSO_AUTH_TOKEN,
  SESSION_TTL_MS,
  COOKIE_NAME,
  TRUST_PROXY,
  COOKIE_SECURE,
  CORS_ORIGINS,
  MIN_MATCH_DURATION_MS,
  VALID_FACTIONS,
  VALID_MATCH_MODES,
  VALID_CAMPAIGN_MODES,
  VALID_OVERTIME_ROUTES,
  VALID_OVERTIME_STAMPS,
  OVERTIME_ROUTE_TO_STAMP,
  STAGE_COIN_CURVE,
  DAILY_BONUS_COINS,
  ONE_TIME_BONUS_COINS,
  ONE_TIME_BONUS_ID,
  DEFAULT_COSMETICS,
  SHOP_CATALOG,
  ACHIEVEMENTS
};

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); }
  };
}

function loadSandbox() {
  const localStorage = createMockStorage();
  const noop = () => {};
  const ctx = {
    console,
    Math,
    Date,
    JSON,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    structuredClone: globalThis.structuredClone,
    localStorage,
    document: { body: { dataset: {} } },
    window: null
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.window.Sanguo = {
    Sound: {
      playTurn: noop, playDeploy: noop, playTactic: noop,
      playAttack: noop, playKill: noop, playVictory: noop, playError: noop
    },
    Stats: {
      initMatchStats: noop, onTurnStart: noop, recordUnitDeploy: noop,
      recordTacticPlay: noop, recordDamage: noop, recordBlock: noop,
      recordHeal: noop, recordHpChange: noop, recordDefenseLine: noop,
      recordMatchResult: noop
    }
  };

  const files = [
    'js/constants.js',
    'js/cards.js',
    'js/expeditionCards.js',
    'js/expeditionTokens.js',
    'js/profile.js',
    'js/overtimeRegistry.js',
    'js/expeditionStages.js',
    'js/postStageManager.js',
    'js/campaign.js',
    'js/engine.js',
    'js/ai.js'
  ];
  for (const f of files) {
    const code = fs.readFileSync(f, 'utf8');
    vm.runInNewContext(code, ctx, { filename: f });
  }
  return ctx.window.Sanguo;
}

const S = loadSandbox();
const { CARD_DB, validateDeck, ExpeditionCards, ExpeditionTokens, OvertimeRegistry, Campaign, PostStage, ExpeditionStages, Profile } = S;

// ==========================================
// 1. 80/20 卡池隔離、116 卡稀有度與動態實例覆寫不污染靜態資料
// ==========================================
const baseNonTokens = Object.values(CARD_DB).filter(c => !c.token && !c.modes?.includes('expedition') ? false : !c.token && (!c.modes || c.modes.includes('1v1')));
assert.equal(baseNonTokens.length, 124, '基礎非 token 卡池應為 124 張');
for (const c of Object.values(CARD_DB)) {
  assert.ok(Array.isArray(c.modes) && c.modes.length >= 1, `${c.id} 必須有 modes`);
  assert.ok(Boolean(c.rarity), `${c.id} 必須有 rarity`);
}

// 1v1 禁止帶入北伐寶物或詛咒卡
const badDeck = Array(29).fill('shu_liaohua').slice(0, 29);
badDeck.push('exp_chengxiang_seal');
const check1v1Treasure = validateDeck('SHU', badDeck);
assert.equal(check1v1Treasure.valid, false, '1v1 卡組不得帶入北伐寶物卡');

const badDeckCurse = Array(29).fill('shu_liaohua').slice(0, 29);
badDeckCurse.push('exp_curse_morale');
const check1v1Curse = validateDeck('SHU', badDeckCurse);
assert.equal(check1v1Curse.valid, false, '1v1 卡組不得帶入北伐詛咒卡');

// 6 張寶物卡全部標記 exhaustOnPlay: true 且 set: 'EXPEDITION'；圖鑑 12 張北伐限定卡 vs 小兵排除
for (const tid of ExpeditionCards.TREASURE_IDS) {
  assert.equal(CARD_DB[tid].exhaustOnPlay, true, `寶物卡 ${tid} 必須標記 exhaustOnPlay: true`);
  assert.equal(CARD_DB[tid].set, 'EXPEDITION', `寶物卡 ${tid} 必須標記 set: 'EXPEDITION'`);
}
const compendiumCards = Object.values(CARD_DB).filter(c => !c.excludeFromCompendium);
const compendiumExpOnly = compendiumCards.filter(c => Array.isArray(c.modes) && c.modes.includes('expedition') && !c.modes.includes('1v1'));
assert.equal(compendiumExpOnly.length, 12, '圖鑑中北伐限定卡應恰為 12 張（6寶物+4詛咒+薪火+絕境死士）');
assert.equal(compendiumExpOnly.some(c => c.isEnemyMinion || c.isBossUnit), false, '敵方小兵／計策／建築／Boss單位不得出現在圖鑑中');
for (const cid of Object.keys(ExpeditionTokens.EXPEDITION_TOKENS)) {
  if (cid !== 'exp_token_torch' && cid !== 'exp_token_desperate') {
    assert.equal(CARD_DB[cid].excludeFromCompendium, true, `敵方衍生卡 ${cid} 必須標記 excludeFromCompendium: true`);
  }
}

// 動態實例覆寫不污染 CARD_DB
const rawLiaohua = Object.assign({}, CARD_DB.shu_liaohua);
const instLiaohua = S.createCardInstance({
  instanceId: 'ci_test_1',
  cardId: 'shu_liaohua',
  atkBonus: 3,
  hpBonus: 2,
  costDelta: 0,
  mods: ['sharp', 'baizhan'],
  baizhanKills: 2
});
assert.equal(instLiaohua.baseAtk, rawLiaohua.atk + 3 + 2 + 2, '實例應套用精煉+3、銳鋒+2與百戰+2');
assert.equal(instLiaohua.baseHp, rawLiaohua.hp + 2);
assert.equal(CARD_DB.shu_liaohua.atk, rawLiaohua.atk, 'CARD_DB 靜態資料絕不可被修改');
assert.equal(CARD_DB.shu_liaohua.hp, rawLiaohua.hp, 'CARD_DB 靜態資料絕不可被修改');

// ==========================================
// 2. 相同 Seed (mulberry32) 確定性重現測試
// ==========================================
function runDeterministicSequence(seed) {
  const S2 = loadSandbox();
  const r = S2.Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', packId: 'shu_vanguard', seed });
  const cfg = S2.Campaign.enterBattle(r);
  const G = S2.createGameState(cfg);
  S2.performMulligan(G, 0, []);
  S2.performMulligan(G, 1, []);
  const intentSnap = JSON.stringify(G.enemyIntent);
  const handSnap = JSON.stringify(G.players[0].hand.map(c => c.id));
  const res = S2.Campaign.resolveBattleResult(r, true, G);
  const spoilsSnap = JSON.stringify(res.run.pendingSpoils);
  const swapCheck = S2.PostStage.selectSwapOutCard(r, 0);
  const candSnap = JSON.stringify(swapCheck.run.pendingSwap.candidates.map(c => c.cardId));
  return { intentSnap, handSnap, spoilsSnap, candSnap };
}
const seqA = runDeterministicSequence(987654321);
const seqB = runDeterministicSequence(987654321);
assert.deepEqual(seqA, seqB, '相同 Seed 下開局手牌、敵方意圖、戰果三選一與 1 換 1 候選卡必須 100% 一致');

// ==========================================
// 3. MIN_DECK_SIZE = 18 防呆、1 換 1 汰換與詛咒淨化特權
// ==========================================
const runGuard = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', packId: 'shu_vanguard', seed: 112233 });
assert.equal(ExpeditionCards.getNonCurseCount(runGuard.deck), 18);
runGuard.gold = 500;
PostStage.enterCamp(runGuard);
const blockRm = PostStage.removeNonCurseCard(runGuard, 0);
assert.equal(blockRm.ok, false, '非詛咒卡等於 18 張時應禁止永久移除');

// 塞入詛咒卡後在 18 張非詛咒卡條件下仍可花 45 軍資淨化
runGuard.deck.push(ExpeditionCards.createDeckCardInstance('exp_curse_morale', {}, 't'));
assert.equal(ExpeditionCards.getNonCurseCount(runGuard.deck), 18);
const curseIdx = runGuard.deck.findIndex(e => e.cardId === 'exp_curse_morale');
const purifyOk = PostStage.purifyCurse(runGuard, curseIdx);
assert.equal(purifyOk.ok, true, '詛咒淨化應不受 18 張下限限制');
assert.equal(ExpeditionCards.getNonCurseCount(runGuard.deck), 18);

// 1 換 1 整軍換防維持總牌數不變
runGuard.pendingSpoils = { stageNo: 1, baseGold: 60, earnedGold: 60, recruitCards: [] };
PostStage.chooseSpoils(runGuard, 'SWAP');
assert.equal(runGuard.phase, 'SWAP_PICK');
PostStage.selectSwapOutCard(runGuard, 0);
assert.equal(runGuard.pendingSwap.candidates.length, 3);
PostStage.confirmSwapInCard(runGuard, 1);
assert.equal(runGuard.deck.length, 18, '整軍換防後牌庫總張數必須不減');

// 陣地營造 + 詞綴拓印雙詞綴上限與保留 A 卡
const fRes = PostStage.fortifySlot(runGuard, 2, 'vanguard_camp', false);
assert.equal(fRes.ok, true);
assert.equal(runGuard.slotBuffs[2].type, 'vanguard_camp');
const generalEntries = runGuard.deck.filter(e => CARD_DB[e.cardId]?.type === 'GENERAL');
const tacticEntry = runGuard.deck.find(e => CARD_DB[e.cardId]?.type === 'TACTIC');
assert.ok(generalEntries.length >= 2 && tacticEntry, '牌庫應包含至少 2 張武將與 1 張謀略卡');
generalEntries[0].mods = ['sharp'];
generalEntries[1].mods = ['ironclad'];
const impBadTactic = PostStage.imprintMod(runGuard, generalEntries[0].instanceId, 'sharp', tacticEntry.instanceId, false);
assert.equal(impBadTactic.ok, false, '僅限武將詞綴不可拓印至謀略卡');
const impOk = PostStage.imprintMod(runGuard, generalEntries[0].instanceId, 'sharp', generalEntries[1].instanceId, false);
assert.equal(impOk.ok, true, '詞綴拓印應成功');
assert.ok(generalEntries[0].mods.includes('sharp'), 'A 卡詞綴應保留不消失');
assert.deepEqual(generalEntries[1].mods, ['ironclad', 'sharp'], 'B 卡應擁有雙詞綴');
const impDup = PostStage.imprintMod(runGuard, generalEntries[0].instanceId, 'sharp', generalEntries[1].instanceId, false);
assert.equal(impDup.ok, false, '目標卡詞綴達 2 個或重複時應被拒絕');

// ==========================================
// 4. 6 寶物、4 詛咒、《薪火相傳》、《七星續命燈》優先於【再起】與【百戰】繼承
// ==========================================
const testRun = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 555666 });
testRun.slotBuffs[0] = { type: 'vanguard_camp', overloaded: false };
testRun.slotBuffs[1] = { type: 'command_tent', overloaded: false };
testRun.slotBuffs[2] = { type: 'ambush_woods', overloaded: false };
testRun.slotBuffs[3] = { type: 'supply_depot', overloaded: false };
const battleCfg = Campaign.enterBattle(testRun);
const BG = S.createGameState(battleCfg);
S.performMulligan(BG, 0, []);
S.performMulligan(BG, 1, []);
const p0 = BG.players[0];
const p1 = BG.players[1];
p0.food = 10;

// 4.1 《營中疫病》中路三格皆空自動消散；《糧道被截》5 格全滿無效
const plague = S.createCardInstance('exp_curse_plague');
p0.hand.push(plague);
assert.equal(p0.board[1], null);
assert.equal(p0.board[2], null);
assert.equal(p0.board[3], null);
S.endTurn(BG); // p0 回合結束
assert.equal(p0.hand.some(c => c.id === 'exp_curse_plague'), false, '中路全空時《營中疫病》應自動消散');
S.endTurn(BG); // 換回 p0

// 5 格全滿時《糧道被截》應無效
for (let s = 0; s < 5; s++) {
  const u = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, s, 1);
  p0.board[s] = u;
}
p0.hand.push(S.createCardInstance('exp_curse_supply'));
S.endTurn(BG);
assert.deepEqual(p0.barricades, [0, 0, 0, 0, 0], '5 格全滿時《糧道被截》不得封鎖格位');
S.endTurn(BG);

// 4.2 《借東風·天火》+ 《八陣圖殘卷》+ 《丞相帥印》+ 《木牛流馬·改》+ 《青龍破軍偃月》+ 《七星續命燈》優先於【再起】
p0.board.fill(null);
p1.board.fill(null);
const guanyu = S.createUnitFromCard(S.createCardInstance({ instanceId: 'ci_gy', cardId: 'shu_guanyu', mods: ['zaiqi', 'baizhan'] }), 0, 2, 1);
p0.board[2] = guanyu;
p0.board[1] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 1, 1);
p0.board[3] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 3, 1);
p0.board[0] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 0, 1);
p0.board[4] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 4, 1);

// 丞相帥印：3 號位 +2/+2 並複製詞綴至 2、4 號位
p0.food = 10;
const sealCard = S.createCardInstance('exp_chengxiang_seal');
p0.hand.push(sealCard);
assert.equal(S.playTactic(BG, 0, sealCard.uid, null), true);
assert.ok(p0.board[1].mods.includes('zaiqi'), '2 號位應複製到 3 號位詞綴');

// 木牛流馬·改：兩翼齊全額外 +3 糧與本回合手牌 -1 費
const muniuCard = S.createCardInstance('exp_muniu_mk2');
p0.hand.push(muniuCard);
const foodBeforeMuniu = p0.food + p0.tempFood;
assert.equal(S.playTactic(BG, 0, muniuCard.uid, null), true);
assert.ok(p0.tempFood >= 3, '兩翼有友軍時應獲得 +3 糧草');
assert.equal(p0.handCostDiscountThisTurn, 1, '本回合手牌應減 1 費');

// 七星續命燈：標記 3 號位並讓關羽死亡 -> 應滿血復活 +2/+2 並加 0 費複製體到手牌，而不觸發【再起】
const lampCard = S.createCardInstance('exp_seven_star_lamp');
p0.hand.push(lampCard);
assert.equal(S.playTactic(BG, 0, lampCard.uid, 2), true);
assert.equal(p0.sevenStarSlots[2], true);
guanyu.hp = 0;
S.EngineHooks.cleanupDeadUnits(BG);
assert.ok(p0.board[2] !== null && p0.board[2].hp > 0, '七星續命燈應原地復活友軍');
assert.equal(p0.board[2].maxHp, 9, '復活應獲 +2 生命上限 (5 + 帥印2 + 七星2 = 9)');
assert.equal(p0._zaiqiUsedInstances['ci_gy'], undefined, '七星續命燈觸發時不應消耗【再起】');
assert.ok(p0.hand.some(c => c.id === 'shu_guanyu' && c.cost === 0), '應將 0 費基礎複製體加入手牌');

// 再死一次時才觸發【再起】
p0.board[2].hp = 0;
const deckLenBeforeZaiqi = p0.deck.length;
S.EngineHooks.cleanupDeadUnits(BG);
assert.equal(p0.board[2], null);
assert.equal(p0._zaiqiUsedInstances['ci_gy'], true, '第二次退場應觸發【再起】');
assert.equal(p0.deck.length, deckLenBeforeZaiqi + 1, '【再起】應將費用+1實例洗回牌庫');

// 青龍破軍偃月 + 借東風·天火 + 八陣圖殘卷
p0.board.fill(null);
const zf = S.createUnitFromCard(S.createCardInstance({ instanceId: 'ci_zf', cardId: 'shu_zhangfei', mods: ['baizhan'] }), 0, 2, 0);
zf.isPrep = false;
p0.board[2] = zf;
p1.board[1] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 1, 0);
p1.board[2] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 2, 0);
p1.board[2].hp = 2; p1.board[2].armor = 0;
p1.board[3] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 3, 0);
const halberd = S.createCardInstance('exp_qinglong_halberd');
p0.hand.push(halberd);
p0.food = 10;
assert.equal(S.playTactic(BG, 0, halberd.uid, 2), true);
const p1HpBeforeHalberd = p1.hp;
assert.equal(S.executeAttack(BG, 0, 2, 'UNIT', 2), true);
assert.ok(p1.hp < p1HpBeforeHalberd, '青龍破軍偃月擊殺正對面敵軍應將溢出傷害打擊敵方主將');
assert.equal(BG.baizhanDelta['ci_zf'], 1, '【百戰】擊殺應記錄增量以便回寫');

// 八陣圖殘卷 & 借東風·天火
p0.board.fill(null);
p1.board[0] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 0, 0);
p1.board[4] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 4, 0);
const bazhen = S.createCardInstance('exp_bazhen_scroll');
p0.hand.push(bazhen);
assert.equal(S.playTactic(BG, 0, bazhen.uid, null), true);

const tianhuo = S.createCardInstance('exp_east_wind_fire');
p0.hand.push(tianhuo);
assert.equal(S.playTactic(BG, 0, tianhuo.uid, null), true);

// ==========================================
// 5. v4.3 第 1～7 關主線：雙軌手牌制、三大坐陣模型、專屬詞綴與路線限制
// ==========================================
assert.equal(ExpeditionStages.STAGE_DEFS.length, 7, '應完整定義第 1～7 關主線');

// 第 1 關夏侯楙：24 血、curated_deck 10 張、初始 1 糧上限 3、前兩回出牌上限 1（第 3 回起 2）；奇襲險道不加血只召 2/4 先鋒弓手
const run1 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 101 });
run1.routeType = 'AMBUSH';
const g1 = S.createGameState(Campaign.enterBattle(run1));
S.performMulligan(g1, 0, []);
S.performMulligan(g1, 1, []);
assert.equal(g1.players[1].maxHp, 24, '第 1 關奇襲險道不應額外加 bossHp+3，維持 24 血');
assert.equal(g1.players[1].enemyHandMode, 'curated_deck');
assert.equal(g1.players[1].board[1]?.id, 'exp_token_vanguard_archer', '第 1 關奇襲險道應於 2 號位召喚先鋒弓手');
assert.equal(g1.players[1].board[3]?.id, 'exp_token_vanguard_archer', '第 1 關奇襲險道應於 4 號位召喚先鋒弓手');
g1.players[0].board[2] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 2, 0);
g1.players[0].board[2].isPrep = false;
g1.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 2, 0);
g1.players[1].board[2].armor = 0;
g1.players[1].board[2].hp = 5;
assert.equal(S.executeAttack(g1, 0, 2, 'UNIT', 2), true);
assert.equal(g1.players[1].board[2].hp, 2, '第 1 關正對友軍打敵軍應額外 +1 傷 (2+1=3 傷)');
S.endTurn(g1);
assert.equal(g1.players[1].maxFood, 1, '第 1 關敵初始糧草應為 1');
g1.players[1].food = 5;
g1.players[1].hand = [S.createCardInstance('exp_fodder_footman'), S.createCardInstance('exp_fodder_footman')];
assert.equal(S.playGeneral(g1, 1, g1.players[1].hand[0].uid, 0), true);
assert.equal(S.canPlayCard(g1, 1, g1.players[1].hand[0]), false, '第 1 關前 2 回合敵軍出牌上限為 1 張');
g1.aiDifficulty = 'master';
const aiAct = S.runAIStep(g1);
assert.equal(typeof aiAct, 'boolean', 'ai.js structuredClone(G) 與 Beam Search runAIStep 在北伐狀態應正常執行不拋錯');

// 第 1 關亦全程生效《絕境死士》
g1.activePlayer = 1;
g1.players[0].deck = [];
g1.players[0].hand = [];
S.endTurn(g1);
assert.equal(g1.players[0].hand.some(c => c.id === 'exp_token_desperate'), true, '《絕境死士》應於第 1～10 關全程生效');

// 第 2 關姜維：本體直連 26 血（2/26 甲 1）、curated_deck 10 張、回合末跳向最高攻空格 +1 甲、5 回合彩蛋
const run2 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'WEI', seed: 202 });
run2.stageIdx = 1;
const g2 = S.createGameState(Campaign.enterBattle(run2));
S.performMulligan(g2, 0, []);
S.performMulligan(g2, 1, []);
assert.equal(g2.directBodyLink, true, '第 2 關姜維應啟用本體直連制');
assert.equal(g2.players[1].board[2]?.id, 'exp_boss_jiangwei', '姜維本體應坐鎮 3 號位');
assert.equal(g2.players[1].board[2].hp, 26);
// bossImmunity 第 1～7 關轉換 8 點固定傷害
assert.equal(S.tryBossImmunityBlock(g2, 1, 2, '即死測試'), true, 'Boss 應觸發 bossImmunity 攔截');
assert.equal(g2.players[1].board[2].hp, 18, '第 1～7 關 bossImmunity 應轉換為 8 點固定傷 (26-8=18)');
assert.equal(g2.players[1].hp, 18, '本體直連制應同步扣減 Boss 總血量');
// 直擊主將轉嫁至本體
S.EngineHooks.dealDamageToHero(g2, 1, 4, '直擊測試');
assert.equal(g2.players[1].board[2].hp, 14, '本體直連下主將傷害應轉嫁至姜維本體');
assert.equal(g2.players[1].hp, 14);
// 回合末跳向正對玩家最高攻空格 +1 甲
g2.players[0].board[4] = S.createUnitFromCard(S.createCardInstance('shu_machao'), 0, 4, 0);
g2.activePlayer = 1;
const jwArmorBefore = g2.players[1].board[2].armor;
ExpeditionStages.runStageHook(g2, 'onTurnEnd', { pIdx: 1 });
assert.equal(g2.players[1].board[4]?.bossRole, 'jiangwei', '第 2 關姜維回合末應移至正對玩家最高攻空格');
assert.equal(g2.players[1].board[2], null);
assert.equal(g2.players[1].board[4].armor, jwArmorBefore + 1, '移動後應獲護甲 +1');
g2.turnNumber = 6;
const deckBeforeJw = run2.deck.length;
const res2 = Campaign.resolveBattleResult(run2, true, g2);
assert.equal(res2.run.pendingSpoils.noCurseOnRecruit, true, '5 回合內擊敗姜維應標記免塞詛咒');
assert.ok(res2.run.pendingSpoils.recruitCards.every(rc => CARD_DB[rc.cardId].faction === 'SHU' && (CARD_DB[rc.cardId].rarity === 'SR' || CARD_DB[rc.cardId].rarity === 'SSR')));
PostStage.chooseSpoils(run2, 'RECRUIT', 0);
assert.equal(run2.deck.length, deckBeforeJw + 1);
assert.equal(run2.deck.some(e => e.cardId === 'exp_curse_morale'), false);

// 第 3 關張郃：本體直連 34 血、intent_only（0手牌/0糧上限）、第 2 回合起兩翼皆空塞《糧道被截》、R1 2/2 無突襲輕騎 & R2 兩翼合圍
const routeToStage3 = PostStage.generateRouteAndDecrees({ stageIdx: 2, runSeed: 300, rngStep: 1 });
assert.equal(routeToStage3.routes.length, 1, '第 3 關 Boss 固定標準決戰，不得提供奇襲險道');
assert.equal(routeToStage3.routes[0].type, 'STEADY');
const run3 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 303 });
run3.stageIdx = 2;
const g3 = S.createGameState(Campaign.enterBattle(run3));
S.performMulligan(g3, 0, []);
S.performMulligan(g3, 1, []);
assert.equal(g3.directBodyLink, true);
assert.equal(g3.players[1].enemyHandMode, 'intent_only');
assert.equal(g3.players[1].hand.length, 0, 'intent_only 敵方起手牌應為 0');
assert.equal(g3.players[1].deck.length, 0, 'intent_only 敵方牌庫應為 0');
assert.equal(g3.players[1].board[2]?.id, 'exp_boss_zhanghe');
assert.equal(g3.players[1].board[2].hp, 34);
// 第 1 回合（round 1）不觸發斷水絕糧；第 2 回合起才觸發
const p0DeckR1 = g3.players[0].deck.length;
S.endTurn(g3); // R1 player turn end
assert.equal(g3.players[0].deck.length, p0DeckR1, '第 1 回合不應觸發《斷水絕糧》');
S.endTurn(g3); // R1 enemy turn end -> R1 奇兵襲翼（隨機於 1 或 5 號位召 1 名 2/2 無突襲輕騎）
const spawnedCavs = [g3.players[1].board[0], g3.players[1].board[4]].filter(u => u && u.id === 'exp_token_cavalry');
assert.equal(spawnedCavs.length, 1, '張郃 R1 應隨機於 1 或 5 號位召喚 1 名街亭輕騎');
assert.equal(spawnedCavs[0].atk, 2);
assert.equal(spawnedCavs[0].keywords.includes('RUSH'), false, '街亭輕騎不應有突襲');
const p0DeckR2 = g3.players[0].deck.length;
S.endTurn(g3); // R2 player turn end (both 1 and 5 empty)
assert.equal(g3.players[0].deck.length, p0DeckR2 + 1, '第 2 回合起 1 與 5 號位皆空應洗入《糧道被截》');
const p0HpBeforeZheR2 = g3.players[0].hp;
S.endTurn(g3); // R2 enemy turn end -> 兩翼合圍（1 & 5 皆空各打主將 3 傷 = 6 傷）
assert.equal(g3.players[0].hp, p0HpBeforeZheR2 - 6, '張郃 R2 兩翼合圍空位應對主將各打 3 傷');
const res3 = Campaign.resolveBattleResult(run3, true, g3);
assert.equal(res3.run.overtimeOmenRevealed, true, '通關第 3 關應揭曉中盤天象卦象');
const omen3Route = OvertimeRegistry.getRoute(res3.run.overtimeRouteId);
assert.ok(res3.run.lastNotice.includes(omen3Route.omenTitle), '通關第 3 關提示應包含卦象名');
assert.equal(res3.run.lastNotice.includes(omen3Route.title), false, '通關第 3 關（進入第 4 關前）不得提前揭曉終章路線全名');

// 第 4 關曹真：38 血、curated_deck 12 張、虎豹連營登場時鄰接同伴永久 +1/+1（雙鄰 +2/+2）、險道 3 號位帥帳回 2 血
const run4 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 404 });
run4.stageIdx = 3;
run4.routeType = 'AMBUSH';
const g4 = S.createGameState(Campaign.enterBattle(run4));
S.performMulligan(g4, 0, []);
S.performMulligan(g4, 1, []);
assert.equal(g4.players[1].maxHp, 38);
assert.equal(g4.players[1].enemyCommandTentSlot, 2);
// 先於 1 號位孤立登場 -> 無加成 (2/3)
g4.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('exp_fodder_wei_shield'), 1, 1, 1);
ExpeditionStages.runStageHook(g4, 'onUnitDeploy', { pIdx: 1, slotIdx: 1, unit: g4.players[1].board[1] });
assert.equal(S.getUnitAtk(g4.players[1].board[1], g4), 2, '孤立登場不應獲連營加成');
assert.equal(g4.players[1].board[1].maxHp, 3);
// 於 3 號位孤立登場 -> 無加成 (2/3)
g4.players[1].board[3] = S.createUnitFromCard(S.createCardInstance('exp_fodder_wei_shield'), 1, 3, 1);
ExpeditionStages.runStageHook(g4, 'onUnitDeploy', { pIdx: 1, slotIdx: 3, unit: g4.players[1].board[3] });
assert.equal(S.getUnitAtk(g4.players[1].board[3], g4), 2);
// 再於 2 號位（夾於 1 與 3 號位之間）登場 -> 雙鄰永久獲 +2/+2 (4/5)
g4.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('exp_fodder_wei_shield'), 1, 2, 1);
ExpeditionStages.runStageHook(g4, 'onUnitDeploy', { pIdx: 1, slotIdx: 2, unit: g4.players[1].board[2] });
assert.equal(S.getUnitAtk(g4.players[1].board[2], g4), 4, '雙鄰登場應永久獲 +2 攻 (2+2=4)');
assert.equal(g4.players[1].board[2].maxHp, 5, '雙鄰登場應永久獲 +2 血 (3+2=5)');
// 若 1 號位鄰兵陣亡，2 號位已獲得之 +2/+2 永久保留；而於 0 號位單鄰登場獲 +1/+1 (3/4)
g4.players[1].board[1] = null;
ExpeditionStages.runStageHook(g4, 'onUnitDeath', { owner: 1, slot: 1, unit: null });
assert.equal(S.getUnitAtk(g4.players[1].board[2], g4), 4, '鄰兵陣亡後已獲之虎豹連營永久增益不得消失');
assert.equal(g4.players[1].board[2].maxHp, 5);
g4.players[1].board[0] = S.createUnitFromCard(S.createCardInstance('exp_fodder_wei_shield'), 1, 0, 1);
ExpeditionStages.runStageHook(g4, 'onUnitDeploy', { pIdx: 1, slotIdx: 0, unit: g4.players[1].board[0] });
assert.equal(S.getUnitAtk(g4.players[1].board[0], g4), 2, '0 號位孤立登場應無加成');
g4.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('exp_fodder_wei_shield'), 1, 1, 1);
ExpeditionStages.runStageHook(g4, 'onUnitDeploy', { pIdx: 1, slotIdx: 1, unit: g4.players[1].board[1] });
assert.equal(S.getUnitAtk(g4.players[1].board[1], g4), 4, '夾於 0 與 2 之間登場應再獲 +2/+2');
g4.players[1].board[4] = S.createUnitFromCard(S.createCardInstance('exp_fodder_wei_shield'), 1, 4, 1);
ExpeditionStages.runStageHook(g4, 'onUnitDeploy', { pIdx: 1, slotIdx: 4, unit: g4.players[1].board[4] });
assert.equal(S.getUnitAtk(g4.players[1].board[4], g4), 3, '僅左側 3 號位有同伴登場應永久獲 +1/+1 (2+1=3)');
assert.equal(g4.players[1].board[4].maxHp, 4);
g4.players[1].board[2].hp = 2;
ExpeditionStages.runStageHook(g4, 'onTurnEnd', { pIdx: 1 });
assert.equal(g4.players[1].board[2].hp, 4);

// 第 5 關郝昭：44 血、intent_only、獨立擊退制（空出 3 號位、暫停光環、不觸發擊殺獎勵、2 敵回合後擠移小兵半血歸位）＋ R3 重盾反衝
const routeToStage5 = PostStage.generateRouteAndDecrees({ stageIdx: 4, runSeed: 500, rngStep: 1 });
assert.equal(routeToStage5.routes.length, 1, '第 5 關 Boss 固定標準決戰，不得提供奇襲險道');
const run5 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 505 });
run5.stageIdx = 4;
const g5 = S.createGameState(Campaign.enterBattle(run5));
S.performMulligan(g5, 0, []);
S.performMulligan(g5, 1, []);
assert.equal(g5.players[1].enemyHandMode, 'intent_only');
assert.equal(g5.players[1].board[2]?.id, 'exp_boss_haozhao');
assert.equal(g5.players[1].board[2].baseArmor, 4, '郝昭在場 2/3/4 號位應獲常駐護甲 +2 (2+2=4)');
assert.equal(S.getUnitAtk(g5.players[1].board[2], g5), 2, '第 5 關郝昭不應再全體降攻，維持 2 攻');
g5.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('exp_token_garrison'), 1, 1, 1);
g5.players[1].board[3] = S.createUnitFromCard(S.createCardInstance('exp_token_garrison'), 1, 3, 1);
ExpeditionStages.runStageHook(g5, 'onUnitDeploy', { pIdx: 1, slotIdx: 3, unit: g5.players[1].board[3] });
const dmgRes5 = S.EngineHooks.dealDamageToUnit(g5, 1, 1, 4, '測試');
assert.equal(dmgRes5.totalDmg, 3, '中路三格皆存活時全體敵軍受傷 -1 (4->3)');

// 測試郝昭擊退（不觸發百戰擊殺獎勵、空出 3 號位、暫停光環、2 敵回合後擠移歸位）
g5.players[0].board[2] = S.createUnitFromCard(S.createCardInstance({ instanceId: 'ci_hz_kill', cardId: 'shu_zhangfei', mods: ['baizhan'] }), 0, 2, 0);
g5.players[0].board[2].isPrep = false;
g5.players[1].board[2].hp = 1;
g5.players[1].board[2].armor = 0;
const killsBeforeHz = g5.players[0].unitsKilledTotal;
assert.equal(S.executeAttack(g5, 0, 2, 'UNIT', 2), true);
assert.equal(g5.players[1].board[2], null, '郝昭重傷退陣應空出 3 號位');
assert.ok(g5.players[1].retreatedBoss && g5.players[1].retreatedBoss.turnsRemaining === 2);
assert.equal(g5.players[0].unitsKilledTotal, killsBeforeHz, 'fortifyRetreat 退陣不應觸發玩家擊殺計數或百戰詞綴');
assert.equal(g5.baizhanDelta['ci_hz_kill'], undefined, 'fortifyRetreat 退陣不應觸發百戰+1攻');
assert.equal(g5.players[1].board[1].baseArmor, 2, '郝昭退陣期間應暫停 2/3/4 號位常駐 +2 甲光環 (回復 2)');
assert.equal(S.getValidAttackTargets(g5, 0, 2).canHitHero, false, '有 2/4 號位敵軍時不可直接打主將；清掉即暢通');
g5.players[1].board[1] = null;
g5.players[1].board[3] = null;
g5.players[0].board[2].attacksUsed = 0;
assert.equal(S.getValidAttackTargets(g5, 0, 2).canHitHero, true, '空出 3 號位且無阻擋即可痛打主將');
// 經過 2 個敵回合（含佔位擠移測試）
S.endTurn(g5); // p0 end
g5.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('exp_token_garrison'), 1, 2, 1); // 佔住 3 號位
S.endTurn(g5); // enemy 1st rest end -> remaining 1
assert.equal(g5.players[1].retreatedBoss.turnsRemaining, 1);
S.endTurn(g5); // p0 end
S.endTurn(g5); // enemy 2nd rest end -> 歸位並擠移佔位小兵！
assert.equal(g5.players[1].retreatedBoss, null);
assert.equal(g5.players[1].board[2]?.bossRole, 'haozhao', '2 回合後郝昭應重返 3 號位');
assert.equal(g5.players[1].board[2].hp, 5, '郝昭應以 50% 血量 (10*0.5=5) 重返戰場');
assert.ok(g5.players[1].board.some((u, i) => i !== 2 && u && u.id === 'exp_token_garrison'), '原佔 3 號位的小兵應被擠移至最近空位');

// 郝昭 R1（補滿中路 + 全體 +2 甲）、R2（塞《營中疫病》且不打臉）、R3（休息無重盾反衝）
g5.players[1].turnsTaken = 1; // R1
g5.activePlayer = 1;
g5.players[1].board[1] = null;
const hzArmorBeforeR1 = g5.players[1].board[2].armor;
ExpeditionStages.runStageHook(g5, 'onTurnEnd', { pIdx: 1 });
assert.equal(g5.players[1].board[1]?.id, 'exp_token_garrison', '郝昭 R1 應補滿中路重裝守軍 (1/4 甲 2)');
assert.equal(g5.players[1].board[2].armor, hzArmorBeforeR1 + 2, '郝昭 R1 應賦予全體敵軍 +2 臨時護甲');

g5.players[1].turnsTaken = 2; // R2
const p0HpBeforeR2 = g5.players[0].hp;
const p0HandBeforeR2 = g5.players[0].hand.length;
ExpeditionStages.runStageHook(g5, 'onTurnEnd', { pIdx: 1 });
assert.equal(g5.players[0].hp, p0HpBeforeR2, '郝昭 R2 僅塞《營中疫病》而不造成國力傷害');
assert.equal(g5.players[0].hand.length, p0HandBeforeR2 + 1, '郝昭 R2 應將 1 張《營中疫病》放入玩家手牌');

g5.players[1].turnsTaken = 3; // mod 0 -> R3 休息
const atkBeforeRest = S.getUnitAtk(g5.players[1].board[2], g5);
ExpeditionStages.runStageHook(g5, 'onTurnStart', { pIdx: 1 });
assert.equal(S.getUnitAtk(g5.players[1].board[2], g5), atkBeforeRest, '郝昭 R3 應為休息回合，不再發動重盾反衝');

// 第 6 關郭淮：46 血、curated_deck 14 張、每回合開始掛 2 格預警、回合末造成 2 點穿甲傷；險道預警格 +1 費
const run6 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 606 });
run6.stageIdx = 5;
run6.routeType = 'AMBUSH';
const g6 = S.createGameState(Campaign.enterBattle(run6));
S.performMulligan(g6, 0, []);
S.performMulligan(g6, 1, []);
assert.equal(g6.players[1].maxHp, 46);
assert.equal(g6.players[0].arrowRainSlots.length, 2, '第 6 關郭淮每回合初應鎖定 2 個箭雨格位');
const rainSlot = g6.players[0].arrowRainSlots[0];
assert.equal(S.getEffectiveCardCost(g6, 0, S.createCardInstance('shu_liaohua'), rainSlot), 2, '第 6 關奇襲險道預警格部署費用應 +1');
g6.players[0].board[rainSlot] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, rainSlot, 1);
const hpBeforeRain = g6.players[0].board[rainSlot].hp;
S.endTurn(g6);
assert.equal(g6.players[0].board[rainSlot].hp, hpBeforeRain - 2, '停留箭雨格友軍回合末應受 2 點穿甲傷');

// 第 7 關司馬懿：56 血、fodder_only（至多 1 張）、坐陣 3 號位 3/14 甲 2 獨立擊退；二階段若休整則滿甲歸位＋雙詛咒入手＋封鎖空格
const routeToStage7 = PostStage.generateRouteAndDecrees({ stageIdx: 6, runSeed: 700, rngStep: 1 });
assert.equal(routeToStage7.routes.length, 1, '第 7 關 Boss 固定標準決戰，不得提供奇襲險道');
const run7 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 777 });
run7.stageIdx = 6;
const g7 = S.createGameState(Campaign.enterBattle(run7));
S.performMulligan(g7, 0, []);
S.performMulligan(g7, 1, []);
assert.equal(g7.players[1].maxHp, 56);
assert.equal(g7.players[1].enemyHandMode, 'fodder_only');
assert.equal(g7.players[1].board[2]?.id, 'exp_boss_simayi');
assert.equal(g7.players[1].board[2].hp, 14);
assert.equal(g7.players[1].board[2].noMove, true);
// 打爆司馬懿進入重傷休整（空出 3 號位）
g7.players[1].board[2].hp = 0;
S.EngineHooks.cleanupDeadUnits(g7);
assert.equal(g7.players[1].board[2], null, '獨立擊退制司馬懿血量歸零應空出 3 號位');
assert.ok(g7.players[1].retreatedBoss);
const p0DeckBeforeFortified = g7.players[0].deck.length;
const p0SpyHandBeforeFortified = g7.players[0].hand.filter(c => c.id === 'exp_curse_spy').length;
ExpeditionStages.runStageHook(g7, 'onTurnEnd', { pIdx: 1 });
assert.equal(g7.players[0].deck.length, p0DeckBeforeFortified, '司馬懿休整期間不應變動玩家牌庫');
assert.equal(g7.players[0].hand.filter(c => c.id === 'exp_curse_spy').length, p0SpyHandBeforeFortified, '司馬懿休整期間應暫停塞入《內奸密信》入手牌');
// 進入二階段：若休整則滿甲歸位、塞雙詛咒至手牌、封鎖 1 空格 2 大回合
const p0FoodBeforeP2 = g7.players[0].food;
S.EngineHooks.dealDamageToHero(g7, 1, 30, '測試');
assert.equal(g7.bossPhase, 2, '司馬懿 ≤50% 血應轉入二階段【鷹視狼顧】');
assert.equal(g7.players[1].board[2]?.bossRole, 'simayi', '休整中司馬懿進入二階段應立即歸位');
assert.equal(g7.players[1].board[2].armor, 2, '歸位後應為滿護甲 2');
assert.ok(g7.players[0].hand.some(c => c.id === 'exp_curse_morale'));
assert.ok(g7.players[0].hand.some(c => c.id === 'exp_curse_supply'));
assert.equal(g7.players[0].food, p0FoodBeforeP2, '直接塞入手牌之《軍心動搖》不應觸發 onDraw 扣糧');
assert.ok(g7.players[0].barricades.some(v => v >= 2));

// ==========================================
// 6. v4.3 終章三線系統（A/B/C）、確定性 Seed、路線降權 0.25 與三印歸一
// ==========================================

// 6.1 相同 mulberry32 Seed 100% 確定性
function snapOvertimeDeterminism(seed) {
  const S2 = loadSandbox();
  const rA = S2.Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed });
  const lockedRoute = rA.overtimeRouteId;

  const rLuo = S2.Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed });
  rLuo.overtimeRouteId = 'luoyang_234';
  rLuo.isOvertime = true;
  rLuo.stageIdx = 9;
  const gCaoRui = S2.createGameState(S2.Campaign.enterBattle(rLuo));
  S2.performMulligan(gCaoRui, 0, []);
  S2.performMulligan(gCaoRui, 1, []);
  const edict1 = gCaoRui.activeDecreeBanner?.id;
  S2.endTurn(gCaoRui);
  S2.endTurn(gCaoRui);
  const edict2 = gCaoRui.activeDecreeBanner?.id;

  const rWu = S2.Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed });
  rWu.overtimeRouteId = 'wu_betrayal';
  rWu.isOvertime = true;
  rWu.stageIdx = 7;
  const gXu = S2.createGameState(S2.Campaign.enterBattle(rWu));
  const decoySlots = gXu.players[1].board.map((u, idx) => (u && u.id === 'exp_enemy_decoy' ? idx : -1)).filter(x => x >= 0);

  return { lockedRoute, edict1, edict2, decoySlots };
}
assert.deepEqual(
  snapOvertimeDeterminism(20261208),
  snapOvertimeDeterminism(20261208),
  '相同 mulberry32 Seed 下鎖定終章路線、疑城位置與聖旨順序必須 100% 一致'
);

// 6.2 方案 A：洛陽線（辛毗＆曹宇 46 血節杖 8 點真傷、滿寵 54 血擊退中斷蓄力、曹叡 68 血二階段轉 intent_only）
const runLuo = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 1111 });
runLuo.overtimeRouteId = 'luoyang_234';
runLuo.isOvertime = true;
runLuo.clearedMain7 = true;
runLuo.stageIdx = 7;
const gXinpi = S.createGameState(Campaign.enterBattle(runLuo));
S.performMulligan(gXinpi, 0, []);
S.performMulligan(gXinpi, 1, []);
assert.equal(gXinpi.players[1].maxHp, 46);
assert.equal(gXinpi.players[1].board[2]?.id, 'exp_enemy_scepter');
// bossImmunity 第 8～10 關轉換 10 點固定傷害（此處測試節杖對即死的 10 傷轉換）
const scepterHpBefore = gXinpi.players[1].board[2].hp;
// 節杖本身 8 血，打 10 傷會擊破它，先加高測試 10 傷規則
gXinpi.players[1].board[2].hp = 15;
assert.equal(S.tryBossImmunityBlock(gXinpi, 1, 2, '變形測試'), true);
assert.equal(gXinpi.players[1].board[2].hp, 5, '第 8～10 關 bossImmunity 應轉換為 10 點固定傷害');
gXinpi.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('exp_fodder_wei_escort'), 1, 1, 1);
const p1HpBeforeScepterBreak = gXinpi.players[1].hp;
gXinpi.players[1].board[2].hp = 0;
S.EngineHooks.cleanupDeadUnits(gXinpi);
assert.equal(gXinpi.players[1].board[1].armor, 0, '節杖擊破後敵全體護甲歸零');
assert.equal(gXinpi.players[1].hp, p1HpBeforeScepterBreak - 8, '節杖折斷應對敵主將造成 8 點崩潰真傷');

runLuo.slotBuffs[1] = { type: 'vanguard_camp', overloaded: false };
runLuo.stageIdx = 8;
const gManchong = S.createGameState(Campaign.enterBattle(runLuo));
S.performMulligan(gManchong, 0, []);
S.performMulligan(gManchong, 1, []);
assert.equal(gManchong.players[1].maxHp, 54);
assert.equal(gManchong.players[1].board[2]?.id, 'exp_boss_manchong');
gManchong.players[1].turnsTaken = 2;
ExpeditionStages.runStageHook(gManchong, 'onTurnEnd', { pIdx: 1 });
assert.equal(gManchong.players[0].pendingBurnTargetSlot, 1);
// 擊退滿寵可中斷毀營蓄力
gManchong.players[1].board[2].hp = 0;
S.EngineHooks.cleanupDeadUnits(gManchong);
assert.equal(gManchong.players[0].pendingBurnTargetSlot, null, '擊退滿寵休整應立即中斷毀營焚寨蓄力');

runLuo.stageIdx = 9;
const gCaorui = S.createGameState(Campaign.enterBattle(runLuo));
S.performMulligan(gCaorui, 0, []);
S.performMulligan(gCaorui, 1, []);
assert.equal(gCaorui.players[1].maxHp, 68);
S.EngineHooks.dealDamageToHero(gCaorui, 1, 40, '測試');
assert.equal(gCaorui.bossPhase, 2, '曹叡 ≤45% 血應進入二階段【大魏國運】');
assert.equal(gCaorui.players[1].enemyHandMode, 'intent_only', '曹叡二階段應轉為純意圖主導');
assert.equal(gCaorui.players[1].board.filter(u => u && u.id === 'exp_token_hubao').length, 5);

// 6.3 方案 B：東吳線（徐盛 45 血、陸遜 52 血、孫權 64 血坐陣＋君臣制衡／R1／R2／R3／二階段餘燼蔓延與天險 3 號位）
const runWu = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 2222 });
runWu.overtimeRouteId = 'wu_betrayal';
runWu.isOvertime = true;
runWu.stageIdx = 7;
const gXusheng = S.createGameState(Campaign.enterBattle(runWu));
S.performMulligan(gXusheng, 0, []);
S.performMulligan(gXusheng, 1, []);
assert.equal(gXusheng.players[1].maxHp, 45);
const decoys = gXusheng.players[1].board.map((u, i) => (u && u.id === 'exp_enemy_decoy' ? i : -1)).filter(x => x >= 0);
assert.equal(decoys.length, 2);
gXusheng.players[0].board[0] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 0, 0);
gXusheng.players[0].board[0].isPrep = false;
assert.equal(S.executeAttack(gXusheng, 0, 0, 'UNIT', decoys[0]), true);
assert.equal(gXusheng.players[0].board[0].frozenNextTurn, true);

runWu.stageIdx = 8;
const gLuxun = S.createGameState(Campaign.enterBattle(runWu));
S.performMulligan(gLuxun, 0, []);
S.performMulligan(gLuxun, 1, []);
assert.equal(gLuxun.players[1].maxHp, 52);
gLuxun.players[0].board[1] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, 1, 1);
gLuxun.players[0].board[2] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, 2, 1);
const wpHpBeforeLuxun = gLuxun.players[0].board[1].hp;
S.endTurn(gLuxun);
assert.equal(gLuxun.players[0].board[1].hp, wpHpBeforeLuxun - 2);
assert.ok(gLuxun.players[0].hand.some(c => c.id === 'exp_curse_plague'));

runWu.stageIdx = 9;
const gSunquan = S.createGameState(Campaign.enterBattle(runWu));
S.performMulligan(gSunquan, 0, []);
S.performMulligan(gSunquan, 1, []);
assert.equal(gSunquan.players[1].maxHp, 64);
assert.equal(gSunquan.players[1].board[2]?.id, 'exp_boss_sunquan');
// 孫權 R1：1/5 號位召錦帆水師並向中路推擠
gSunquan.players[0].board[0] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 0, 1);
gSunquan.players[1].turnsTaken = 1;
ExpeditionStages.runStageHook(gSunquan, 'onTurnEnd', { pIdx: 1 });
assert.equal(gSunquan.players[0].board[1]?.id, 'shu_liaohua', '孫權 R1 應將 1 號位友軍推擠至 2 號位');
assert.equal(gSunquan.players[1].board[0]?.id, 'exp_token_jinfan');
// 孫權二階段：1/5 赤壁餘燼（蔓延 +1）＆ 3 號位長江天險（+1費且免疫水火）
S.EngineHooks.dealDamageToHero(gSunquan, 1, 35, '測試');
assert.equal(gSunquan.bossPhase, 2);
assert.equal(gSunquan.players[0].flameSlots[0], true);
assert.equal(gSunquan.players[0].flameSlots[4], true);
assert.equal(gSunquan.players[0].chokeSlots[2], true);
assert.equal(gSunquan.players[0].chokeSlots[1], false);
assert.equal(S.getEffectiveCardCost(gSunquan, 0, S.createCardInstance('shu_liaohua'), 2), 2);
gSunquan.players[0].board[0] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, 0, 1); // 4hp
gSunquan.players[0].board[1] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, 1, 1); // 4hp
gSunquan.activePlayer = 0;
ExpeditionStages.runStageHook(gSunquan, 'onTurnEnd', { pIdx: 0 });
assert.equal(gSunquan.players[0].board[0].hp, 2, '1 號位赤壁餘燼應造成 2 穿甲傷');
assert.equal(gSunquan.players[0].board[1].hp, 3, '2 號位應受相鄰赤壁餘燼蔓延 1 傷');

// 6.4 方案 C：七星線（關羽本體直連 48＋拖刀蓄勢＋水淹清甲、曹操坐陣＋奸雄借勢＋招降叛變、武侯鏡像前 6 池＋陣地互換 3 回＋七星燈）
const runSeven = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 3333 });
runSeven.overtimeRouteId = 'seven_stars';
runSeven.isOvertime = true;
runSeven.stageIdx = 7;
const gGuanyu = S.createGameState(Campaign.enterBattle(runSeven));
S.performMulligan(gGuanyu, 0, []);
S.performMulligan(gGuanyu, 1, []);
assert.equal(gGuanyu.directBodyLink, true);
assert.equal(gGuanyu.players[1].maxHp, 48);
assert.equal(gGuanyu.players[1].board[2]?.id, 'exp_boss_guanyu');
// 未對關羽造成傷害 -> 回合末永久 +2 攻且移向最高攻格位
gGuanyu.players[0].board[0] = S.createUnitFromCard(S.createCardInstance('shu_machao'), 0, 0, 1); // 5攻
const gyAtkBefore = gGuanyu.players[1].board[2].atk;
gGuanyu._damagedGuanyuThisTurn = false;
gGuanyu.players[1].turnsTaken = 1; // R1 水淹七軍
ExpeditionStages.runStageHook(gGuanyu, 'onTurnEnd', { pIdx: 1 });
assert.equal(gGuanyu.players[1].board[0]?.bossRole, 'guanyu', '關羽應移向我方最高攻格位');
assert.equal(gGuanyu.players[1].board[0].atk, gyAtkBefore + 2, '未對關羽造成傷害時回合末永久 +2 攻');
assert.equal(gGuanyu.players[0].floodedSlots.filter(v => v > 0).length, 2, '關羽 R1 應淹沒 2 格');

runSeven.stageIdx = 8;
const gCaocao = S.createGameState(Campaign.enterBattle(runSeven));
S.performMulligan(gCaocao, 0, []);
S.performMulligan(gCaocao, 1, []);
assert.equal(gCaocao.players[1].maxHp, 56);
assert.equal(gCaocao.players[1].board[2]?.id, 'exp_boss_caocao');
// 奸雄借勢：打出 SR 卡，曹操獲 +2 甲
const caoArmorBefore = gCaocao.players[1].board[2].armor;
const srCard = S.createCardInstance('shu_zhangfei');
gCaocao.players[0].hand.push(srCard);
gCaocao.players[0].food = 10;
assert.equal(S.playGeneral(gCaocao, 0, srCard.uid, 2), true);
assert.equal(gCaocao.players[1].board[2].armor, caoArmorBefore + 2, '打出 SR 卡曹操應獲得 +2 護甲');
// 曹操 R2 標記最高費未位移叛變
gCaocao.players[1].turnsTaken = 2;
ExpeditionStages.runStageHook(gCaocao, 'onTurnEnd', { pIdx: 1 });
assert.equal(gCaocao.players[0].caocaoBetrayTarget?.origSlot, 2);
const p0HpBeforeBetray = gCaocao.players[0].hp;
gCaocao.activePlayer = 0;
ExpeditionStages.runStageHook(gCaocao, 'onTurnEnd', { pIdx: 0 });
assert.ok(gCaocao.players[0].hp < p0HpBeforeBetray, '未位移被招降友將回合末應叛變攻擊我方主將');

// 武侯鏡像：取前 6 名武將池、二階段互換 3 回合後換回＆七星燈 5 盞效果
const runMirror = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 4444 });
runMirror.overtimeRouteId = 'seven_stars';
runMirror.isOvertime = true;
runMirror.clearedMain7 = true;
runMirror.stageIdx = 9;
runMirror.slotBuffs = [{ type: 'vanguard_camp', overloaded: true }, null, null, null, null];
runMirror.deck = [
  ExpeditionCards.createDeckCardInstance('exp_seven_star_lamp', { mods: ['lightweight', 'stratagem'] }, 'm1'),
  ExpeditionCards.createDeckCardInstance('shu_zhaoyun', { atkBonus: 2, hpBonus: 2, mods: ['sharp', 'ironclad'] }, 'm4')
];
const gMirror = S.createGameState(Campaign.enterBattle(runMirror));
S.performMulligan(gMirror, 0, []);
S.performMulligan(gMirror, 1, []);
assert.equal(gMirror.players[1].maxHp, 66);
assert.equal(gMirror.campaign.mirrorUnitPool.length, 6, '武侯鏡像武將池應取前 6 名補齊');
// 奇門遁甲回合初部署鏡像武將
ExpeditionStages.runStageHook(gMirror, 'onTurnStart', { pIdx: 1 });
assert.ok(gMirror.players[1].board.some(Boolean), '奇門遁甲回合初應隨機部署 1 名鏡像武將');
// 二階段互換陣地 3 回合 + 5 盞七星燈
S.EngineHooks.dealDamageToHero(gMirror, 1, 35, '測試');
assert.equal(gMirror.bossPhase, 2);
assert.equal(gMirror.players[1].slotBuffs[0]?.type, 'vanguard_camp');
assert.equal(gMirror.sevenStarLamps, 5);
assert.equal(gMirror.slotSwapRemainingTurns, 3);
// 熄滅 1 盞燈 -> 全場費用 -1（最低 1）
gMirror.turnNumber = 12;
ExpeditionStages.runStageHook(gMirror, 'onTurnEnd', { pIdx: 1 });
assert.equal(gMirror.sevenStarLamps, 4);
assert.equal(S.getEffectiveCardCost(gMirror, 0, S.createCardInstance('shu_zhangfei')), 3, '七星燈熄 1～2 盞全場應 -1 費');

// 6.5 加時路線降低上局路線權重至 0.25 驗證
let sameCountNoLast = 0;
let sameCountWithLast = 0;
for (let k = 1; k <= 60; k++) {
  if (OvertimeRegistry.pickRouteForRun({ runSeed: k * 97, deterministic: false, unlockedStamps: ['luoyang', 'wu', 'seven_stars'] }) === 'luoyang_234') sameCountNoLast++;
  if (OvertimeRegistry.pickRouteForRun({ runSeed: k * 97, deterministic: false, unlockedStamps: ['luoyang', 'wu', 'seven_stars'], lastRouteId: 'luoyang_234' }) === 'luoyang_234') sameCountWithLast++;
}
assert.ok(sameCountWithLast < sameCountNoLast, '指定 lastRouteId 時權重降為 0.25 應顯著減少連續重複同路線');

// 6.6 第 7 關敗北保護 & 三印歸一
const runProt = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'WEI', seed: 3030 });
runProt.overtimeRouteId = 'luoyang_234';
runProt.clearedMain7 = true;
runProt.isOvertime = true;
runProt.retryCharges = 0;
runProt.stageIdx = 9;
runProt.clearedStages = 9;
const protRes = Campaign.resolveBattleResult(runProt, false, gCaorui);
assert.equal(protRes.status, 'OVERTIME_PROTECTED');
assert.equal(protRes.settlement.multiplier, 1);
assert.equal(Profile.getUnlockedOvertimeStamps().includes('luoyang'), false);

for (const [idx, rId] of ['luoyang_234', 'wu_betrayal', 'seven_stars'].entries()) {
  const clearRun = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 9000 + idx });
  clearRun.overtimeRouteId = rId;
  clearRun.clearedMain7 = true;
  clearRun.isOvertime = true;
  clearRun.stageIdx = 9;
  clearRun.clearedStages = 9;
  const vRes = Campaign.resolveBattleResult(clearRun, true, gCaorui);
  assert.equal(vRes.status, 'VICTORY');
  assert.equal(vRes.settlement.multiplier, 2);
}
assert.equal(Profile.getUnlockedOvertimeStamps().length, 3);
assert.equal(Profile.canSelectOvertimeRoute(), true);
assert.equal(Profile.hasLegendaryStarterSeal(), true);

// 6.7 驗證第 1～7 關數值曲線與 buildBossDeck
const expectedMainSizes = [10, 10, 0, 12, 0, 14, 20];
const expectedMainHp = [24, 26, 34, 38, 44, 46, 56];
for (let i = 0; i < 7; i++) {
  const st = ExpeditionStages.STAGE_DEFS[i];
  assert.equal(st.hp, expectedMainHp[i], `第 ${st.stageNo} 關血量應為 ${expectedMainHp[i]}`);
  assert.equal(st.deckSize, expectedMainSizes[i], `第 ${st.stageNo} 關 deckSize 應為 ${expectedMainSizes[i]}`);
  const bossDeck = Campaign.buildBossDeck(st, 1000 + st.stageNo);
  assert.equal(bossDeck.length, expectedMainSizes[i], `第 ${st.stageNo} 關 buildBossDeck 實際牌數應為 ${expectedMainSizes[i]}`);
}
for (const rId of OvertimeRegistry.ACTIVE_ROUTE_IDS) {
  const stages = OvertimeRegistry.getOvertimeStages(rId);
  assert.equal(stages.length, 3, `路線 ${rId} 應有 3 關加時 Boss`);
}

// 6.8 軍令狀失敗懲罰驗證（扣除 30 軍資，不足歸零）
const runDecreeFail = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 7777 });
runDecreeFail.gold = 50;
PostStage.confirmRouteAndDecree(runDecreeFail, 'STEADY', 'decree_blitz');
const gDecreeFail = { turnNumber: 20, players: [{ nonCurseTacticsPlayed: 0, unitsKilledTotal: 0, flankOccupiedTurns: 0, graveyard: [], hp: 30, maxHp: 30 }] };
const failRes = PostStage.beginPostBattle(runDecreeFail, gDecreeFail, ExpeditionStages.STAGE_DEFS[0], 0);
assert.equal(failRes.run.lastDecreeResult.success, false);
assert.equal(failRes.run.lastDecreeResult.penaltyGold, 30);
assert.equal(failRes.run.gold, 20, '軍令狀未達成應扣除 30 軍資 (50->20)');

const runDecreeFloor = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 7778 });
runDecreeFloor.gold = 10;
PostStage.confirmRouteAndDecree(runDecreeFloor, 'STEADY', 'decree_blitz');
const floorRes = PostStage.beginPostBattle(runDecreeFloor, gDecreeFail, ExpeditionStages.STAGE_DEFS[0], 0);
assert.equal(floorRes.run.lastDecreeResult.success, false);
assert.equal(floorRes.run.lastDecreeResult.penaltyGold, 10);
assert.equal(floorRes.run.gold, 0, '軍資不足 30 時失敗懲罰應扣至歸零而非負數');

// 6.9 木牛流馬印驗證（開局 +1 儲備糧草；糧倉上限 +1，不保留餘糧跨回合）
const runMuniu = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 8801 });
runMuniu.relics = ['relic_muniu'];
const gMuniu = S.createGameState(Campaign.enterBattle(runMuniu));
S.performMulligan(gMuniu, 0, []);
S.performMulligan(gMuniu, 1, []);
assert.equal(S.getReserveFoodCap(gMuniu, 0), 4, '裝備木牛流馬印後糧倉上限應為 4');
assert.equal(gMuniu.players[0].reserveFood, 1, '裝備木牛流馬印開局應獲 1 點儲備糧草');
gMuniu.players[0].reserveFood = 3;
gMuniu.players[0].food = 2;
S.endTurn(gMuniu);
assert.equal(gMuniu.players[0].reserveFood, 4, '回合末屯糧應可存滿至上限 4 點');
assert.equal(gMuniu.players[0]._carryFoodNextTurn || 0, 0, '新版木牛流馬印不應保留餘糧至 _carryFoodNextTurn');

// 6.10 司馬懿與《內奸密信》改版驗證（直接塞入玩家手牌不影響抽牌，且僅回合末滯留手牌觸發 +2/+2）
const runSpyCheck = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 8802 });
runSpyCheck.stageIdx = 6;
const gSpyCheck = S.createGameState(Campaign.enterBattle(runSpyCheck));
S.performMulligan(gSpyCheck, 0, []);
S.performMulligan(gSpyCheck, 1, []);
assert.equal(S.getUnitAtk(gSpyCheck.players[1].board[2], gSpyCheck), 3);
assert.equal(gSpyCheck.players[1].board[2].hp, 14);
const deckLenBeforeSimaHook = gSpyCheck.players[0].deck.length;
const handLenBeforeSimaHook = gSpyCheck.players[0].hand.length;
ExpeditionStages.runStageHook(gSpyCheck, 'onTurnEnd', { pIdx: 1 });
assert.equal(gSpyCheck.players[0].deck.length, deckLenBeforeSimaHook, '司馬懿塞密信不應放進牌庫頂，必須不影響玩家抽牌');
assert.equal(gSpyCheck.players[0].hand.length, handLenBeforeSimaHook + 1, '司馬懿回合末應直接塞 1 張《內奸密信》進玩家手牌');
const spyHandCard = gSpyCheck.players[0].hand.find(c => c.id === 'exp_curse_spy');
assert.ok(spyHandCard, '玩家手牌應直接收到《內奸密信》');
assert.equal(S.getUnitAtk(gSpyCheck.players[1].board[2], gSpyCheck), 3, '拿到《內奸密信》時司馬懿不應立即獲得 +2 攻');
assert.equal(gSpyCheck.players[1].board[2].hp, 14, '拿到《內奸密信》時司馬懿不應立即獲得 +2 血');
gSpyCheck.players[0].food = 3;
assert.equal(S.playTactic(gSpyCheck, 0, spyHandCard.uid, {}), true, '花 1 糧打出《內奸密信》應成功解除');
assert.equal(S.getUnitAtk(gSpyCheck.players[1].board[2], gSpyCheck), 3, '打出解除《內奸密信》後司馬懿不應成長');
assert.equal(gSpyCheck.players[1].board[2].hp, 14);
// 若回合末仍滯留手牌才觸發 +2/+2
gSpyCheck.players[0].hand.push(S.createCardInstance('exp_curse_spy'));
S.endTurn(gSpyCheck);
assert.equal(S.getUnitAtk(gSpyCheck.players[1].board[2], gSpyCheck), 5, '回合末滯留《內奸密信》於手牌應使 3 號位司馬懿 +2 攻 (3->5)');
assert.equal(gSpyCheck.players[1].board[2].hp, 16, '回合末滯留《內奸密信》於手牌應使 3 號位司馬懿 +2 血 (14->16)');

console.log('ALL_EXPEDITION_VERIFICATIONS_PASSED');

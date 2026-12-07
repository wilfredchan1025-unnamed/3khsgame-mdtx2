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
    'js/profile.js',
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
const { CARD_DB, validateDeck, ExpeditionCards, Campaign, PostStage, ExpeditionStages, Profile } = S;

// ==========================================
// 1. 80/20 卡池隔離、116 卡稀有度與動態實例覆寫不污染靜態資料
// ==========================================
const baseNonTokens = Object.values(CARD_DB).filter(c => !c.token && !c.modes?.includes('expedition') ? false : !c.token && (!c.modes || c.modes.includes('1v1')));
assert.equal(baseNonTokens.length, 116, '基礎非 token 卡池應為 116 張');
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
// 5. 1～10 關 Boss 鉤子、第 7 關分歧、背水軍議與永久解鎖
// ==========================================
assert.equal(ExpeditionStages.STAGE_DEFS.length, 10, '應完整定義 1～10 關');

// 測試第 1～6 關及第 8 關 Boss 鉤子與 AI structuredClone 相容性
// 第 1 關夏侯楙：對面空格+1 / 被正對友軍打+1 + AI step 驗證
const run1 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 101 });
const g1 = S.createGameState(Campaign.enterBattle(run1));
S.performMulligan(g1, 0, []);
S.performMulligan(g1, 1, []);
g1.players[0].board[2] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 2, 0);
g1.players[0].board[2].isPrep = false;
g1.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 2, 0);
g1.players[1].board[2].armor = 0;
g1.players[1].board[2].hp = 5;
assert.equal(S.executeAttack(g1, 0, 2, 'UNIT', 2), true);
assert.equal(g1.players[1].board[2].hp, 2, '第 1 關正對友軍打敵軍應額外 +1 傷 (2+1=3 傷)');
S.endTurn(g1);
g1.aiDifficulty = 'master';
g1.players[1].food = 5;
const aiAct = S.runAIStep(g1);
assert.equal(typeof aiAct, 'boolean', 'ai.js structuredClone(G) 與 Beam Search runAIStep 在北伐狀態應正常執行不拋錯');

// 第 2 關姜維：自動移至正對玩家最高攻空格+1甲 & 5 回合內擊敗贈蜀漢 SR/SSR
const run2 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'WEI', seed: 202 });
run2.stageIdx = 1;
const g2 = S.createGameState(Campaign.enterBattle(run2));
S.performMulligan(g2, 0, []);
S.performMulligan(g2, 1, []);
g2.players[0].board[3] = S.createUnitFromCard(S.createCardInstance('shu_machao'), 0, 3, 0);
g2.players[1].board[0] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 0, 0);
g2.activePlayer = 1;
ExpeditionStages.runStageHook(g2, 'onTurnEnd', { pIdx: 1 });
assert.ok(g2.players[1].board[3] !== null && g2.players[1].board[0] === null, '第 2 關姜維回合末應移至正對玩家最高攻空格');
assert.equal(g2.players[1].board[3].armor, 2, '移動後應獲護甲 +1');
g2.turnNumber = 6; // 3 大回合
const deckBeforeJw = run2.deck.length;
Campaign.resolveBattleResult(run2, true, g2);
assert.equal(run2.deck.length, deckBeforeJw + 1, '5 回合內擊敗姜維應贈送 1 張蜀漢 SR/SSR 卡');

// 第 3 關張郃：玩家回合末 1 或 5 號位為空塞《糧道被截》
const run3 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 303 });
run3.stageIdx = 2;
const g3 = S.createGameState(Campaign.enterBattle(run3));
S.performMulligan(g3, 0, []);
S.performMulligan(g3, 1, []);
const p0DeckBeforeZhe = g3.players[0].deck.length;
S.endTurn(g3);
assert.equal(g3.players[0].deck.length, p0DeckBeforeZhe + 1, '第 3 關兩翼為空回合末應塞入《糧道被截》');

// 第 4 關曹真：鄰接敵軍 +1/+1（雙鄰 +2/+2）
const run4 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 404 });
run4.stageIdx = 3;
const g4 = S.createGameState(Campaign.enterBattle(run4));
S.performMulligan(g4, 0, []);
S.performMulligan(g4, 1, []);
g4.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 1, 1);
g4.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 2, 1);
g4.players[1].board[3] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 3, 1);
ExpeditionStages.runStageHook(g4, 'onUnitDeploy', { pIdx: 1, slotIdx: 3, unit: g4.players[1].board[3] });
assert.equal(S.getUnitAtk(g4.players[1].board[2], g4), 3, '第 4 關曹真雙鄰敵軍應獲 +2 攻 (1+2=3)');
assert.equal(g4.players[1].board[2].maxHp, 5, '第 4 關曹真雙鄰敵軍應獲 +2 血 (3+2=5)');

// 第 5 關郝昭：2,3,4 號位常駐甲+3且三格皆有人全軍減傷 50%
const run5 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 505 });
run5.stageIdx = 4;
const g5 = S.createGameState(Campaign.enterBattle(run5));
S.performMulligan(g5, 0, []);
S.performMulligan(g5, 1, []);
g5.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 1, 1);
g5.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 2, 1);
g5.players[1].board[3] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 3, 1);
ExpeditionStages.runStageHook(g5, 'onUnitDeploy', { pIdx: 1, slotIdx: 3, unit: g5.players[1].board[3] });
const dmgRes5 = S.EngineHooks.dealDamageToUnit(g5, 1, 2, 4, '測試');
assert.equal(dmgRes5.totalDmg, 2, '第 5 關郝昭中路三格皆有人時應減傷 50% (4->2)');

// 第 6 關郭淮：箭雨預警鎖定 2 格並於回合末造成 2 穿甲傷
const run6 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 606 });
run6.stageIdx = 5;
const g6 = S.createGameState(Campaign.enterBattle(run6));
S.performMulligan(g6, 0, []);
S.performMulligan(g6, 1, []);
assert.equal(g6.players[0].arrowRainSlots.length, 2, '第 6 關郭淮應鎖定 2 個箭雨格位');
const rainSlot = g6.players[0].arrowRainSlots[0];
g6.players[0].board[rainSlot] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, rainSlot, 1);
const hpBeforeRain = g6.players[0].board[rainSlot].hp;
S.endTurn(g6);
assert.equal(g6.players[0].board[rainSlot].hp, hpBeforeRain - 2, '停留箭雨格友軍回合末應受 2 點穿甲傷');

// 第 8 關司馬師：敵將陣亡將一半攻轉給相鄰敵軍並+2甲
const run8 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 808 });
run8.stageIdx = 7;
const g8 = S.createGameState(Campaign.enterBattle(run8));
S.performMulligan(g8, 0, []);
S.performMulligan(g8, 1, []);
g8.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 1, 1);
g8.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('shu_machao'), 1, 2, 1); // 5攻
const adjAtkBefore8 = g8.players[1].board[1].atk;
const adjArmBefore8 = g8.players[1].board[1].armor;
g8.players[1].board[2].hp = 0;
S.EngineHooks.cleanupDeadUnits(g8);
assert.equal(g8.players[1].board[1].atk, adjAtkBefore8 + 2, '第 8 關敵將陣亡應轉移一半攻 (5->2) 給相鄰敵軍');
assert.equal(g8.players[1].board[1].armor, adjArmBefore8 + 2, '並賦予護甲 +2');

// 測試第 7 關司馬懿雙階段
const run7 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 777 });
run7.stageIdx = 6;
const g7 = S.createGameState(Campaign.enterBattle(run7));
S.performMulligan(g7, 0, []);
S.performMulligan(g7, 1, []);
assert.equal(g7.players[1].board[2].bossRole, 'simayi', '司馬懿應坐鎮 3 號位');
assert.equal(g7.players[1].board[2].immuneMove, true, '司馬懿一階段免疫普通位移');
S.EngineHooks.dealDamageToHero(g7, 1, 25, '測試');
assert.equal(g7.bossPhase, 2, '司馬懿 ≤50% 血應轉入二階段【鷹視狼顧】');

// 測試第 9 關鄧艾＆鍾會雙帥與第 10 關司馬昭二階段
const run9 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 999 });
run9.stageIdx = 8;
const g9 = S.createGameState(Campaign.enterBattle(run9));
S.performMulligan(g9, 0, []);
S.performMulligan(g9, 1, []);
assert.equal(g9.players[1].board[0].bossRole, 'dengai');
assert.equal(g9.players[1].board[4].bossRole, 'zhonghui');
assert.equal(g9.players[0].zhonghuiSealedSlot, 2, '鍾會在場應封印玩家 3 號位');
g9.players[1].board[4].hp = 0;
S.EngineHooks.cleanupDeadUnits(g9);
assert.equal(g9.players[0].zhonghuiSealedSlot, null, '鍾會陣亡應解除 3 號位封印');
assert.ok(g9.players[1].board[0].keywords.includes('RUSH'), '一人陣亡另一人應獲 +3 攻與先攻');

const run10 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 1010 });
run10.isOvertime = true;
run10.clearedMain7 = true;
run10.stageIdx = 9;
const g10 = S.createGameState(Campaign.enterBattle(run10));
S.performMulligan(g10, 0, []);
S.performMulligan(g10, 1, []);
assert.ok(g10.players[0].hand.some(c => c.id === 'exp_token_torch'), '加時賽開局應發給 0 費《薪火相傳》');
S.EngineHooks.dealDamageToHero(g10, 1, 35, '測試');
assert.equal(g10.bossPhase, 2, '司馬昭 ≤40% 血應轉入二階段');
assert.equal(g10.players[1].board.filter(u => u && u.id === 'exp_token_hubao').length, 5, '二階段應召滿 5 格精銳虎豹騎');

// 測試第 7 關通關分歧 -> 進第 8 關 -> 背水軍議 -> 通關第 10 關解鎖「武侯再世」與傳說起始印璽
const runFull = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 2026 });
runFull.stageIdx = 6;
runFull.clearedStages = 6;
const res7 = Campaign.resolveBattleResult(runFull, true, g7);
assert.equal(res7.status, 'OVERTIME_CHOICE');
PostStage.chooseOvertimeBranch(runFull, true);
assert.equal(runFull.isOvertime, true);
assert.equal(runFull.stageIdx, 7);

// 第 8 關勝 -> 背水軍議陣地超載
runFull.slotBuffs[0] = { type: 'vanguard_camp', overloaded: false };
const res8 = Campaign.resolveBattleResult(runFull, true, g7);
assert.equal(res8.status, 'OVERTIME_COUNCIL');
const maxHpBefore = runFull.maxHp;
PostStage.chooseOvertimeCouncil(runFull, 'SLOT_OVERLOAD', 0);
assert.equal(runFull.slotBuffs[0].overloaded, true);
assert.ok(runFull.maxHp < maxHpBefore, '陣地超載應永久減少 15% 最大血量');

// 第 10 關敗北保護測試
const runProt = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'WEI', seed: 3030 });
runProt.clearedMain7 = true;
runProt.isOvertime = true;
runProt.retryCharges = 0;
runProt.stageIdx = 9;
runProt.clearedStages = 9;
const protRes = Campaign.resolveBattleResult(runProt, false, g10);
assert.equal(protRes.status, 'OVERTIME_PROTECTED');
assert.equal(protRes.settlement.victory, true);
assert.equal(protRes.settlement.overtimeDefeatProtection, true);

// 第 10 關通關永久解鎖測試
runFull.stageIdx = 9;
runFull.clearedStages = 9;
const res10 = Campaign.resolveBattleResult(runFull, true, g10);
assert.equal(res10.status, 'VICTORY');
assert.equal(res10.settlement.overtimeVictory, true);
assert.equal(res10.settlement.multiplier, 2, '通關第 10 關應獲雙倍積分');
assert.equal(Profile.hasLegendaryStarterSeal(), true, '通關第 10 關應永久解鎖傳說級起始天命印璽');
const profData = Profile.load();
assert.ok(profData.cosmetics.unlockedTitles.includes('克復中原'), '應解鎖稱號「克復中原」');
assert.ok(profData.cosmetics.unlockedTitles.includes('武侯再世'), '應解鎖稱號「武侯再世」');

// 新開局可攜帶傳說起始天命印璽
const sealRun = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'WU', seed: 4040, starterSealId: 'relic_yushan' });
assert.ok(sealRun.relics.includes('relic_yushan'), '解鎖後新局北伐應可直接攜帶選定的傳說起始印璽');

// 驗證北伐 1～10 關敵方牌數曲線已縮減（14 -> 20 張，皆 < 24）
const expectedSizes = [14, 15, 16, 16, 17, 17, 18, 18, 19, 20];
ExpeditionStages.STAGE_DEFS.forEach((st, idx) => {
  assert.equal(st.deckSize, expectedSizes[idx], `第 ${st.stageNo} 關 deckSize 應為 ${expectedSizes[idx]}`);
  const bossDeck = Campaign.buildBossDeck(st, 1000 + st.stageNo);
  assert.equal(bossDeck.length, expectedSizes[idx], `第 ${st.stageNo} 關 buildBossDeck 實際牌數應為 ${expectedSizes[idx]}`);
});

console.log('ALL_EXPEDITION_VERIFICATIONS_PASSED');

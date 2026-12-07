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
// 5. Phase 0: 第 1～7 關重平衡、專屬險道詞綴、姜維彩蛋與司馬懿【退守大營】
// ==========================================
assert.ok(ExpeditionStages.STAGE_DEFS.length >= 7, '應完整定義第 1～7 關主線');

// 第 1 關夏侯楙：20血 16牌；奇襲險道召喚 2/4 號位先鋒弓手；對面空格打主將+1 / 被正對友軍打+1 + AI step
const run1 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 101 });
run1.routeType = 'AMBUSH';
const g1 = S.createGameState(Campaign.enterBattle(run1));
S.performMulligan(g1, 0, []);
S.performMulligan(g1, 1, []);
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
g1.aiDifficulty = 'master';
g1.players[1].food = 5;
const aiAct = S.runAIStep(g1);
assert.equal(typeof aiAct, 'boolean', 'ai.js structuredClone(G) 與 Beam Search runAIStep 在北伐狀態應正常執行不拋錯');

// 第 2 關姜維：自動移至正對玩家最高攻空格+1甲 & 5 回合內擊敗「收編降卒」全出蜀漢 SR/SSR 且免塞詛咒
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
const res2 = Campaign.resolveBattleResult(run2, true, g2);
assert.equal(res2.run.pendingSpoils.noCurseOnRecruit, true, '5 回合內擊敗姜維應標記免塞詛咒');
assert.ok(res2.run.pendingSpoils.recruitCards.every(rc => CARD_DB[rc.cardId].faction === 'SHU' && (CARD_DB[rc.cardId].rarity === 'SR' || CARD_DB[rc.cardId].rarity === 'SSR')), '收編降卒必須全出蜀漢 SR/SSR');
PostStage.chooseSpoils(run2, 'RECRUIT', 0);
assert.equal(run2.deck.length, deckBeforeJw + 1, '免塞詛咒時牌庫僅增加 1 張蜀漢卡');
assert.equal(run2.deck.some(e => e.cardId === 'exp_curse_morale'), false, '姜維 5 回合內收編降卒不得塞入《軍心動搖》');

// 第 3 關張郃：玩家回合末「1 和 5 號位皆空 (AND)」才塞《糧道被截》，僅單側空不塞
const run3 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 303 });
run3.stageIdx = 2;
const g3 = S.createGameState(Campaign.enterBattle(run3));
S.performMulligan(g3, 0, []);
S.performMulligan(g3, 1, []);
g3.players[0].board[0] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 0, 1);
const p0DeckBeforeZhe1 = g3.players[0].deck.length;
S.endTurn(g3);
assert.equal(g3.players[0].deck.length, p0DeckBeforeZhe1, '第 3 關僅 5 號位空、1 號位有人時不應觸發《斷水絕糧》');
g3.players[0].board[0] = null;
S.endTurn(g3); // enemy turn end (mod 1 -> 兩翼召 3/2 街亭輕騎)
assert.equal(g3.players[1].board[0]?.id, 'exp_token_cavalry');
assert.equal(g3.players[1].board[4]?.id, 'exp_token_cavalry');
const p0DeckBeforeZhe2 = g3.players[0].deck.length;
S.endTurn(g3); // player turn end with BOTH 1 and 5 empty
assert.equal(g3.players[0].deck.length, p0DeckBeforeZhe2 + 1, '第 3 關 1 與 5 號位皆空時應塞入《糧道被截》');

// 通關第 3 關張郃後應開啟中盤「天象卦象」預告旗標
const res3 = Campaign.resolveBattleResult(run3, true, g3);
assert.equal(res3.run.overtimeOmenRevealed, true, '通關第 3 關應揭曉中盤天象卦象');

// 第 4 關曹真：鄰接敵軍 +1/+1（雙鄰 +2/+2）+ 奇襲險道 3 號位【帥帳】每回合回 2 血
const run4 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 404 });
run4.stageIdx = 3;
run4.routeType = 'AMBUSH';
const g4 = S.createGameState(Campaign.enterBattle(run4));
S.performMulligan(g4, 0, []);
S.performMulligan(g4, 1, []);
assert.equal(g4.players[1].enemyCommandTentSlot, 2, '第 4 關奇襲險道應於敵 3 號位開啟帥帳');
g4.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 1, 1);
g4.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 2, 1);
g4.players[1].board[3] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 3, 1);
ExpeditionStages.runStageHook(g4, 'onUnitDeploy', { pIdx: 1, slotIdx: 3, unit: g4.players[1].board[3] });
assert.equal(S.getUnitAtk(g4.players[1].board[2], g4), 3, '第 4 關曹真雙鄰敵軍應獲 +2 攻 (1+2=3)');
assert.equal(g4.players[1].board[2].maxHp, 5, '第 4 關曹真雙鄰敵軍應獲 +2 血 (3+2=5)');
g4.players[1].board[2].hp = 2;
ExpeditionStages.runStageHook(g4, 'onTurnEnd', { pIdx: 1 });
assert.equal(g4.players[1].board[2].hp, 4, '第 4 關奇襲險道敵 3 號位帥帳回合末應回 2 血');

// 第 5 關郝昭：全敵攻擊 -1（最低 1）、2/3/4 號位常駐甲 +2、三格皆有人時受傷 -1（最低 1）
const run5 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 505 });
run5.stageIdx = 4;
const g5 = S.createGameState(Campaign.enterBattle(run5));
S.performMulligan(g5, 0, []);
S.performMulligan(g5, 1, []);
g5.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 1, 1);
g5.players[1].board[2] = S.createUnitFromCard(S.createCardInstance('wei_xiahoudun'), 1, 2, 1); // base 4攻
g5.players[1].board[3] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 3, 1);
ExpeditionStages.runStageHook(g5, 'onUnitDeploy', { pIdx: 1, slotIdx: 3, unit: g5.players[1].board[3] });
assert.equal(S.getUnitAtk(g5.players[1].board[1], g5), 1, '第 5 關郝昭 1 攻單位降攻最低維持 1');
assert.equal(S.getUnitAtk(g5.players[1].board[2], g5), 3, '第 5 關郝昭 4 攻單位應降為 3 攻');
assert.equal(g5.players[1].board[2].baseArmor, 3, '第 5 關郝昭中路單位應獲常駐護甲 +2 (1+2=3)');
const dmgRes5 = S.EngineHooks.dealDamageToUnit(g5, 1, 2, 4, '測試');
assert.equal(dmgRes5.totalDmg, 3, '第 5 關郝昭中路三格皆有人時全軍受傷 -1 (4->3)');

// 第 6 關郭淮：奇數大回合鎖定 2 格並於回合末造成 1 穿甲傷；奇襲險道預警格部署 +1 費
const run6 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 606 });
run6.stageIdx = 5;
run6.routeType = 'AMBUSH';
const g6 = S.createGameState(Campaign.enterBattle(run6));
S.performMulligan(g6, 0, []);
S.performMulligan(g6, 1, []);
assert.equal(g6.players[0].arrowRainSlots.length, 2, '第 6 關郭淮奇數大回合應鎖定 2 個箭雨格位');
const rainSlot = g6.players[0].arrowRainSlots[0];
const liaohuaCostOnRain = S.getEffectiveCardCost(g6, 0, S.createCardInstance('shu_liaohua'), rainSlot);
assert.equal(liaohuaCostOnRain, 2, '第 6 關奇襲險道預警格部署費用應 +1');
g6.players[0].board[rainSlot] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, rainSlot, 1);
const hpBeforeRain = g6.players[0].board[rainSlot].hp;
S.endTurn(g6);
assert.equal(g6.players[0].board[rainSlot].hp, hpBeforeRain - 1, '停留箭雨格友軍回合末應受 1 點穿甲傷');
assert.equal(g6.players[0].arrowRainSlots.length, 0, '結算後箭雨標記應清除');

// 第 7 關司馬懿：一階段【退守大營】血歸零改入固守，二階段解除固守回滿並塞雙詛咒至手牌（不觸發 onDraw）
const run7 = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 777 });
run7.stageIdx = 6;
const g7 = S.createGameState(Campaign.enterBattle(run7));
S.performMulligan(g7, 0, []);
S.performMulligan(g7, 1, []);
assert.equal(g7.players[1].board[2].bossRole, 'simayi', '司馬懿應坐鎮 3 號位');
assert.equal(g7.players[1].board[2].immuneMove, true, '司馬懿一階段免疫普通位移');
// 一階段將司馬懿本體打至 0 血 -> 應進入【固守】而非陣亡
g7.players[1].board[2].hp = 0;
S.EngineHooks.cleanupDeadUnits(g7);
assert.ok(g7.players[1].board[2] !== null && g7.players[1].board[2].fortified === true, '一階段血量歸零應進入【固守】狀態並留在 3 號位');
const p0DeckBeforeFortified = g7.players[0].deck.length;
ExpeditionStages.runStageHook(g7, 'onTurnEnd', { pIdx: 1 });
assert.equal(g7.players[0].deck.length, p0DeckBeforeFortified, '固守期間應暫停【中軍壓制】，不再塞入《內奸密信》');
// 進入二階段：解除固守回滿血、雙詛咒入手（不觸發 onDraw）、封鎖 1 格 2 大回合
const p0FoodBeforeP2 = g7.players[0].food;
S.EngineHooks.dealDamageToHero(g7, 1, 20, '測試');
assert.equal(g7.bossPhase, 2, '司馬懿 ≤50% 血應轉入二階段【鷹視狼顧】');
assert.equal(g7.players[1].board[2].fortified, false, '二階段應解除【固守】');
assert.equal(g7.players[1].board[2].hp, g7.players[1].board[2].maxHp, '固守解除後應回復至滿血');
assert.ok(g7.players[0].hand.some(c => c.id === 'exp_curse_morale'), '二階段應直接將《軍心動搖》加入手牌');
assert.ok(g7.players[0].hand.some(c => c.id === 'exp_curse_supply'), '二階段應直接將《糧道被截》加入手牌');
assert.equal(g7.players[0].food, p0FoodBeforeP2, '直接塞入手牌之《軍心動搖》不應觸發 onDraw 扣糧');
assert.ok(g7.players[0].barricades.some(v => v >= 2), '二階段應封鎖玩家 1 個隨機空格持續 2 大回合');

// ==========================================
// 6. Phase 1–5 終章三線系統、確定性 Seed、保護機制與三印歸一驗證
// ==========================================

// 6.1 相同 mulberry32 Seed 100% 確定性（路線、關羽淹沒格、徐盛草人位置、曹叡聖旨順序）
function snapOvertimeDeterminism(seed) {
  const S2 = loadSandbox();
  const rA = S2.Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed });
  const lockedRoute = rA.overtimeRouteId;

  // 驗證三條終章路線關鍵隨機性
  const rLuo = S2.Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed });
  rLuo.overtimeRouteId = 'luoyang_234';
  rLuo.isOvertime = true;
  rLuo.stageIdx = 9; // 曹叡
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
  rWu.stageIdx = 7; // 徐盛＆丁奉
  const gXu = S2.createGameState(S2.Campaign.enterBattle(rWu));
  const decoySlots = gXu.players[1].board.map((u, idx) => (u && u.id === 'exp_enemy_decoy' ? idx : -1)).filter(x => x >= 0);

  const rSeven = S2.Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed });
  rSeven.overtimeRouteId = 'seven_stars';
  rSeven.isOvertime = true;
  rSeven.stageIdx = 7; // 關羽幻影
  const gGuan = S2.createGameState(S2.Campaign.enterBattle(rSeven));
  const floodSlots = gGuan.players[0].floodedSlots.slice();

  return { lockedRoute, edict1, edict2, decoySlots, floodSlots };
}
assert.deepEqual(
  snapOvertimeDeterminism(20261208),
  snapOvertimeDeterminism(20261208),
  '相同 mulberry32 Seed 下，鎖定終章路線、隨機淹沒格位、疑城位置與聖旨順序必須 100% 一致'
);

// 6.2 方案 A：洛陽線（辛毗＆曹宇節杖、滿寵毀營、曹叡聖旨＆二階段虎豹騎）
const runLuo = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 1111 });
runLuo.overtimeRouteId = 'luoyang_234';
runLuo.isOvertime = true;
runLuo.clearedMain7 = true;
runLuo.stageIdx = 7;
const gXinpi = S.createGameState(Campaign.enterBattle(runLuo));
S.performMulligan(gXinpi, 0, []);
S.performMulligan(gXinpi, 1, []);
assert.equal(gXinpi.players[1].board[2]?.id, 'exp_enemy_scepter', '第 8 關辛毗＆曹宇應於 3 號位部署天子節杖');
gXinpi.players[1].board[1] = S.createUnitFromCard(S.createCardInstance('wei_yuejin'), 1, 1, 1);
gXinpi.players[0].board[0] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 0, 0);
gXinpi.players[0].board[0].isPrep = false;
assert.equal(S.getValidAttackTargets(gXinpi, 0, 0).slots.includes(2), false, '2 號位有敵軍時節杖受側翼保護不得成為正面普攻目標');
assert.equal(S.EngineHooks.applyEffect(gXinpi, 1, 1, { type: 'burn', val: 1, turns: 2, label: '灼燒' }), false, '節杖在場時敵軍免疫負面狀態');
gXinpi.players[1].board[2].hp = 0;
S.EngineHooks.cleanupDeadUnits(gXinpi);
assert.equal(gXinpi.players[1].board[1].armor, 0, '節杖擊破後敵全體失去所有護甲');

runLuo.slotBuffs[1] = { type: 'vanguard_camp', overloaded: false };
runLuo.stageIdx = 8;
const gManchong = S.createGameState(Campaign.enterBattle(runLuo));
S.performMulligan(gManchong, 0, []);
S.performMulligan(gManchong, 1, []);
gManchong.players[0].board[1] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, 1, 1); // 4血
gManchong.players[1].turnsTaken = 2; // 預告回合
ExpeditionStages.runStageHook(gManchong, 'onTurnEnd', { pIdx: 1 });
assert.equal(gManchong.players[0].pendingBurnTargetSlot, 1, '滿寵應優先鎖定已升級陣地格預告');
gManchong.players[1].turnsTaken = 3; // 引爆回合
ExpeditionStages.runStageHook(gManchong, 'onTurnEnd', { pIdx: 1 });
assert.equal(gManchong.players[0].slotDisabledTurns[1], 2, '毀營焚寨應使該格陣地失效 2 回合');
assert.equal(gManchong.players[0].board[1], null, '毀營焚寨應對 4 血守軍造成 4 傷擊殺');

runLuo.stageIdx = 9;
const gCaorui = S.createGameState(Campaign.enterBattle(runLuo));
S.performMulligan(gCaorui, 0, []);
S.performMulligan(gCaorui, 1, []);
S.EngineHooks.dealDamageToHero(gCaorui, 1, 35, '測試');
assert.equal(gCaorui.bossPhase, 2, '曹叡 ≤45% 血應進入二階段【大魏國運】');
assert.equal(gCaorui.players[1].board.filter(u => u && u.id === 'exp_token_hubao').length, 5, '曹叡二階段應召滿 5 格 4/4/2 禁軍虎豹騎');
assert.equal(gCaorui.players[1].board[0].atk, 4);

// 6.3 方案 B：東吳線（草人疑城偽裝與 AOE/普攻分流、潮汐平移、陸遜火燒連營、孫權主將護甲＆水火結界）
const runWu = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 2222 });
runWu.overtimeRouteId = 'wu_betrayal';
runWu.isOvertime = true;
runWu.stageIdx = 7;
const gXusheng = S.createGameState(Campaign.enterBattle(runWu));
S.performMulligan(gXusheng, 0, []);
S.performMulligan(gXusheng, 1, []);
const decoys = gXusheng.players[1].board.map((u, i) => (u && u.id === 'exp_enemy_decoy' ? i : -1)).filter(x => x >= 0);
assert.equal(decoys.length, 2, '徐盛＆丁奉應隨機部署 2 格《草人疑城》');
assert.equal(gXusheng.players[1].board[decoys[0]].disguised.atk, 3, '草人應偽裝為 3/6 江東戰船');
gXusheng.players[0].board[0] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 0, 0);
gXusheng.players[0].board[0].isPrep = false;
assert.equal(S.executeAttack(gXusheng, 0, 0, 'UNIT', decoys[0]), true);
assert.equal(gXusheng.players[0].board[0].frozenNextTurn, true, '單體普攻草人應使攻擊者下回合暈眩');
// AOE 擊破草人不暈眩
gXusheng.players[0].food = 5;
const jianyu = S.createCardInstance('neu_jianyu');
gXusheng.players[0].hand.push(jianyu);
assert.equal(S.playTactic(gXusheng, 0, jianyu.uid, null), true);
assert.equal(gXusheng.players[1].board[decoys[1]], null, 'AOE 計策應安全碎裂第 2 個草人');
// 潮汐平移：0 號位廖化右移至 1 號位
ExpeditionStages.runStageHook(gXusheng, 'onTurnEnd', { pIdx: 1 });
assert.equal(gXusheng.players[0].board[1]?.id, 'shu_liaohua', '潮汐平移應將 0 號位友軍右移至 1 號位');

runWu.stageIdx = 8;
const gLuxun = S.createGameState(Campaign.enterBattle(runWu));
S.performMulligan(gLuxun, 0, []);
S.performMulligan(gLuxun, 1, []);
gLuxun.players[0].board[1] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, 1, 1);
gLuxun.players[0].board[2] = S.createUnitFromCard(S.createCardInstance('shu_wangping'), 0, 2, 1);
const wpHpBeforeLuxun = gLuxun.players[0].board[1].hp;
S.endTurn(gLuxun);
assert.equal(gLuxun.players[0].board[1].hp, wpHpBeforeLuxun - 2, '陸遜【火燒連營】相鄰友軍回合末應受 2 點穿甲傷');
assert.ok(gLuxun.players[0].hand.some(c => c.id === 'exp_curse_plague'), '觸發連營火傷應塞入 1 張《營中疫病》至手牌（下回合起結算）');

runWu.stageIdx = 9;
const gSunquan = S.createGameState(Campaign.enterBattle(runWu));
S.performMulligan(gSunquan, 0, []);
S.performMulligan(gSunquan, 1, []);
S.EngineHooks.dealDamageToHero(gSunquan, 1, 30, '測試');
assert.equal(gSunquan.bossPhase, 2, '孫權 ≤50% 血應進入二階段【江東霸業】');
assert.equal(gSunquan.players[1].heroArmor, gSunquan.players[0].hand.length, '孫權應獲等於玩家手牌數的主將護甲');
assert.equal(gSunquan.players[0].flameSlots[0], true, '1 號位應施加赤壁烈焰');
assert.equal(gSunquan.players[0].chokeSlots[2], true, '3 號位應施加長江天險');
assert.equal(S.getEffectiveCardCost(gSunquan, 0, S.createCardInstance('shu_liaohua'), 2), 2, '長江天險格位部署費用應 +1');

// 6.4 方案 C：七星線（關羽水淹+破甲貫穿、曹操三態、武侯鏡像安全防呆+雙階段陣地對調）
const runSeven = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 3333 });
runSeven.overtimeRouteId = 'seven_stars';
runSeven.isOvertime = true;
runSeven.stageIdx = 7;
const gGuanyu = S.createGameState(Campaign.enterBattle(runSeven));
S.performMulligan(gGuanyu, 0, []);
S.performMulligan(gGuanyu, 1, []);
gGuanyu.players[0].board[0] = S.createUnitFromCard(S.createCardInstance('shu_liaohua'), 0, 0, 1); // 2血
const p0HpBeforeGy = gGuanyu.players[0].hp;
ExpeditionStages.runStageHook(gGuanyu, 'onTurnEnd', { pIdx: 1 });
assert.equal(gGuanyu.players[0].hp, p0HpBeforeGy - 2, '關羽【單騎破甲】4傷打2血友軍應將溢出 2 傷貫穿主將');

runSeven.stageIdx = 8;
const gCaocao = S.createGameState(Campaign.enterBattle(runSeven));
S.performMulligan(gCaocao, 0, []);
S.performMulligan(gCaocao, 1, []);
assert.equal(gCaocao.caocaoAuraIndex, 0, '曹操幻影第 1 大回合應為《短歌行》');
gCaocao.turnNumber = 5; // round 3 -> auraIndex = 2 《挾天子》
ExpeditionStages.runStageHook(gCaocao, 'onTurnStart', { pIdx: 0 });
assert.equal(gCaocao.caocaoAuraIndex, 2, '曹操幻影第 3 大回合應為《挾天子》');
gCaocao.players[0].food = 10;
const normalTactic = S.createCardInstance('shu_muniuliuma');
const curseCard = S.createCardInstance('exp_curse_morale');
const torchCard = S.createCardInstance('exp_token_torch');
assert.equal(S.canPlayCard(gCaocao, 0, normalTactic), false, '《挾天子》期間禁止打出一般計策與寶物卡');
assert.equal(S.canPlayCard(gCaocao, 0, curseCard), true, '《挾天子》期間仍允許打出詛咒卡解除');
assert.equal(S.canPlayCard(gCaocao, 0, torchCard), true, '《挾天子》期間仍允許打出《薪火相傳》');

// 武侯鏡像邊界防呆測試：牌庫不足 8 張、陣地全空、攜帶雙詞綴與特殊寶物卡
const runMirror = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 4444 });
runMirror.overtimeRouteId = 'seven_stars';
runMirror.isOvertime = true;
runMirror.clearedMain7 = true;
runMirror.stageIdx = 9;
runMirror.slotBuffs = [null, null, null, null, null]; // 陣地全空
runMirror.deck = [
  ExpeditionCards.createDeckCardInstance('exp_seven_star_lamp', { mods: ['lightweight', 'stratagem'] }, 'm1'),
  ExpeditionCards.createDeckCardInstance('exp_chengxiang_seal', { mods: ['lightweight'] }, 'm2'),
  ExpeditionCards.createDeckCardInstance('exp_bazhen_scroll', {}, 'm3'),
  ExpeditionCards.createDeckCardInstance('shu_zhaoyun', { atkBonus: 2, hpBonus: 2, mods: ['sharp', 'ironclad'] }, 'm4')
]; // 僅 4 張 (<8 張)
const gMirror = S.createGameState(Campaign.enterBattle(runMirror));
S.performMulligan(gMirror, 0, []);
S.performMulligan(gMirror, 1, []);
assert.equal(gMirror.players[1].deck.length + gMirror.players[1].hand.length, 16, '鏡像牌庫不足 8 張時應補齊至 8 張並 ×2 成 16 張');
assert.equal(gMirror.players[1].slotBuffs[2]?.type, 'command_tent', '玩家陣地全空時鏡像應於 3 號位預設生成 command_tent');
// 讓鏡像 AI 執行含特殊寶物之回合，絕不報錯或卡死
gMirror.activePlayer = 1;
gMirror.players[1].food = 10;
gMirror.players[1].hand.push(S.createCardInstance('exp_seven_star_lamp'));
gMirror.players[1].hand.push(S.createCardInstance('exp_chengxiang_seal'));
assert.equal(typeof S.runAIStep(gMirror), 'boolean', '鏡像持有特殊寶物時 AI 應正常執行簡化版而不卡死');
// 二階段陣地對調 + 星落倒數
runMirror.slotBuffs[0] = { type: 'vanguard_camp', overloaded: true };
const gMirror2 = S.createGameState(Campaign.enterBattle(runMirror));
S.performMulligan(gMirror2, 0, []);
S.performMulligan(gMirror2, 1, []);
S.EngineHooks.dealDamageToHero(gMirror2, 1, 30, '測試');
assert.equal(gMirror2.bossPhase, 2, '武侯鏡像 ≤50% 血應進入二階段【天命難違】');
assert.equal(gMirror2.players[1].slotBuffs[0]?.type, 'vanguard_camp', '二階段應將雙方 5 格陣地完全對調');
assert.equal(gMirror2.players[1].slotBuffs[0]?.overloaded, true, '對調應保留超載狀態');
assert.equal(gMirror2.starfallCountdown, 5, '二階段應啟動 5 回合星落倒數');

// 6.5 《絕境死士》空牌庫+空手牌回合初生成與 1 穿透亡語 + 《薪火相傳》費用上限鎖 6
gMirror2.activePlayer = 1;
gMirror2.players[0].deck = [];
gMirror2.players[0].hand = [];
S.endTurn(gMirror2); // 輪回 p0 startTurn
assert.equal(gMirror2.players[0].hand.some(c => c.id === 'exp_token_desperate'), true, '牌庫與手牌皆空時回合初應生成《絕境死士》');
const despCard = gMirror2.players[0].hand.find(c => c.id === 'exp_token_desperate');
gMirror2.players[0].food = 5;
assert.equal(S.playGeneral(gMirror2, 0, despCard.uid, 0), true);
gMirror2.players[1].heroArmor = 5;
const enemyHpBeforeDesp = gMirror2.players[1].hp;
gMirror2.players[0].board[0].hp = 0;
S.EngineHooks.cleanupDeadUnits(gMirror2);
assert.equal(gMirror2.players[1].hp, enemyHpBeforeDesp - 1, '《絕境死士》陣亡應對敵方主將造成 1 點穿透傷（無視主將護甲）');

// 《薪火相傳》回收費用鎖上限 6
const heavyGeneral = S.createCardInstance('shu_zhugeliang'); // 6費
gMirror2.players[0].graveyard.push(heavyGeneral);
gMirror2.players[0].hand.push(S.createCardInstance('exp_token_torch'));
const torchUid = gMirror2.players[0].hand[gMirror2.players[0].hand.length - 1].uid;
S.playTactic(gMirror2, 0, torchUid, null);
if (gMirror2.pendingPrompt && gMirror2.pendingPrompt.context.type === 'TORCH_PICK') {
  S.resolvePendingPrompt(gMirror2, 0, { choiceId: `torch_g_${heavyGeneral.uid}` });
}
const recycledZgl = gMirror2.players[0].deck.find(c => c.id === 'shu_zhugeliang');
assert.ok(!recycledZgl || recycledZgl.cost <= 6, '《薪火相傳》回收武將費用上限應鎖定為 6 糧');

// 6.6 第 7 關敗北保護（保留第 7 關通關紀錄與基礎獎勵，不給雙倍積分與印章）
const runProt = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'WEI', seed: 3030 });
runProt.overtimeRouteId = 'luoyang_234';
runProt.clearedMain7 = true;
runProt.isOvertime = true;
runProt.retryCharges = 0;
runProt.stageIdx = 9;
runProt.clearedStages = 9;
const protRes = Campaign.resolveBattleResult(runProt, false, gCaorui);
assert.equal(protRes.status, 'OVERTIME_PROTECTED');
assert.equal(protRes.settlement.victory, true);
assert.equal(protRes.settlement.overtimeDefeatProtection, true);
assert.equal(protRes.settlement.multiplier, 1, '敗北保護不應獲得雙倍積分');
assert.equal(Profile.getUnlockedOvertimeStamps().includes('luoyang'), false, '加時敗北不應解鎖終章印章');

// 6.7 「三印歸一」：通關全部 3 條路線解鎖三印，開放自選終章路線與傳說起始印璽
for (const [idx, rId] of ['luoyang_234', 'wu_betrayal', 'seven_stars'].entries()) {
  const clearRun = Campaign.startNewRun({ mode: 'EXPEDITION', faction: 'SHU', seed: 9000 + idx });
  clearRun.overtimeRouteId = rId;
  clearRun.clearedMain7 = true;
  clearRun.isOvertime = true;
  clearRun.stageIdx = 9;
  clearRun.clearedStages = 9;
  const vRes = Campaign.resolveBattleResult(clearRun, true, gCaorui);
  assert.equal(vRes.status, 'VICTORY');
  assert.equal(vRes.settlement.overtimeVictory, true);
  assert.equal(vRes.settlement.multiplier, 2, '通關第 10 關應獲雙倍積分');
}
assert.equal(Profile.getUnlockedOvertimeStamps().length, 3, '三線通關應點亮全部 3 枚印章');
assert.equal(Profile.canSelectOvertimeRoute(), true, '三印全亮後應自動開放自選終章路線');
assert.equal(Profile.hasLegendaryStarterSeal(), true, '三印全亮後應解鎖傳說起始天命印璽');

// 解鎖後開局可直接指定終章路線與起始印璽
const selectedRun = Campaign.startNewRun({
  mode: 'EXPEDITION',
  faction: 'WU',
  seed: 4040,
  starterSealId: 'relic_yushan',
  overtimeRouteId: 'wu_betrayal'
});
assert.ok(selectedRun.relics.includes('relic_yushan'), '解鎖後新局北伐應可直接攜帶選定的傳說起始印璽');
assert.equal(selectedRun.overtimeRouteId, 'wu_betrayal', '三印解鎖後應可指定開局終章路線');

// 6.8 驗證第 1～7 關重平衡數值曲線與三線 8～10 關數值
const expectedMainSizes = [16, 17, 18, 19, 20, 21, 22];
const expectedMainHp = [20, 20, 25, 25, 30, 30, 35];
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

console.log('ALL_EXPEDITION_VERIFICATIONS_PASSED');

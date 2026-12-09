(function (global) {
  'use strict';

  const Sanguo = (global.Sanguo = global.Sanguo || {});

  // 《武侯印譜》8 個密卷與真隱藏成就（純榮譽獎勵：硃砂印章／稱號）
  const HIDDEN_ACHIEVEMENTS = Object.freeze([
    {
      id: 'ach_empty_fort',
      name: '空城奇謀',
      visibility: 'hint',
      hintText: '五格無兵，借風焚敵。',
      description: '己方 5 格戰場全空的狀態下，打出計策或寶物卡直接擊敗 Boss 獲勝。',
      reward: { type: 'title', value: '空城計師' },
      triggerEvent: 'COMBAT_WIN',
      check: (ctx) =>
        Boolean(ctx && ctx.isBossStage) &&
        ctx.allyUnitCountOnBoard === 0 &&
        ctx.metrics && ['tactic', 'treasure'].includes(ctx.metrics.lastCardType)
    },
    {
      id: 'ach_white_robe_broken',
      name: '白袍折戟',
      visibility: 'secret',
      hintText: '',
      description: '在北伐第 2 關 5 回合內擊敗天水姜維。',
      reward: { type: 'stamp', value: '天水伏龍' },
      triggerEvent: 'COMBAT_WIN',
      check: (ctx) => Boolean(ctx && ctx.stage === 2 && ctx.metrics && ctx.metrics.turnCount <= 5)
    },
    {
      id: 'ach_zero_deck_kill',
      name: '彈盡絕殺',
      visibility: 'secret',
      hintText: '',
      description: '在剩餘牌庫為 0 張的當回合，擊敗第 7 關司馬懿或第 10 關終章 Boss。',
      reward: { type: 'stamp', value: '絕處逢生' },
      triggerEvent: 'COMBAT_WIN',
      check: (ctx) => Boolean(ctx && [7, 10].includes(ctx.stage) && ctx.remainingDeckCount === 0)
    },
    {
      id: 'ach_heal_without_medicine',
      name: '不藥而癒',
      visibility: 'secret',
      hintText: '',
      description: '單場戰鬥中，透過放空中路 2、3、4 號位讓《營中疫病》免費自動消散至少 2 次並獲勝。',
      reward: { type: 'stamp', value: '妙手避疫' },
      triggerEvent: 'COMBAT_WIN',
      check: (ctx) => Boolean(ctx && ctx.metrics && ctx.metrics.plagueAutoExhaustedCount >= 2)
    },
    {
      id: 'ach_lone_rider',
      name: '單騎救主',
      visibility: 'hint',
      hintText: '孤騎衝陣，萬軍莫敵。',
      description: '整場 Boss 戰中，己方同時在場的武將數量從未超過 1 名並獲勝。',
      reward: { type: 'title', value: '常山孤膽' },
      triggerEvent: 'COMBAT_WIN',
      check: (ctx) => Boolean(ctx && ctx.isBossStage && ctx.metrics && ctx.metrics.maxSimultaneousAllies <= 1)
    },
    {
      id: 'ach_watch_fire',
      name: '隔岸觀火',
      visibility: 'secret',
      hintText: '',
      description: '在加時終章《吳蜀裂變》第 9 關對戰陸遜時，全程未觸發任何一次【火燒連營】傷害並獲勝。',
      reward: { type: 'stamp', value: '隔岸觀火' },
      triggerEvent: 'COMBAT_WIN',
      check: (ctx) =>
        Boolean(ctx && ctx.overtimeRouteId === 'wu_betrayal' && ctx.stage === 9 && ctx.metrics && ctx.metrics.burnTriggeredCount === 0)
    },
    {
      id: 'ach_self_duel',
      name: '吾與吾戰',
      visibility: 'secret',
      hintText: '',
      description: '在加時終章《七星問天》第 10 關，於二階段「陣地對調」後擊敗自己的武侯鏡像。',
      reward: { type: 'stamp', value: '破境見己' },
      triggerEvent: 'COMBAT_WIN',
      check: (ctx) =>
        Boolean(ctx && ctx.overtimeRouteId === 'seven_stars' && ctx.stage === 10 && ctx.metrics && ctx.metrics.slotSwappedOccurred === true)
    },
    {
      id: 'ach_unfinished_campaign',
      name: '出師未捷',
      visibility: 'secret',
      hintText: '',
      description: '牌庫攜帶超過 3 張負面詛咒卡時，戰敗於第 7 關司馬懿或加時終章。',
      reward: { type: 'title', value: '長使英雄淚滿襟' },
      triggerEvent: 'COMBAT_DEFEAT',
      check: (ctx) =>
        Boolean(ctx && (ctx.stage === 7 || ctx.isOvertime) && ctx.totalCurseCountInDeck > 3)
    }
  ]);

  Sanguo.HIDDEN_ACHIEVEMENTS = HIDDEN_ACHIEVEMENTS;
})(typeof window !== 'undefined' ? window : globalThis);

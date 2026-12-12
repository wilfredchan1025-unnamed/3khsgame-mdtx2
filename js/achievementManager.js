(function (global) {
  'use strict';

  const Sanguo = (global.Sanguo = global.Sanguo || {});

  const toastQueue = [];
  let toastActive = false;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRewardLabel(ach) {
    if (!ach || !ach.reward) return '';
    return ach.reward.type === 'title'
      ? `稱號【${ach.reward.value}】`
      : `硃砂印章【${ach.reward.value}】`;
  }

  function formatShortRewardHint(ach) {
    if (!ach || !ach.reward) return '';
    return ach.reward.type === 'title'
      ? `獲得稱號：${ach.reward.value}`
      : `獲得印章：${ach.reward.value}`;
  }

  function ensureToastRoot() {
    if (typeof document === 'undefined') return null;
    let root = document.getElementById('achievement-toast-root');
    if (!root && document.body) {
      root = document.createElement('div');
      root.id = 'achievement-toast-root';
      root.className = 'ach-toast-root';
      root.setAttribute('aria-live', 'polite');
      document.body.appendChild(root);
    }
    return root;
  }

  function playSealSfx() {
    try {
      if (Sanguo.Sound && typeof Sanguo.Sound.playSfx === 'function') {
        Sanguo.Sound.playSfx('stamp_seal');
      } else if (typeof Sanguo.playSfx === 'function') {
        Sanguo.playSfx('stamp_seal');
      }
    } catch (_) {}
  }

  function drainToastQueue() {
    if (toastActive || toastQueue.length === 0) return;
    if (typeof document === 'undefined') {
      toastQueue.length = 0;
      return;
    }
    const root = ensureToastRoot();
    if (!root) {
      toastQueue.length = 0;
      return;
    }
    toastActive = true;
    const ach = toastQueue.shift();

    playSealSfx();

    const el = document.createElement('div');
    el.className = 'ach-stamp-toast';
    el.innerHTML = `
      <div class="ach-stamp-seal">${ach.visibility === 'secret' ? '秘印' : '印譜'}</div>
      <div class="min-w-0 flex-1">
        <div class="ach-stamp-kicker">${ach.visibility === 'secret' ? '【隱藏成就解鎖】' : '【青史留名】'}</div>
        <div class="ach-stamp-title">${escapeHtml(ach.name)}</div>
        <div class="ach-stamp-reward">${escapeHtml(formatShortRewardHint(ach))}</div>
      </div>
    `;
    root.appendChild(el);

    setTimeout(() => {
      el.classList.add('is-leaving');
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
        toastActive = false;
        drainToastQueue();
      }, 300);
    }, 3500);
  }

  function enqueueToasts(items) {
    if (!Array.isArray(items) || items.length === 0) return;
    for (const item of items) {
      if (item) toastQueue.push(item);
    }
    drainToastQueue();
  }

  function getCatalog() {
    return Array.isArray(Sanguo.HIDDEN_ACHIEVEMENTS) ? Sanguo.HIDDEN_ACHIEVEMENTS : [];
  }

  function isUnlocked(profileObj, achId) {
    if (profileObj && profileObj.achievements && profileObj.achievements[achId]) return true;
    if (Sanguo.Profile && typeof Sanguo.Profile.isAchievementUnlocked === 'function') {
      return Sanguo.Profile.isAchievementUnlocked(achId);
    }
    return false;
  }

  function emit(eventName, ctx) {
    const catalog = getCatalog();
    if (!eventName || catalog.length === 0) return [];
    const prof = (Sanguo.Profile && typeof Sanguo.Profile.load === 'function')
      ? Sanguo.Profile.load()
      : null;

    const newlyMet = [];
    for (const ach of catalog) {
      if (ach.triggerEvent !== eventName) continue;
      if (isUnlocked(prof, ach.id)) continue;
      let passed = false;
      try {
        passed = Boolean(typeof ach.check === 'function' && ach.check(ctx));
      } catch (_) {
        passed = false;
      }
      if (passed) newlyMet.push(ach);
    }

    if (newlyMet.length > 0) {
      if (Sanguo.Profile && typeof Sanguo.Profile.unlockHiddenAchievements === 'function') {
        Sanguo.Profile.unlockHiddenAchievements(newlyMet);
      }
      enqueueToasts(newlyMet);
    }
    return newlyMet;
  }

  // 防劇透圖鑑資料結構：未解鎖的 secret 絕不輸出任何名稱／條件／ID，僅計數為 lockedSecretCount
  function getGalleryData(profileObj) {
    const catalog = getCatalog();
    const prof = profileObj || (Sanguo.Profile && typeof Sanguo.Profile.load === 'function' ? Sanguo.Profile.load() : { achievements: {}, cosmetics: {} });
    const unlockedMap = (prof && prof.achievements) ? prof.achievements : {};
    const items = [];
    let lockedSecretCount = 0;
    let unlockedCount = 0;

    for (const ach of catalog) {
      const unlocked = Boolean(unlockedMap[ach.id]);
      if (unlocked) unlockedCount += 1;

      if (ach.visibility === 'secret' && !unlocked) {
        lockedSecretCount += 1;
        continue;
      }

      if (ach.visibility === 'hint' && !unlocked) {
        items.push({
          id: ach.id,
          name: ach.name,
          visibility: 'hint',
          unlocked: false,
          hintText: ach.hintText || '',
          rewardLabel: formatRewardLabel(ach)
        });
      } else {
        items.push({
          id: ach.id,
          name: ach.name,
          visibility: ach.visibility,
          unlocked: true,
          description: ach.description || '',
          reward: ach.reward,
          rewardLabel: formatRewardLabel(ach)
        });
      }
    }

    const unlockedStamps = (prof && prof.cosmetics && Array.isArray(prof.cosmetics.unlockedStamps))
      ? prof.cosmetics.unlockedStamps.slice()
      : [];

    return {
      items,
      lockedSecretCount,
      unlockedStamps,
      unlockedCount,
      totalCount: catalog.length
    };
  }

  Sanguo.AchievementManager = {
    emit,
    enqueueToasts,
    getGalleryData,
    formatRewardLabel
  };
})(typeof window !== 'undefined' ? window : globalThis);

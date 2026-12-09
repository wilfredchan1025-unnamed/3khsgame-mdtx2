(function (global) {
  'use strict';

  const Sanguo = global.Sanguo = global.Sanguo || {};

  let backendAvailable = false;
  let initialized = false;
  let currentUser = null;
  let applyServerProfileFn = null;
  let clearServerProfileFn = null;
  let bridgeLocked = false;
  const updateListeners = new Set();

  function notifyUpdate() {
    updateListeners.forEach(fn => {
      try { fn({ backendAvailable, user: currentUser }); } catch (_) {}
    });
  }

  function _bindProfileBridge(applyFn, clearFn) {
    if (bridgeLocked) return false;
    if (typeof applyFn === 'function' && typeof clearFn === 'function') {
      applyServerProfileFn = applyFn;
      clearServerProfileFn = clearFn;
      bridgeLocked = true;
      return true;
    }
    return false;
  }

  function applyProfileSnapshot(profile) {
    if (applyServerProfileFn && profile) {
      applyServerProfileFn(profile);
    }
  }

  function clearProfileSnapshot() {
    if (clearServerProfileFn) {
      clearServerProfileFn();
    }
  }

  function isHttpOrigin() {
    try {
      return typeof global.location === 'object' &&
        (global.location.protocol === 'http:' || global.location.protocol === 'https:');
    } catch (_) {
      return false;
    }
  }

  function getApiBase() {
    const raw = typeof global.SANGUO_API_BASE === 'string' ? global.SANGUO_API_BASE : '';
    return raw ? raw.trim().replace(/\/+$/, '') : '';
  }

  async function requestJson(url, options = {}) {
    if (!isHttpOrigin() || typeof global.fetch !== 'function') {
      return { ok: false, networkError: true, error: '目前為離線模式' };
    }
    const apiBase = getApiBase();
    const targetUrl = apiBase ? (apiBase + url) : url;
    const headers = Object.assign({}, options.headers || {});
    if (options.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    try {
      const resp = await global.fetch(targetUrl, {
        method: options.method || 'GET',
        credentials: apiBase ? 'include' : 'same-origin',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined
      });
      let data = null;
      try {
        data = await resp.json();
      } catch (_) {
        data = null;
      }
      const isJsonObject = Boolean(data && typeof data === 'object');
      if (resp.status === 405 || !isJsonObject) {
        if (backendAvailable) {
          backendAvailable = false;
          notifyUpdate();
        }
        if (resp.status === 405) {
          return {
            ok: false,
            status: 405,
            error: '目前為純靜態環境，未啟動帳號伺服器（405）；若要註冊請執行 npm start 啟動後端，否則可直接以本機存檔遊玩'
          };
        }
      } else {
        backendAvailable = true;
      }
      if (!resp.ok || !isJsonObject || data.ok === false) {
        return {
          ok: false,
          status: resp.status,
          error: (isJsonObject && data.error) || `請求失敗 (${resp.status})`
        };
      }
      return data;
    } catch (_) {
      return { ok: false, networkError: true, error: '無法連線至遊戲伺服器' };
    }
  }

  async function fetchProfile() {
    const res = await requestJson('/api/profile');
    if (res.ok && res.profile) {
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  const EXPLICIT_LOGOUT_KEY = 'sanguo_explicit_logout';

  function safeSessionGet(key) {
    try {
      return global.sessionStorage ? global.sessionStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeSessionSet(key, val) {
    try {
      if (global.sessionStorage) global.sessionStorage.setItem(key, val);
    } catch (_) {}
  }

  function safeSessionRemove(key) {
    try {
      if (global.sessionStorage) global.sessionStorage.removeItem(key);
    } catch (_) {}
  }

  function getPendingLocalEnvelope() {
    try {
      if (global.Sanguo && global.Sanguo.Profile && typeof global.Sanguo.Profile.getSignedLocalEnvelope === 'function') {
        return global.Sanguo.Profile.getSignedLocalEnvelope();
      }
    } catch (_) {}
    return null;
  }

  function confirmMigrationIfImported(res) {
    try {
      if (res && res.ok && res.migration && res.migration.imported && global.Sanguo && global.Sanguo.Profile && typeof global.Sanguo.Profile.markLocalProfileMigrated === 'function') {
        global.Sanguo.Profile.markLocalProfileMigrated();
      }
    } catch (_) {}
  }

  async function init() {
    if (initialized) return { backendAvailable, user: currentUser };
    initialized = true;
    if (!isHttpOrigin()) {
      backendAvailable = false;
      return { backendAvailable: false, user: null };
    }
    const me = await requestJson('/api/auth/me');
    if (!me.ok || typeof me.authenticated !== 'boolean') {
      backendAvailable = false;
      currentUser = null;
      notifyUpdate();
      return { backendAvailable: false, user: null };
    }
    backendAvailable = true;
    currentUser = me.authenticated ? me.user : null;
    if (currentUser) {
      await fetchProfile();
    } else if (safeSessionGet(EXPLICIT_LOGOUT_KEY) !== '1') {
      await loginAsGuest();
    } else {
      clearProfileSnapshot();
      notifyUpdate();
    }
    return { backendAvailable, user: currentUser };
  }

  async function register(username, password) {
    const localEnvelope = getPendingLocalEnvelope();
    const res = await requestJson('/api/auth/register', {
      method: 'POST',
      body: localEnvelope ? { username, password, localEnvelope } : { username, password }
    });
    if (res.ok) {
      safeSessionRemove(EXPLICIT_LOGOUT_KEY);
      confirmMigrationIfImported(res);
      currentUser = res.user;
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function login(username, password) {
    const res = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { username, password }
    });
    if (res.ok) {
      safeSessionRemove(EXPLICIT_LOGOUT_KEY);
      currentUser = res.user;
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function loginAsGuest() {
    const localEnvelope = getPendingLocalEnvelope();
    const res = await requestJson('/api/auth/guest', {
      method: 'POST',
      body: localEnvelope ? { localEnvelope } : {}
    });
    if (res.ok) {
      safeSessionRemove(EXPLICIT_LOGOUT_KEY);
      confirmMigrationIfImported(res);
      currentUser = res.user;
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function upgradeGuest(username, password) {
    const res = await requestJson('/api/auth/upgrade', {
      method: 'POST',
      body: { username, password }
    });
    if (res.ok) {
      currentUser = res.user;
      if (res.profile) applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function logout() {
    safeSessionSet(EXPLICIT_LOGOUT_KEY, '1');
    const res = await requestJson('/api/auth/logout', {
      method: 'POST',
      body: {}
    });
    currentUser = null;
    clearProfileSnapshot();
    notifyUpdate();
    return res;
  }

  async function fetchLedger(limit = 30) {
    return requestJson(`/api/profile/ledger?limit=${encodeURIComponent(limit)}`);
  }

  async function buyShopItem(itemId) {
    const res = await requestJson('/api/shop/buy', {
      method: 'POST',
      body: { itemId }
    });
    if (res.ok && res.profile) {
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function equipCosmetic(category, cosmeticId) {
    const res = await requestJson('/api/profile/equip', {
      method: 'POST',
      body: { category, cosmeticId }
    });
    if (res.ok && res.profile) {
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function claimDailyBonus() {
    const res = await requestJson('/api/wallet/daily-bonus', {
      method: 'POST',
      body: {}
    });
    if (res.ok && res.profile) {
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function claimOneTimeBonus() {
    const res = await requestJson('/api/wallet/one-time-bonus', {
      method: 'POST',
      body: {}
    });
    if (res.ok && res.profile) {
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function startMatch(payload) {
    if (!currentUser) return { ok: false, error: '尚未登入' };
    return requestJson('/api/matches/start', {
      method: 'POST',
      body: payload || {}
    });
  }

  async function finishMatch(payload) {
    if (!currentUser) return { ok: false, error: '尚未登入' };
    const res = await requestJson('/api/matches/finish', {
      method: 'POST',
      body: payload || {}
    });
    if (res.ok && res.profile) {
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function startCampaign(payload) {
    if (!currentUser) return { ok: false, error: '尚未登入' };
    return requestJson('/api/campaign/start', {
      method: 'POST',
      body: payload || {}
    });
  }

  async function finishCampaign(payload) {
    if (!currentUser) return { ok: false, error: '尚未登入' };
    const res = await requestJson('/api/campaign/finish', {
      method: 'POST',
      body: payload || {}
    });
    if (res.ok && res.profile) {
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  async function unlockHiddenAchievements(achievementIds) {
    if (!currentUser) return { ok: false, error: '尚未登入' };
    if (!Array.isArray(achievementIds) || achievementIds.length === 0) return { ok: true };
    const res = await requestJson('/api/achievements/unlock-hidden', {
      method: 'POST',
      body: { achievementIds }
    });
    if (res.ok && res.profile) {
      applyProfileSnapshot(res.profile);
      notifyUpdate();
    }
    return res;
  }

  function isBackendAvailable() {
    return backendAvailable;
  }

  function isAuthenticated() {
    return Boolean(backendAvailable && currentUser);
  }

  function getUser() {
    return currentUser ? Object.freeze(Object.assign({}, currentUser)) : null;
  }

  function onUpdate(cb) {
    if (typeof cb !== 'function') return () => {};
    updateListeners.add(cb);
    return () => updateListeners.delete(cb);
  }

  Sanguo.Api = Object.freeze({
    init,
    isBackendAvailable,
    isAuthenticated,
    getUser,
    onUpdate,
    register,
    login,
    loginAsGuest,
    upgradeGuest,
    logout,
    fetchProfile,
    fetchLedger,
    buyShopItem,
    equipCosmetic,
    claimDailyBonus,
    claimOneTimeBonus,
    startMatch,
    finishMatch,
    startCampaign,
    finishCampaign,
    unlockHiddenAchievements,
    _bindProfileBridge
  });
})(typeof window !== 'undefined' ? window : globalThis);

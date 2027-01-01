import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, set, onValue, get, update, remove, runTransaction, onDisconnect, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import {
    firebaseConfig,
    DEFAULT_BONUS_POINTS,
    ZOOM_STEP,
    defaultTestQuestions,
    defaultAwards,
    defaultAwardsV2,
    normalizeTestFoulPenalty,
    normalizeZoomScale,
    normalizeHiddenSections,
    normalizeOptionShuffleRounds,
    normalizeRoster,
    normalizeGameRules,
    normalizeAwards,
    normalizeQuestions,
    normalizeBonusQuestions,
    normalizeMusicQuestions,
    buildActiveQuestions,
    buildIdentityKey,
    calculateQuestionScore,
    savedProfileKey,
    state
} from "./config-state.js";

let db = null;
let roomRef = null;
let playerRef = null;
let renderCallback = () => {};
let lastSyncedPresenceAt = 0;
let buzzesByIdCache = {};
let renderTimer = null;
let lastRenderAt = 0;

function scheduleRender(force = false) {
    if (hasOpenModal()) return;
    if (force) {
        if (renderTimer) { clearTimeout(renderTimer); renderTimer = null; }
        lastRenderAt = Date.now();
        renderCallback();
        return;
    }
    const isHotBuzzPhase = (state.role === 'player' && (state.gamePhase === 'PLAYING' || state.gamePhase === 'TEST' || state.gamePhase === 'MUSIC') && state.status === 'GO' && state.myChoice === null && !state.isFouled);
    const minGap = isHotBuzzPhase ? 300 : (state.role === 'host' ? 100 : 80);
    const elapsed = Date.now() - lastRenderAt;
    if (elapsed >= minGap) {
        lastRenderAt = Date.now();
        renderCallback();
    } else if (!renderTimer) {
        renderTimer = setTimeout(() => {
            renderTimer = null;
            lastRenderAt = Date.now();
            if (!hasOpenModal()) renderCallback();
        }, minGap - elapsed);
    }
}

const DEVICE_ID_STORAGE_KEY = 'fst_尾牙_device_id_v1';

function getOrCreateDeviceId() {
    try {
        let devId = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
        if (!devId) {
            devId = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
            localStorage.setItem(DEVICE_ID_STORAGE_KEY, devId);
        }
        return devId;
    } catch (e) {
        return 'dev_fallback_' + Math.random().toString(36).slice(2, 10);
    }
}

export function setRenderCallback(fn) {
    renderCallback = fn;
}

export function getCurrentRegularList() {
    if (Array.isArray(state.activeQuestions) && state.activeQuestions.length > 0) {
        return normalizeQuestions(state.activeQuestions);
    }
    const all = normalizeQuestions(state.questions);
    const enabled = all.filter(q => q.enabled !== false);
    return enabled.length > 0 ? enabled : all;
}

export function getCurrentTestList() {
    const all = normalizeQuestions(state.testQuestions, defaultTestQuestions);
    const enabled = all.filter(q => q.enabled !== false);
    return enabled.length > 0 ? enabled : all;
}

export function getCurrentBonusList() {
    const all = normalizeBonusQuestions(state.bonusQuestions);
    const enabled = all.filter(q => q.enabled !== false);
    return enabled.length > 0 ? enabled : all;
}

export function getAwardForRank(rankNumber) {
    const awards = Array.isArray(state.awards) ? state.awards : [];
    const found = awards.find(a => Number(a.rank) === Number(rankNumber));
    return found ? found.name : "";
}

export function getMergedCompanyRoster() {
    const map = new Map();
    normalizeRoster(state.roster).forEach(emp => {
        const key = buildIdentityKey(emp.name, emp.dept, emp.id);
        map.set(key, {
            key,
            id: emp.id,
            name: emp.name,
            dept: emp.dept || '未填寫',
            group: emp.group || ''
        });
    });
    Object.entries(state.players || {}).forEach(([pkey, p]) => {
        if (!p || !p.name) return;
        const key = p.identityKey || pkey;
        if (!map.has(key)) {
            map.set(key, {
                key,
                id: p.rosterId || key,
                name: p.name,
                dept: p.dept || '未填寫',
                group: p.group || ''
            });
        }
    });
    return Array.from(map.values());
}

export function getGroupOptionsForBonusQ(bonusQ) {
    if (bonusQ && bonusQ.customGroups) {
        const customSet = new Set(
            bonusQ.customGroups.split(/[,，、\n]+/).map(s => s.trim()).filter(Boolean)
        );
        if (customSet.size > 0) {
            return Array.from(customSet);
        }
    }
    const set = new Set();
    getMergedCompanyRoster().forEach(emp => {
        if (emp.group && emp.group.trim()) set.add(emp.group.trim());
    });
    if (set.size === 0) {
        ['第 1 桌', '第 2 桌', '第 3 桌', '第 4 桌'].forEach(g => set.add(g));
    }
    return Array.from(set);
}

export function getBonusCandidates(bonusQ) {
    const mode = (bonusQ && bonusQ.mode) || 'A';
    if (mode === 'A') {
        const opts = (bonusQ && bonusQ.options) || { A: '選項 A', B: '選項 B', C: '選項 C', D: '選項 D' };
        return ['A', 'B', 'C', 'D'].map(k => ({
            value: k,
            label: `${k}. ${opts[k] || `選項 ${k}`}`,
            shortLabel: `選項 ${k}`,
            sub: ''
        }));
    }
    if (mode === 'B') {
        return getMergedCompanyRoster().map(emp => ({
            value: emp.key,
            label: `${emp.name}（${emp.dept}${emp.group ? '・' + emp.group : ''}）`,
            shortLabel: emp.name,
            sub: `${emp.dept}${emp.group ? '・' + emp.group : ''}`,
            dept: emp.dept,
            group: emp.group
        }));
    }
    return getGroupOptionsForBonusQ(bonusQ).map(grp => ({
        value: grp,
        label: grp,
        shortLabel: grp,
        sub: '組別 / 桌號'
    }));
}

export function playSound(type) {
    if (!state.soundEnabled) return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        if (type === 'go') {
            osc.frequency.setValueAtTime(587.33, ctx.currentTime);
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            osc.start();
            osc.stop(ctx.currentTime + 0.15);
        } else if (type === 'foul') {
            osc.frequency.setValueAtTime(150, ctx.currentTime);
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            osc.start();
            osc.stop(ctx.currentTime + 0.3);
        } else if (type === 'correct') {
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            gain.gain.setValueAtTime(0.25, ctx.currentTime);
            osc.start();
            osc.stop(ctx.currentTime + 0.2);
        } else {
            osc.frequency.setValueAtTime(440, ctx.currentTime);
            gain.gain.setValueAtTime(0.2, ctx.currentTime);
            osc.start();
            osc.stop(ctx.currentTime + 0.1);
        }
    } catch (e) {}
}

function hasOpenModal() {
    return Boolean(
        state.showEditorHubModal ||
        state.showEditModal ||
        state.showTestEditModal ||
        state.showBonusEditModal ||
        state.showMusicEditModal ||
        state.showRosterModal ||
        state.showRulesModal ||
        state.showAwardsModal ||
        state.showPasswordModal
    );
}

export async function applyHostFullscreenState(forceEnter = null) {
    if (state.role !== 'host') return;
    const currentlyFs = Boolean(document.fullscreenElement);
    const wantFs = typeof forceEnter === 'boolean' ? forceEnter : !currentlyFs;
    try {
        if (wantFs && !currentlyFs && document.documentElement.requestFullscreen) {
            await document.documentElement.requestFullscreen();
            state.hostFullscreenPending = false;
            state.isHostFullscreen = Boolean(document.fullscreenElement);
        } else if (!wantFs && currentlyFs && document.exitFullscreen) {
            await document.exitFullscreen();
            state.hostFullscreenPending = false;
            state.isHostFullscreen = Boolean(document.fullscreenElement);
        } else {
            state.isHostFullscreen = currentlyFs;
            state.hostFullscreenPending = false;
        }
    } catch (e) {
        state.hostFullscreenPending = false;
    }
    renderCallback();
}

document.addEventListener('fullscreenchange', () => {
    if (state.role !== 'host') return;
    state.isHostFullscreen = Boolean(document.fullscreenElement);
    state.hostFullscreenPending = false;
    if (!hasOpenModal()) renderCallback();
});

export async function syncOnlinePresenceIfJoined() {
    if (state.role !== 'player' || !state.isJoined || !state.userProfile.identityKey || !db || !roomRef) return true;
    const myDeviceId = getOrCreateDeviceId();
    try {
        const targetPlayerRef = ref(db, `rooms/${state.roomCode}/players/${state.userProfile.identityKey}`);
        const snap = await get(targetPlayerRef);
        if (snap.exists()) {
            const existing = snap.val() || {};
            if (existing.deviceId && existing.deviceId !== myDeviceId) {
                return false;
            }
        }

        lastSyncedPresenceAt = Date.now();
        playerRef = targetPlayerRef;
        await set(playerRef, {
            identityKey: state.userProfile.identityKey,
            rosterId: state.userProfile.rosterId || '',
            name: state.userProfile.name,
            dept: state.userProfile.dept || '未填寫',
            group: state.userProfile.group || '',
            isGuest: Boolean(state.userProfile.isGuest),
            excludeFromAwards: Boolean(state.userProfile.excludeFromAwards),
            deviceId: myDeviceId,
            joinedAt: serverTimestamp()
        });
        onDisconnect(playerRef).remove();
        return true;
    } catch (e) {
        console.error("同步在線狀態失敗:", e);
        return false;
    }
}

function forcePlayerBackToLogin() {
    try { localStorage.removeItem(savedProfileKey); } catch (e) {}
    playerRef = null;
    state.isJoined = false;
    state.userProfile = { identityKey: '', rosterId: '', name: '', dept: '', group: '' };
    state.loginSelectedDept = '';
    state.loginSelectedEmpId = '';
    state.myChoice = null;
    state.myBuzzTime = null;
    state.myScoreEarned = 0;
    state.myPenaltyDeducted = 0;
    state.isFouled = false;
    state.pendingVoteValue = '';
}

let roomUnsubscribe = null;

export function resetRoomListener() {
    if (typeof roomUnsubscribe === 'function') {
        try { roomUnsubscribe(); } catch (e) {}
        roomUnsubscribe = null;
    }
    roomRef = null;
    playerRef = null;
    buzzesByIdCache = {};
}

export function initFirebaseRoom() {
    if (!state.roomCode) {
        resetRoomListener();
        scheduleRender(true);
        return;
    }
    try {
        const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
        db = getDatabase(app);
        resetRoomListener();
        roomRef = ref(db, 'rooms/' + state.roomCode);

        roomUnsubscribe = onValue(roomRef, (snapshot) => {
            const data = snapshot.val();
            if (data) {
                const oldQIndex = state.currentQIndex;
                const oldStatus = state.status;
                const oldPhase = state.gamePhase;
                const oldAnswerRevealed = state.answerRevealed;

                if (typeof data.consolePassword === 'string' && data.consolePassword.length > 0) {
                    state.consolePassword = data.consolePassword;
                }
                state.gamePhase = data.gamePhase || 'LOBBY';
                if ((data.gameRules || data.gameSpec) && !state.showRulesModal) {
                    state.gameRules = normalizeGameRules(data.gameRules || data.gameSpec);
                }
                if (data.displayVersion === 1 || data.displayVersion === 2) {
                    state.displayVersion = data.displayVersion;
                }
                if (!state.showAwardsModal) {
                    if (Array.isArray(data.awardsV1)) {
                        state.awardsV1 = normalizeAwards(data.awardsV1, defaultAwards);
                    }
                    if (Array.isArray(data.awardsV2)) {
                        state.awardsV2 = normalizeAwards(data.awardsV2, defaultAwardsV2);
                    }
                    if (state.displayVersion === 2 && Array.isArray(data.awardsV2)) {
                        state.awards = state.awardsV2.slice();
                    } else if (state.displayVersion === 1 && Array.isArray(data.awardsV1)) {
                        state.awards = state.awardsV1.slice();
                    } else if (Array.isArray(data.awards)) {
                        state.awards = normalizeAwards(data.awards, defaultAwards);
                    }
                }
                if (Array.isArray(data.roster) && !state.showRosterModal) {
                    state.roster = normalizeRoster(data.roster);
                }
                state.status = data.status || 'IDLE';
                state.currentQIndex = data.currentQIndex || 0;
                state.startTime = data.startTime || 0;
                const rawBuzzMap = (data.buzzesById && typeof data.buzzesById === 'object') ? data.buzzesById : {};
                buzzesByIdCache = rawBuzzMap;
                const legacyBuzzArr = Array.isArray(data.buzzes) ? data.buzzes : [];
                const mergedMap = new Map();
                legacyBuzzArr.forEach(b => { if (b && b.identityKey) mergedMap.set(b.identityKey, b); });
                Object.entries(rawBuzzMap).forEach(([k, b]) => { if (b) mergedMap.set(b.identityKey || k, b); });
                const mergedBuzzes = Array.from(mergedMap.values()).sort((a, b) => {
                    if (Boolean(a.isFouled) !== Boolean(b.isFouled)) return a.isFouled ? 1 : -1;
                    if (Boolean(a.isCorrect) !== Boolean(b.isCorrect)) return a.isCorrect ? -1 : 1;
                    return (Number(a.time) || 999) - (Number(b.time) || 999);
                });
                state.buzzes = mergedBuzzes;
                state.votes = data.votes || {};
                state.answerRevealed = Boolean(data.answerRevealed);
                state.bonusRevealedResult = data.bonusRevealedResult || null;
                state.players = data.players || {};
                state.scores = data.scores || {};
                state.shuffleQuestions = Boolean(data.shuffleQuestions);
                state.shuffleOptions = Boolean(data.shuffleOptions);
                state.optionShuffleRounds = normalizeOptionShuffleRounds(data.optionShuffleRounds);
                state.optionShuffleSeed = Number(data.optionShuffleSeed) || 0;
                state.hiddenSections = normalizeHiddenSections(data.hiddenSections);
                state.formZoomScale = normalizeZoomScale(data.formZoomScale);
                state.questionEnlarged = Boolean(data.questionEnlarged);
                state.showAwardsOnHost = Boolean(data.showAwardsOnHost);
                state.testFoulPenalty = normalizeTestFoulPenalty(data.testFoulPenalty);

                if (data.hotelWifi && typeof data.hotelWifi === 'object') {
                    const activeId = document.activeElement ? document.activeElement.id : '';
                    if (activeId !== 'qr-wifi-ssid' && activeId !== 'qr-wifi-pwd') {
                        state.hotelWifi = {
                            ssid: String(data.hotelWifi.ssid || ''),
                            password: String(data.hotelWifi.password || '')
                        };
                    }
                }

                state.activeQuestions = Array.isArray(data.activeQuestions) && data.activeQuestions.length > 0
                    ? normalizeQuestions(data.activeQuestions)
                    : null;

                if (data.questions && !state.showEditModal) {
                    state.questions = normalizeQuestions(data.questions);
                }
                if (data.testQuestions && !state.showTestEditModal) {
                    state.testQuestions = normalizeQuestions(data.testQuestions, defaultTestQuestions);
                }
                if (Array.isArray(data.musicQuestions) && !state.showMusicEditModal) {
                    state.musicQuestions = normalizeMusicQuestions(data.musicQuestions);
                }
                if (typeof data.musicSlotFilter === 'string') state.musicSlotFilter = data.musicSlotFilter;
                if (typeof data.musicEraFilter === 'string') state.musicEraFilter = data.musicEraFilter;
                if (typeof data.musicLangFilter === 'string') state.musicLangFilter = data.musicLangFilter;
                if (data.musicPlayedMap && typeof data.musicPlayedMap === 'object') {
                    const mapKeys = Object.keys(data.musicPlayedMap).filter(k => data.musicPlayedMap[k]).map(k => String(k).trim()).filter(Boolean);
                    state.musicPlayedMap = Object.fromEntries(mapKeys.map(k => [k, true]));
                    state.musicPlayedKeys = mapKeys;
                } else if (Array.isArray(data.musicPlayedKeys)) {
                    const arrKeys = data.musicPlayedKeys.map(k => String(k || '').trim()).filter(Boolean);
                    state.musicPlayedKeys = arrKeys;
                    state.musicPlayedMap = Object.fromEntries(arrKeys.map(k => [k, true]));
                } else if (data.musicPlayedKeys && typeof data.musicPlayedKeys === 'object') {
                    const objKeys = Object.keys(data.musicPlayedKeys).filter(k => data.musicPlayedKeys[k]).map(k => String(k).trim()).filter(Boolean);
                    state.musicPlayedKeys = objKeys;
                    state.musicPlayedMap = Object.fromEntries(objKeys.map(k => [k, true]));
                } else if (!('musicPlayedMap' in data) && !('musicPlayedKeys' in data)) {
                    state.musicPlayedMap = {};
                    state.musicPlayedKeys = [];
                } else if (data.musicPlayedMap === null && (data.musicPlayedKeys === null || !('musicPlayedKeys' in data))) {
                    state.musicPlayedMap = {};
                    state.musicPlayedKeys = [];
                }
                state.musicVotes = (data.musicVotes && typeof data.musicVotes === 'object') ? data.musicVotes : {};
                if (data.musicControl && typeof data.musicControl === 'object') {
                    state.musicControl = data.musicControl;
                }
                if (data.bonusQuestions && !state.showBonusEditModal) {
                    state.bonusQuestions = normalizeBonusQuestions(data.bonusQuestions);
                }

                if (state.role === 'player' && state.isJoined && state.userProfile && state.userProfile.identityKey) {
                    const idKey = state.userProfile.identityKey;
                    const playerEntry = state.players ? state.players[idKey] : null;
                    const myDeviceId = getOrCreateDeviceId();
                    const withinGracePeriod = (Date.now() - lastSyncedPresenceAt) < 1500;
                    const kickedOrTakenOver = !playerEntry || (playerEntry.deviceId && playerEntry.deviceId !== myDeviceId);
                    if (kickedOrTakenOver && !withinGracePeriod) {
                        forcePlayerBackToLogin();
                    }
                }

                if (oldQIndex !== state.currentQIndex || oldPhase !== state.gamePhase || (oldStatus !== 'IDLE' && oldStatus !== 'RULES' && (state.status === 'IDLE' || state.status === 'RULES'))) {
                    state.myChoice = null;
                    state.myBuzzTime = null;
                    state.myScoreEarned = 0;
                    state.myPenaltyDeducted = 0;
                    state.isFouled = false;
                    state.pendingVoteValue = '';
                    state.pendingBonusWinners = [];
                    state.voteSearch = '';
                    state.voteDeptFilter = 'ALL';
                    if (state.status !== 'MUSIC_VOTE') {
                        state.musicMyEra = '';
                    }
                }
                if (state.gamePhase === 'MUSIC' && state.status === 'MUSIC_VOTE' && state.userProfile && state.userProfile.identityKey) {
                    const myVoteObj = state.musicVotes ? state.musicVotes[state.userProfile.identityKey] : null;
                    if (myVoteObj && myVoteObj.era && !state.musicMyEra) {
                        state.musicMyEra = myVoteObj.era;
                    }
                }
                const curActiveList = state.gamePhase === 'MUSIC' ? getCurrentMusicList() : (state.gamePhase === 'TEST' ? getCurrentTestList() : getCurrentRegularList());
                const curLen = Math.max(1, curActiveList.length);
                const curIdx = Number.isInteger(state.currentQIndex) ? state.currentQIndex : 0;
                const curQObj = curActiveList[((curIdx % curLen) + curLen) % curLen] || {};
                const curHasRevealImgs = curQObj.optionRevealImages && Object.values(curQObj.optionRevealImages).some(v => v && String(v).trim());
                if (state.role === 'player' && (state.gamePhase === 'MUSIC' || (state.gamePhase === 'PLAYING' && curHasRevealImgs)) && !oldAnswerRevealed && state.answerRevealed && state.myChoice !== null && !state.isFouled && state.myScoreEarned > 0) {
                    playSound('correct');
                }

                scheduleRender();
            } else {
                state.players = {};
                state.buzzes = [];
                buzzesByIdCache = {};
                state.votes = {};
                state.scores = {};
                if (state.role === 'player' && state.isJoined && (Date.now() - lastSyncedPresenceAt) >= 1500) {
                    forcePlayerBackToLogin();
                }
                scheduleRender();
            }
        });
    } catch (e) {
        console.error("Firebase 初始化失敗:", e);
    }
}

export async function setDisplayVersion(ver) {
    const nextVer = ver === 2 ? 2 : 1;
    const isSameVersionOpen = state.showAwardsOnHost && state.displayVersion === nextVer;
    const nextShow = !isSameVersionOpen;

    state.displayVersion = nextVer;
    state.awards = nextVer === 2
        ? normalizeAwards(state.awardsV2, defaultAwardsV2)
        : normalizeAwards(state.awardsV1, defaultAwards);
    state.showAwardsOnHost = nextShow;

    if (db && roomRef) {
        try {
            await update(roomRef, {
                displayVersion: nextVer,
                awards: state.awards,
                showAwardsOnHost: nextShow
            });
        } catch (e) {
            console.error("切換獎項顯示狀態失敗:", e);
        }
    }
    renderCallback();
}


export async function selectAwardVersion(ver) {
    const nextVer = ver === 2 ? 2 : 1;
    state.displayVersion = nextVer;
    state.awards = nextVer === 2
        ? normalizeAwards(state.awardsV2, defaultAwardsV2)
        : normalizeAwards(state.awardsV1, defaultAwards);

    if (db && roomRef) {
        try {
            await update(roomRef, {
                displayVersion: nextVer,
                awards: state.awards
            });
        } catch (e) {
            console.error("切換獎項版本失敗:", e);
        }
    }
    renderCallback();
}

export async function setTestFoulPenalty(val) {
    const normalized = normalizeTestFoulPenalty(val);
    state.testFoulPenalty = normalized;
    if (db && roomRef) {
        try {
            await update(roomRef, { testFoulPenalty: normalized });
        } catch (e) {
            console.error("同步測試題偷跑扣分設定失敗:", e);
        }
    }
    renderCallback();
}

export async function setFormZoomScale(nextScale) {
    const normalized = normalizeZoomScale(nextScale);
    state.formZoomScale = normalized;
    if (db && roomRef) {
        try {
            await update(roomRef, { formZoomScale: normalized });
        } catch (e) {
            console.error("同步表單縮放比例失敗:", e);
        }
    }
    renderCallback();
}

export async function stepFormZoomScale(delta) {
    await setFormZoomScale(normalizeZoomScale(state.formZoomScale) + delta * ZOOM_STEP);
}

export async function toggleSectionVisibility(secKey) {
    if (!['question', 'totalRank', 'players', 'roundRank'].includes(secKey)) return;
    const current = normalizeHiddenSections(state.hiddenSections);
    const updated = { ...current, [secKey]: !current[secKey] };
    state.hiddenSections = updated;
    if (db && roomRef) {
        try { await update(roomRef, { hiddenSections: updated }); } catch (e) {}
    }
    renderCallback();
}

export async function showAllSections() {
    const updated = { question: false, totalRank: false, players: false, roundRank: false };
    state.hiddenSections = updated;
    if (db && roomRef) {
        try { await update(roomRef, { hiddenSections: updated }); } catch (e) {}
    }
    renderCallback();
}

export async function toggleQuestionEnlarged(forceVal) {
    const nextVal = typeof forceVal === 'boolean' ? forceVal : !state.questionEnlarged;
    state.questionEnlarged = nextVal;
    if (db && roomRef) {
        try { await update(roomRef, { questionEnlarged: nextVal }); } catch (e) {}
    }
    renderCallback();
}

export async function toggleHostAwardsDisplay(forceVal) {
    const nextVal = typeof forceVal === 'boolean' ? forceVal : !state.showAwardsOnHost;
    state.showAwardsOnHost = nextVal;
    if (db && roomRef) {
        try { await update(roomRef, { showAwardsOnHost: nextVal }); } catch (e) {}
    }
    renderCallback();
}

export async function triggerFullscreenFromConsole() {
    // 保留相容函式名稱，避免舊事件呼叫報錯
}


export async function confirmGuestLogin() {
    const company = String(state.guestCompany || '').trim();
    const name = String(state.guestName || '').trim();
    if (!company) { alert('請先填寫您的「公司 / 單位」！'); return; }
    if (!name) { alert('請先填寫您的「姓名」！'); return; }

    const deptLabel = `來賓・${company}`;
    const guestId = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const identityKey = `guest_${guestId}`;

    state.userProfile = {
        identityKey,
        rosterId: guestId,
        name,
        dept: deptLabel,
        group: '來賓',
        isGuest: true,
        excludeFromAwards: true
    };
    state.isJoined = true;
    state.guestLoginExpanded = false;

    const syncedOk = await syncOnlinePresenceIfJoined(true);
    if (!syncedOk) {
        state.isJoined = false;
        alert('連線同步失敗，請檢查網路後再試一次！');
        renderCallback();
        return;
    }

    try { const profileWithTs = { ...state.userProfile, savedAt: Date.now() };
    state.userProfile = profileWithTs;
    localStorage.setItem(savedProfileKey, JSON.stringify(profileWithTs)); } catch (e) {}
    renderCallback();
}

export async function confirmDropdownLogin() {
    const rosterList = normalizeRoster(state.roster);
    if (!state.loginSelectedDept) { alert('請先選擇您的「部門」！'); return; }
    if (!state.loginSelectedEmpId) { alert('請先選擇您的「姓名」！'); return; }
    const emp = rosterList.find(r => r.id === state.loginSelectedEmpId);
    if (!emp) { alert('找不到該人員資料，請重新選擇！'); return; }

    const identityKey = buildIdentityKey(emp.name, emp.dept, emp.id);
    const myDeviceId = getOrCreateDeviceId();

    if (db && roomRef) {
        const targetPlayerRef = ref(db, `rooms/${state.roomCode}/players/${identityKey}`);
        const snap = await get(targetPlayerRef);
        if (snap.exists()) {
            const existing = snap.val() || {};
            if (existing.deviceId && existing.deviceId !== myDeviceId) {
                alert(`「${emp.name}」目前已在其他裝置登入，無法重複登入！`);
                return;
            }
        }
    }

    state.userProfile = {
        identityKey,
        rosterId: emp.id,
        name: emp.name,
        dept: emp.dept || '未填寫',
        group: emp.group || ''
    };
    state.isJoined = true;

    const syncedOk = await syncOnlinePresenceIfJoined();
    if (!syncedOk) {
        forcePlayerBackToLogin();
        alert(`「${emp.name}」目前已在其他裝置登入，無法重複登入！`);
        renderCallback();
        return;
    }

    try { const profileWithTs = { ...state.userProfile, savedAt: Date.now() };
    state.userProfile = profileWithTs;
    localStorage.setItem(savedProfileKey, JSON.stringify(profileWithTs)); } catch (e) {}
    renderCallback();
}

export async function resetPlayerData() {
    if (db && roomRef && playerRef) {
        try { await remove(playerRef); } catch (e) {}
    }
    try { localStorage.removeItem(savedProfileKey); } catch (e) {}
    playerRef = null;
    state.isJoined = false;
    state.loginSelectedDept = '';
    state.loginSelectedEmpId = '';
    state.myChoice = null;
    state.myBuzzTime = null;
    state.myScoreEarned = 0;
    state.myPenaltyDeducted = 0;
    state.isFouled = false;
    state.pendingVoteValue = '';
    renderCallback();
}

export async function kickPlayer(targetIdentityKey, playerName) {
    if (!targetIdentityKey) return;
    if (!confirm(`確定要將「${playerName || '此人員'}」移出目前在線名單嗎？（已累積總積分將保留）`)) return;
    if (db && roomRef) {
        try {
            await remove(ref(db, `rooms/${state.roomCode}/players/${targetIdentityKey}`));
            await remove(ref(db, `rooms/${state.roomCode}/buzzesById/${targetIdentityKey}`));
            const snap = await get(roomRef);
            const data = snap.val() || {};
            if (Array.isArray(data.buzzes)) {
                const filteredBuzzes = data.buzzes.filter(b => b.identityKey !== targetIdentityKey);
                await update(roomRef, { buzzes: filteredBuzzes.length > 0 ? filteredBuzzes : null });
            }
        } catch (e) {
            console.error("踢除人員失敗:", e);
        }
    }
}

export async function playerSelectOption(optionKey) {
    if (!state.isJoined || state.myChoice !== null || state.isFouled || state.answerRevealed) return;
    if (state.gamePhase !== 'PLAYING' && state.gamePhase !== 'TEST' && state.gamePhase !== 'MUSIC') return;

    const now = Date.now();
    const isTest = state.gamePhase === 'TEST';
    const isMusic = state.gamePhase === 'MUSIC';
    const qList = isMusic ? getCurrentMusicList() : (isTest ? getCurrentTestList() : getCurrentRegularList());
    const localLen = Math.max(1, qList.length);
    const rawIdxLocal = Number.isInteger(state.currentQIndex) ? state.currentQIndex : 0;
    const safeIdxLocal = ((rawIdxLocal % localLen) + localLen) % localLen;
    let currentQ = qList[safeIdxLocal] || qList[0];
    const idKey = state.userProfile.identityKey;

    if (db && roomRef) {
        const snap = await get(roomRef);
        const data = snap.val() || {};
        if (data.gamePhase !== 'PLAYING' && data.gamePhase !== 'TEST' && data.gamePhase !== 'MUSIC') return;
        if (Boolean(data.answerRevealed)) return;
        const isTestRemote = data.gamePhase === 'TEST';
        const isMusicRemote = data.gamePhase === 'MUSIC';
        const statusRemote = data.status;
        const startTimeRemote = data.startTime || now;
        const penaltyRemote = isTestRemote ? normalizeTestFoulPenalty(data.testFoulPenalty) : 0;

        if (statusRemote !== 'READY' && statusRemote !== 'GO') return;

        let remoteQList = qList;
        if (isMusicRemote) {
            const allM = normalizeMusicQuestions(Array.isArray(data.musicQuestions) ? data.musicQuestions : state.musicQuestions);
            const enabledM = allM.filter(q => q.enabled !== false);
            const baseM = enabledM.length > 0 ? enabledM : allM;
            const slotF = (typeof data.musicSlotFilter === 'string') ? data.musicSlotFilter : state.musicSlotFilter;
            if (slotF) {
                const matchedM = baseM.filter(q => String(q.id || '') === String(slotF) || String(q.slot || '') === String(slotF));
                remoteQList = matchedM.length > 0 ? matchedM : baseM;
            } else {
                remoteQList = baseM;
            }
        } else if (isTestRemote) {
            const allT = normalizeQuestions(data.testQuestions || state.testQuestions, defaultTestQuestions);
            const enabledT = allT.filter(q => q.enabled !== false);
            remoteQList = enabledT.length > 0 ? enabledT : allT;
        } else if (Array.isArray(data.activeQuestions) && data.activeQuestions.length > 0) {
            remoteQList = normalizeQuestions(data.activeQuestions);
        } else {
            const allR = normalizeQuestions(data.questions || state.questions);
            const enabledR = allR.filter(q => q.enabled !== false);
            remoteQList = enabledR.length > 0 ? enabledR : allR;
        }
        const remoteLen = Math.max(1, remoteQList.length);
        const rawIdxRemote = Number.isInteger(data.currentQIndex) ? data.currentQIndex : rawIdxLocal;
        const safeIdxRemote = ((rawIdxRemote % remoteLen) + remoteLen) % remoteLen;
        currentQ = remoteQList[safeIdxRemote] || currentQ;

        const buzzEntryRef = ref(db, `rooms/${state.roomCode}/buzzesById/${idKey}`);
        let accepted = false;
        let buzzPayload = null;
        let deltaScore = 0;
        let deltaCorrect = 0;
        let deltaTime = 0;

        await runTransaction(buzzEntryRef, (currentBuzz) => {
            if (currentBuzz) {
                return currentBuzz;
            }
            if (statusRemote === 'READY') {
                const earned = penaltyRemote > 0 ? -penaltyRemote : 0;
                buzzPayload = {
                    identityKey: idKey,
                    name: state.userProfile.name,
                    dept: state.userProfile.dept || '未填寫',
                    choice: optionKey,
                    isCorrect: false,
                    time: -1,
                    scoreEarned: earned,
                    penaltyDeducted: penaltyRemote,
                    isFouled: true
                };
                deltaScore = earned;
                deltaCorrect = 0;
                deltaTime = 0;
            } else {
                const diff = Math.max(0.001, (now - startTimeRemote) / 1000);
                const isCorrect = (optionKey === currentQ.correctOption);
                const earned = calculateQuestionScore(isCorrect, diff);
                buzzPayload = {
                    identityKey: idKey,
                    name: state.userProfile.name,
                    dept: state.userProfile.dept || '未填寫',
                    choice: optionKey,
                    isCorrect,
                    time: diff,
                    scoreEarned: earned,
                    penaltyDeducted: 0,
                    isFouled: false
                };
                deltaScore = earned;
                deltaCorrect = isCorrect ? 1 : 0;
                deltaTime = isCorrect ? diff : 0;
            }
            accepted = true;
            return buzzPayload;
        });

        if (!accepted || !buzzPayload) return;

        const scoreEntryRef = ref(db, `rooms/${state.roomCode}/scores/${idKey}`);
        await runTransaction(scoreEntryRef, (prevRecord) => {
            const base = prevRecord || {
                identityKey: idKey,
                name: state.userProfile.name,
                dept: state.userProfile.dept || '未填寫',
                group: state.userProfile.group || '',
                totalScore: 0,
                correctCount: 0,
                totalTime: 0
            };
            return {
                identityKey: idKey,
                name: state.userProfile.name,
                dept: state.userProfile.dept || '未填寫',
                group: state.userProfile.group || base.group || '',
                totalScore: (Number(base.totalScore) || 0) + deltaScore,
                correctCount: (Number(base.correctCount) || 0) + deltaCorrect,
                totalTime: (Number(base.totalTime) || 0) + deltaTime
            };
        });

        if (buzzPayload.isFouled) {
            state.isFouled = true;
            state.myChoice = optionKey;
            state.myScoreEarned = buzzPayload.scoreEarned;
            state.myPenaltyDeducted = buzzPayload.penaltyDeducted;
            playSound('foul');
        } else {
            state.myChoice = optionKey;
            state.myBuzzTime = buzzPayload.time;
            state.myScoreEarned = buzzPayload.scoreEarned;
            state.myPenaltyDeducted = 0;
            const qHasRevealImgs = Boolean(currentQ && currentQ.optionRevealImages && Object.values(currentQ.optionRevealImages).some(v => v && String(v).trim()));
            playSound((!isMusicRemote && !qHasRevealImgs && buzzPayload.isCorrect) ? 'correct' : 'click');
        }
    }
    scheduleRender(true);
}

export async function submitBonusVote(directValue) {
    if (!state.isJoined || state.gamePhase !== 'BONUS' || state.status !== 'VOTING') return;
    const chosenValue = directValue !== undefined ? directValue : state.pendingVoteValue;
    if (!chosenValue) { alert('請先選擇要投票的項目！'); return; }
    const idKey = state.userProfile.identityKey;
    const bonusList = getCurrentBonusList();
    const currentBQ = bonusList[state.currentQIndex] || bonusList[0];

    if (currentBQ && currentBQ.mode === 'B' && chosenValue === idKey) {
        alert('模式 B 不能投給自己喔！請選擇其他同仁。');
        return;
    }

    if (db && roomRef) {
        const voteRef = ref(db, `rooms/${state.roomCode}/votes/${idKey}`);
        const snap = await get(voteRef);
        if (snap.exists()) return;
        await set(voteRef, {
            identityKey: idKey,
            voterName: state.userProfile.name,
            voterDept: state.userProfile.dept || '未填寫',
            voterGroup: state.userProfile.group || '',
            choice: chosenValue,
            votedAt: Date.now()
        });
        playSound('correct');
    }
    renderCallback();
}

function zeroOutScoresKeepingRoster(rawScores) {
    const nextScores = {};
    if (rawScores && typeof rawScores === 'object') {
        Object.entries(rawScores).forEach(([k, item]) => {
            if (!item || typeof item !== 'object') return;
            nextScores[k] = {
                ...item,
                identityKey: item.identityKey || k,
                totalScore: 0,
                correctCount: 0,
                totalTime: 0
            };
        });
    }
    return nextScores;
}

export async function startGame() {
    const built = buildActiveQuestions(state.questions, state.shuffleQuestions, state.shuffleOptions);
    const zeroedScores = zeroOutScoresKeepingRoster(state.scores);

    state.gamePhase = 'PLAYING';
    state.activeQuestions = built;
    state.currentQIndex = 0;
    state.status = 'IDLE';
    state.startTime = 0;
    state.buzzes = [];
    state.votes = {};
    state.scores = zeroedScores;
    state.bonusRevealedResult = null;
    state.showAwardsOnHost = false;
    state.myChoice = null;
    state.myBuzzTime = null;
    state.myScoreEarned = 0;
    state.myPenaltyDeducted = 0;
    state.isFouled = false;

    playSound('go');
    if (db && roomRef) {
        await update(roomRef, {
            gamePhase: 'PLAYING',
            activeQuestions: built,
            currentQIndex: 0,
            status: 'IDLE',
            startTime: 0,
            showAwardsOnHost: false,
            buzzes: null,
            buzzesById: null,
            votes: null,
            scores: Object.keys(zeroedScores).length > 0 ? zeroedScores : null,
            bonusRevealedResult: null
        });
    }
    renderCallback();
}

export async function startTestGame() {
    const normalizedTest = normalizeQuestions(state.testQuestions, defaultTestQuestions);
    state.testQuestions = normalizedTest;
    state.gamePhase = 'TEST';
    state.currentQIndex = 0;
    state.status = 'IDLE';
    state.startTime = 0;
    state.buzzes = [];
    state.votes = {};
    state.bonusRevealedResult = null;
    state.showAwardsOnHost = false;
    playSound('go');
    if (db && roomRef) {
        await update(roomRef, {
            gamePhase: 'TEST',
            testQuestions: normalizedTest,
            testFoulPenalty: normalizeTestFoulPenalty(state.testFoulPenalty),
            currentQIndex: 0,
            status: 'IDLE',
            startTime: 0,
            showAwardsOnHost: false,
            buzzes: null,
            buzzesById: null,
            votes: null,
            bonusRevealedResult: null
        });
    }
    renderCallback();
}

export async function startBonusGame() {
    const normalizedBonus = normalizeBonusQuestions(state.bonusQuestions);
    state.bonusQuestions = normalizedBonus;
    state.gamePhase = 'BONUS';
    state.currentQIndex = 0;
    state.status = 'RULES';
    state.startTime = 0;
    state.votes = {};
    state.pendingBonusWinners = [];
    state.bonusRevealedResult = null;
    state.showAwardsOnHost = false;
    playSound('go');
    if (db && roomRef) {
        await update(roomRef, {
            gamePhase: 'BONUS',
            bonusQuestions: normalizedBonus,
            currentQIndex: 0,
            status: 'RULES',
            startTime: 0,
            showAwardsOnHost: false,
            buzzes: null,
            buzzesById: null,
            votes: null,
            bonusRevealedResult: null
        });
    }
    renderCallback();
}

export async function returnToRegularGame() {
    const built = state.activeQuestions && state.activeQuestions.length > 0
        ? state.activeQuestions
        : buildActiveQuestions(state.questions, state.shuffleQuestions, state.shuffleOptions);

    state.gamePhase = 'PLAYING';
    state.activeQuestions = built;
    state.currentQIndex = 0;
    state.status = 'IDLE';
    state.startTime = 0;
    state.buzzes = [];
    state.myChoice = null;
    state.myBuzzTime = null;
    state.myScoreEarned = 0;
    state.myPenaltyDeducted = 0;
    state.isFouled = false;

    playSound('click');
    if (db && roomRef) {
        await update(roomRef, {
            gamePhase: 'PLAYING',
            activeQuestions: built,
            currentQIndex: 0,
            status: 'IDLE',
            startTime: 0,
            buzzes: null,
            buzzesById: null
        });
    }
    renderCallback();
}

export async function endGame() {
    if (!confirm('確定要「結束遊戲」並放大累積總積分榜開始頒獎嗎？')) return;
    state.gamePhase = 'ENDED';
    state.status = 'IDLE';
    state.startTime = 0;
    state.questionEnlarged = false;
    state.showAwardsOnHost = false;
    playSound('correct');
    if (db && roomRef) {
        await update(roomRef, {
            gamePhase: 'ENDED',
            status: 'IDLE',
            startTime: 0,
            questionEnlarged: false,
            showAwardsOnHost: false
        });
    }
    renderCallback();
}

export async function backToRulesLobby() {
    if (!confirm('確定要返回「遊戲規則」待命畫面嗎？')) return;
    state.gamePhase = 'LOBBY';
    state.status = 'IDLE';
    state.startTime = 0;
    state.buzzes = [];
    state.votes = {};
    state.bonusRevealedResult = null;
    state.questionEnlarged = false;
    if (db && roomRef) {
        await update(roomRef, {
            gamePhase: 'LOBBY',
            status: 'IDLE',
            startTime: 0,
            buzzes: null,
            buzzesById: null,
            votes: null,
            bonusRevealedResult: null,
            questionEnlarged: false
        });
    }
    renderCallback();
}

export async function hostAction(action) {
    if (!db || !roomRef) return;
    const qList = getCurrentRegularList();
    const len = Math.max(1, qList.length);
    const updates = { gamePhase: 'PLAYING' };
    if (action === 'READY') {
        const curQ = qList[state.currentQIndex] || {};
        await backupCurrentScoresToCloud('BEFORE_READY', { phase: 'PLAYING', qIndex: state.currentQIndex, qLabel: curQ.question ? `正規#${state.currentQIndex + 1} ${String(curQ.question).slice(0, 20)}` : `正規#${state.currentQIndex + 1}` });
        updates.status = 'READY';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        updates.optionShuffleSeed = Date.now() + Math.floor(Math.random() * 100000);
        playSound('ready');
    } else if (action === 'GO') {
        updates.status = 'GO';
        updates.answerRevealed = false;
        updates.startTime = Date.now();
        playSound('go');
    } else if (action === 'PREV') {
        updates.currentQIndex = (state.currentQIndex - 1 + len) % len;
        updates.status = 'IDLE';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        playSound('click');
    } else if (action === 'NEXT') {
        updates.currentQIndex = (state.currentQIndex + 1) % len;
        updates.status = 'IDLE';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        playSound('click');
    } else if (action === 'RESET' || action === 'RESET_Q') {
        updates.status = 'IDLE';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        playSound('click');
    }
    await update(roomRef, updates);
}

export async function testAction(action) {
    if (!db || !roomRef) return;
    const tList = getCurrentTestList();
    const len = Math.max(1, tList.length);
    const updates = { gamePhase: 'TEST' };
    if (action === 'READY') {
        const curT = tList[state.currentQIndex] || {};
        await backupCurrentScoresToCloud('BEFORE_READY', { phase: 'TEST', qIndex: state.currentQIndex, qLabel: curT.question ? `測試#${state.currentQIndex + 1} ${String(curT.question).slice(0, 20)}` : `測試#${state.currentQIndex + 1}` });
        updates.status = 'READY';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        updates.optionShuffleSeed = Date.now() + Math.floor(Math.random() * 100000);
        playSound('ready');
    } else if (action === 'GO') {
        updates.status = 'GO';
        updates.answerRevealed = false;
        updates.startTime = Date.now();
        playSound('go');
    } else if (action === 'PREV') {
        updates.currentQIndex = (state.currentQIndex - 1 + len) % len;
        updates.status = 'IDLE';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        playSound('click');
    } else if (action === 'NEXT') {
        updates.currentQIndex = (state.currentQIndex + 1) % len;
        updates.status = 'IDLE';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        playSound('click');
    } else if (action === 'RESET' || action === 'RESET_Q') {
        updates.status = 'IDLE';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        playSound('click');
    }
    await update(roomRef, updates);
}

export async function toggleRevealAnswer(forceVal = null) {
    if (!db || !roomRef) return;
    const nextVal = (typeof forceVal === 'boolean') ? forceVal : !state.answerRevealed;
    state.answerRevealed = nextVal;
    await update(roomRef, { answerRevealed: nextVal });
    playSound('click');
}

export async function bonusAction(action) {
    if (!db || !roomRef) return;
    const bonusList = getCurrentBonusList();
    const len = Math.max(1, bonusList.length);
    const updates = { gamePhase: 'BONUS' };
    if (action === 'SHOW_RULES') {
        updates.status = 'RULES';
        updates.votes = null;
        updates.bonusRevealedResult = null;
        state.pendingBonusWinners = [];
        playSound('click');
    } else if (action === 'ENTER_QUESTIONS') {
        updates.currentQIndex = 0;
        updates.status = 'IDLE';
        updates.votes = null;
        updates.bonusRevealedResult = null;
        state.pendingBonusWinners = [];
        playSound('click');
    } else if (action === 'OPEN_VOTE' || action === 'START_VOTE') {
        updates.status = 'VOTING';
        updates.votes = null;
        updates.bonusRevealedResult = null;
        state.pendingBonusWinners = [];
        playSound('go');
    } else if (action === 'CLOSE_VOTE') {
        updates.status = 'CLOSED';
        playSound('click');
    } else if (action === 'PREV') {
        updates.currentQIndex = (state.currentQIndex - 1 + len) % len;
        updates.status = 'VOTING';
        updates.votes = null;
        updates.bonusRevealedResult = null;
        state.pendingBonusWinners = [];
        playSound('click');
    } else if (action === 'NEXT' || action === 'NEXT_BONUS') {
        updates.currentQIndex = (state.currentQIndex + 1) % len;
        updates.status = 'VOTING';
        updates.votes = null;
        updates.bonusRevealedResult = null;
        state.pendingBonusWinners = [];
        playSound('click');
    } else if (action === 'RESET_VOTE') {
        updates.votes = null;
        updates.bonusRevealedResult = null;
        state.pendingBonusWinners = [];
        playSound('click');
    }
    await update(roomRef, updates);
}

export async function revealAndScoreBonus(manualWinningValues = null) {
    if (!db || !roomRef) return;
    const bonusList = getCurrentBonusList();
    const qIdx = Math.min(Math.max(0, state.currentQIndex || 0), bonusList.length - 1);
    const currentBQ = bonusList[qIdx] || bonusList[0];
    const bonusPts = parseInt(currentBQ.bonusPoints, 10) || DEFAULT_BONUS_POINTS;
    const candidates = getBonusCandidates(currentBQ);

    let winningValues = Array.isArray(manualWinningValues)
        ? manualWinningValues.filter(Boolean)
        : (Array.isArray(state.pendingBonusWinners) ? state.pendingBonusWinners.filter(Boolean) : []);

    const snap = await get(roomRef);
    const data = snap.val() || {};
    const votes = data.votes || {};
    const scores = data.scores || {};
    const voteEntries = Object.values(votes);

    const counts = {};
    voteEntries.forEach(v => {
        if (!v || !v.choice) return;
        counts[v.choice] = (counts[v.choice] || 0) + 1;
    });

    if (winningValues.length === 0) {
        if (currentBQ.targetMode === 'SPECIFIC' && currentBQ.specificTarget) {
            winningValues = [currentBQ.specificTarget];
        } else {
            alert('請先在控制台點選「現場驗算勝出桌」（可複選並列）後，再按揭曉計分！');
            return;
        }
    }

    const ranking = candidates
        .map(c => ({
            value: c.value,
            label: c.label,
            count: counts[c.value] || 0
        }))
        .sort((a, b) => b.count - a.count);

    const winners = [];
    voteEntries.forEach(v => {
        if (!v || !v.identityKey) return;
        const isWin = winningValues.includes(v.choice);
        if (isWin) {
            const prev = scores[v.identityKey] || {
                identityKey: v.identityKey,
                name: v.voterName || '參賽者',
                dept: v.voterDept || '未填寫',
                group: v.voterGroup || '',
                totalScore: 0,
                correctCount: 0,
                totalTime: 0
            };
            scores[v.identityKey] = {
                ...prev,
                totalScore: (prev.totalScore || 0) + bonusPts,
                correctCount: (prev.correctCount || 0) + 1
            };
            winners.push({
                identityKey: v.identityKey,
                name: v.voterName || '參賽者',
                dept: v.voterDept || '未填寫',
                group: v.voterGroup || '',
                choice: v.choice,
                points: bonusPts,
                bonusPoints: bonusPts
            });
        }
    });

    const resultPayload = {
        questionIndex: qIdx,
        mode: currentBQ.mode || 'C',
        targetMode: 'SPECIFIC',
        bonusPoints: bonusPts,
        winningValues,
        counts,
        ranking,
        totalVotes: voteEntries.length,
        winners,
        revealedAt: Date.now()
    };

    state.status = 'REVEALED';
    state.bonusRevealedResult = resultPayload;
    state.pendingBonusWinners = [];
    playSound('correct');
    await update(roomRef, {
        status: 'REVEALED',
        scores,
        bonusRevealedResult: resultPayload
    });
    renderCallback();
}

export async function reshuffleQuestionsNow() {
    if (!db || !roomRef) return;
    const built = buildActiveQuestions(state.questions, true, state.shuffleOptions);
    state.shuffleQuestions = true;
    state.activeQuestions = built;
    state.currentQIndex = 0;
    state.status = 'IDLE';
    state.startTime = 0;
    state.buzzes = [];
    playSound('click');
    await update(roomRef, {
        shuffleQuestions: true,
        activeQuestions: built,
        currentQIndex: 0,
        status: 'IDLE',
        startTime: 0,
        buzzes: null
    });
    renderCallback();
}

export async function clearPlayersList() {
    if (!confirm('確定要清空目前「在線名單」與「本題搶答紀錄」嗎？（已累積總積分將保留）')) return;
    state.players = {};
    state.buzzes = [];
    if (db && roomRef) {
        await update(roomRef, { players: null, buzzes: null, buzzesById: null });
    }
    renderCallback();
}

export async function clearTotalScores() {
    if (!confirm('⚠️ 確定要將所有人的「累積總積分」歸零嗎？此操作無法復原！')) return;
    state.scores = {};
    state.buzzes = [];
    state.votes = {};
    state.bonusRevealedResult = null;
    if (db && roomRef) {
        await update(roomRef, {
            scores: null,
            buzzes: null,
            buzzesById: null,
            votes: null,
            bonusRevealedResult: null
        });
    }
    renderCallback();
}

export async function syncConsolePassword() {
    if (db && roomRef) {
        try {
            await update(roomRef, { consolePassword: state.consolePassword });
        } catch (e) {
            console.error("同步控制台密碼失敗:", e);
        }
    }
}

export async function syncRoster() {
    if (db && roomRef) {
        try {
            await update(roomRef, { roster: normalizeRoster(state.roster) });
        } catch (e) {
            console.error("同步在職名單失敗:", e);
        }
    }
}

export async function syncGameRules() {
    if (db && roomRef) {
        try {
            await update(roomRef, { gameRules: normalizeGameRules(state.gameRules) });
        } catch (e) {
            console.error("同步遊戲規則失敗:", e);
        }
    }
}

export async function syncAwards() {
    state.awardsV1 = normalizeAwards(state.awardsV1, defaultAwards);
    state.awardsV2 = normalizeAwards(state.awardsV2, defaultAwardsV2);
    state.awards = state.displayVersion === 2
        ? state.awardsV2.slice()
        : state.awardsV1.slice();

    if (db && roomRef) {
        try {
            await update(roomRef, {
                awardsV1: state.awardsV1,
                awardsV2: state.awardsV2,
                awards: state.awards
            });
        } catch (e) {
            console.error("同步獎項清單失敗:", e);
        }
    }
}

export async function syncHotelWifi() {
    if (!db || !roomRef) return;
    try {
        await update(roomRef, {
            hotelWifi: {
                ssid: String((state.hotelWifi && state.hotelWifi.ssid) || ''),
                password: String((state.hotelWifi && state.hotelWifi.password) || '')
            }
        });
    } catch (e) {
        console.error("同步飯店 Wi-Fi 失敗:", e);
    }
}

export async function syncQuestions(mode = false) {
    if (!db || !roomRef) return;
    try {
        if (mode === 'BONUS' || mode === true) {
            await update(roomRef, { bonusQuestions: normalizeBonusQuestions(state.bonusQuestions) });
        } else if (mode === 'MUSIC') {
            await update(roomRef, { musicQuestions: normalizeMusicQuestions(state.musicQuestions) });
        } else if (mode === 'TEST') {
            await update(roomRef, {
                testQuestions: normalizeQuestions(state.testQuestions, defaultTestQuestions),
                testFoulPenalty: normalizeTestFoulPenalty(state.testFoulPenalty)
            });
        } else {
            await update(roomRef, {
                questions: normalizeQuestions(state.questions),
                activeQuestions: state.activeQuestions || null,
                shuffleQuestions: Boolean(state.shuffleQuestions),
                shuffleOptions: Boolean(state.shuffleOptions)
            });
        }
    } catch (e) {
        console.error("同步題庫失敗:", e);
    }
}

export async function setDefaultShuffleOptions(enabled) {
    const nextVal = Boolean(enabled);
    state.shuffleOptions = nextVal;
    if (db && roomRef) {
        try {
            await update(roomRef, { shuffleOptions: nextVal });
        } catch (e) {
            console.error("同步預設 ABCD 隨機設定失敗:", e);
        }
    }
    renderCallback();
}

export async function toggleRoundOptionShuffle(phase, qIndex) {
    const safePhase = phase === 'TEST' ? 'TEST' : 'PLAYING';
    const safeIdx = Math.max(0, parseInt(qIndex, 10) || 0);
    const key = `${safePhase}_${safeIdx}`;
    const map = normalizeOptionShuffleRounds(state.optionShuffleRounds);
    const currentVal = Object.prototype.hasOwnProperty.call(map, key)
        ? Boolean(map[key])
        : Boolean(state.shuffleOptions);
    map[key] = !currentVal;
    state.optionShuffleRounds = map;
    if (db && roomRef) {
        try {
            await update(roomRef, { optionShuffleRounds: map });
        } catch (e) {
            console.error("同步本題 ABCD 隨機設定失敗:", e);
        }
    }
    renderCallback();
}

export async function adjustPlayerScore(targetIdentityKey, playerName, deltaPoints = null) {
    if (!targetIdentityKey || !db || !roomRef) return;
    let delta = deltaPoints;
    if (delta === null) {
        const input = prompt(`請輸入要幫「${playerName || '此人員'}」加減的分數（例如 100 或 -50）：`, '100');
        if (input === null) return;
        delta = parseInt(input, 10);
    }
    if (!Number.isFinite(delta) || delta === 0) {
        alert('請輸入有效的非零整數！');
        return;
    }

    const scoreEntryRef = ref(db, `rooms/${state.roomCode}/scores/${targetIdentityKey}`);
    const pInfo = (state.players && state.players[targetIdentityKey]) || {};
    await runTransaction(scoreEntryRef, (prevRecord) => {
        const base = prevRecord || {
            identityKey: targetIdentityKey,
            name: pInfo.name || playerName || '參賽者',
            dept: pInfo.dept || '未填寫',
            group: pInfo.group || '',
            totalScore: 0,
            correctCount: 0,
            totalTime: 0
        };
        return {
            ...base,
            identityKey: targetIdentityKey,
            totalScore: (Number(base.totalScore) || 0) + delta
        };
    });
    playSound(delta > 0 ? 'correct' : 'click');
    scheduleRender(true);
}


export async function setRoomCode(nextRoomCode) {
    const clean = String(nextRoomCode || '').trim().replace(/[^A-Za-z0-9_-]/g, '');
    if (!clean) {
        alert('請先輸入有效的房號（英數、底線或連字號）！');
        return false;
    }
    state.roomCode = clean;
    try {
        localStorage.setItem('party_room_code', clean);
        const url = new URL(window.location.href);
        url.searchParams.set('room', clean);
        const curRole = String(state.role || 'host').trim().toLowerCase();
        url.hash = `role=${encodeURIComponent(curRole)}&room=${encodeURIComponent(clean)}`;
        window.history.replaceState({}, '', url.toString());
    } catch (e) {}

    if (typeof forcePlayerBackToLogin === 'function') {
        forcePlayerBackToLogin();
    }
    state.isConsoleAuthenticated = false;
    try {
        state.isConsoleAuthenticated = sessionStorage.getItem(`fst_console_auth_${clean}`) === '1';
    } catch (e) {}

    initFirebaseRoom();
    renderCallback();
    return true;
}


export function getCurrentMusicList() {
    const all = normalizeMusicQuestions(state.musicQuestions);
    const enabled = all.filter(q => q.enabled !== false);
    const base = enabled.length > 0 ? enabled : all;
    if (state.musicSlotFilter) {
        const matched = base.filter(q => String(q.id || '') === String(state.musicSlotFilter) || String(q.slot || '') === String(state.musicSlotFilter));
        if (matched.length > 0) return matched;
    }
    return base;
}

export async function startMusicMode() {
    state.gamePhase = 'MUSIC';
    state.status = 'MUSIC_VOTE';
    state.currentQIndex = 0;
    state.musicSlotFilter = '';
    state.musicEraFilter = '';
    state.musicLangFilter = '';
    state.musicVotes = {};
    state.musicMyEra = '';
    state.answerRevealed = false;
    state.buzzes = [];
    state.showAwardsOnHost = false;
    state.musicControl = { action: 'PAUSE', useFull: false, nonce: Date.now() };
    playSound('go');
    if (db && roomRef) {
        await update(roomRef, {
            gamePhase: 'MUSIC',
            status: 'MUSIC_VOTE',
            currentQIndex: 0,
            musicSlotFilter: '',
            musicEraFilter: '',
            musicLangFilter: '',
            musicVotes: null,
            answerRevealed: false,
            buzzes: null,
            buzzesById: null,
            showAwardsOnHost: false,
            musicControl: state.musicControl
        });
    }
    renderCallback();
}

export async function selectMusicEraLocal(slot) {
    if (!['A', 'B', 'C', 'D', 'E', 'F'].includes(slot)) return;
    state.musicMyEra = slot;
    renderCallback();
}

export async function submitMusicComboVote(qKey) {
    if (!state.isJoined || state.gamePhase !== 'MUSIC' || state.status !== 'MUSIC_VOTE') return;
    const chosenKey = String(qKey || '').trim();
    if (!chosenKey) return;
    const playedSet = new Set([
            ...(Array.isArray(state.musicPlayedKeys) ? state.musicPlayedKeys : []),
            ...Object.keys((state.musicPlayedMap && typeof state.musicPlayedMap === 'object') ? state.musicPlayedMap : {}).filter(k => state.musicPlayedMap[k])
        ].map(k => String(k || '').trim()).filter(Boolean));
    if (playedSet.has(chosenKey)) return;
    const idKey = state.userProfile.identityKey;
    if (!idKey || !db || !roomRef) return;

    const allM = normalizeMusicQuestions(state.musicQuestions);
    const matchedQ = allM.find(q => String(q.id || '') === chosenKey || String(q.slot || '') === chosenKey);
    if (matchedQ) {
        const mId = String(matchedQ.id || '').trim();
        const mSlot = String(matchedQ.slot || '').trim();
        if (mId ? playedSet.has(mId) : (mSlot ? playedSet.has(mSlot) : false)) return;
    }
    const hintText = matchedQ && matchedQ.hint ? String(matchedQ.hint).trim() : '神秘歌曲';

    const voteRef = ref(db, `rooms/${state.roomCode}/musicVotes/${idKey}`);
    await set(voteRef, {
        identityKey: idKey,
        name: state.userProfile.name,
        dept: state.userProfile.dept || '未填寫',
        slot: chosenKey,
        combo: chosenKey,
        hint: hintText,
        votedAt: Date.now()
    });
    playSound('correct');
    renderCallback();
}

export async function musicAction(action) {
    if (!db || !roomRef) return;
    const mList = getCurrentMusicList();
    const len = Math.max(1, mList.length);
    const updates = { gamePhase: 'MUSIC' };

    if (action === 'LOCK_AND_START') {
        const mapKeys = (state.musicPlayedMap && typeof state.musicPlayedMap === 'object')
            ? Object.keys(state.musicPlayedMap).filter(k => state.musicPlayedMap[k])
            : [];
        const basePlayedKeys = mapKeys.length > 0 ? mapKeys : (Array.isArray(state.musicPlayedKeys) ? state.musicPlayedKeys : []);
        const playedSet = new Set(basePlayedKeys.map(k => String(k || '').trim()).filter(Boolean));
        const allM = normalizeMusicQuestions(state.musicQuestions);
        const enabledM = allM.filter(q => q && q.enabled !== false);
        const candidatePool = enabledM.length > 0 ? enabledM : allM;
        const unplayedPool = candidatePool.filter(q => !playedSet.has(String(q.id || q.slot || '')));
        const activePool = unplayedPool.length > 0 ? unplayedPool : candidatePool;

        const counts = {};
        Object.values(state.musicVotes || {}).forEach(v => {
            const key = String((v && (v.slot || v.combo)) || '').trim();
            if (key && !playedSet.has(key)) counts[key] = (counts[key] || 0) + 1;
        });
        let bestSlot = '';
        let bestCount = -1;
        activePool.forEach(q => {
            const key = String(q.id || q.slot || '');
            const c = counts[key] || 0;
            if (c > bestCount) { bestCount = c; bestSlot = key; }
        });
        if (!bestSlot && activePool[0]) {
            bestSlot = String(activePool[0].id || activePool[0].slot || '');
        }
        if (bestSlot) playedSet.add(bestSlot);
        const nextPlayed = Array.from(playedSet);
        const nextPlayedMap = {};
        nextPlayed.forEach(k => { nextPlayedMap[k] = true; });

        state.musicPlayedKeys = nextPlayed;
        state.musicPlayedMap = nextPlayedMap;
        state.musicSlotFilter = bestSlot;
        state.musicEraFilter = '';
        state.musicLangFilter = '';
        updates.musicPlayedKeys = nextPlayed;
        updates.musicPlayedMap = nextPlayedMap;
        updates.musicSlotFilter = bestSlot;
        updates.musicEraFilter = '';
        updates.musicLangFilter = '';
        updates.currentQIndex = 0;
        updates.status = 'IDLE';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        updates.musicControl = { action: 'PAUSE', useFull: false, nonce: Date.now() };
        playSound('go');
    } else if (action === 'READY') {
        updates.status = 'READY';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        playSound('ready');
    } else if (action === 'GO') {
        updates.status = 'GO';
        updates.startTime = Date.now();
        updates.answerRevealed = false;
        playSound('go');
    } else if (action === 'PREV') {
        updates.currentQIndex = (state.currentQIndex - 1 + len) % len;
        updates.status = 'IDLE';
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        updates.musicControl = { action: 'PAUSE', useFull: false, nonce: Date.now() };
        playSound('click');
    } else if (action === 'NEXT') {
        updates.status = 'MUSIC_VOTE';
        updates.currentQIndex = 0;
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.musicVotes = null;
        updates.musicSlotFilter = '';
        updates.musicEraFilter = '';
        updates.musicLangFilter = '';
        updates.answerRevealed = false;
        updates.musicControl = { action: 'PAUSE', useFull: false, nonce: Date.now() };
        state.musicMyEra = '';
        playSound('click');
    } else if (action === 'RESET_VOTE') {
        updates.status = 'MUSIC_VOTE';
        updates.currentQIndex = 0;
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.musicVotes = null;
        updates.musicSlotFilter = '';
        updates.musicEraFilter = '';
        updates.musicLangFilter = '';
        updates.answerRevealed = false;
        updates.musicControl = { action: 'PAUSE', useFull: false, nonce: Date.now() };
        state.musicMyEra = '';
        playSound('click');
    } else if (action === 'RESET_PLAYED') {
        state.musicPlayedKeys = [];
        state.musicPlayedMap = {};
        state.musicMyEra = '';
        updates.musicPlayedKeys = null;
        updates.musicPlayedMap = null;
        updates.musicVotes = null;
        updates.musicSlotFilter = '';
        updates.musicEraFilter = '';
        updates.musicLangFilter = '';
        updates.status = 'MUSIC_VOTE';
        updates.currentQIndex = 0;
        updates.startTime = 0;
        updates.buzzes = null;
        updates.buzzesById = null;
        updates.answerRevealed = false;
        updates.musicControl = { action: 'PAUSE', useFull: false, nonce: Date.now() };
        playSound('click');
    }
    await update(roomRef, updates);
}

export async function sendMusicControl(action, useFull = null) {
    if (!db || !roomRef) return;
    const nextAction = String(action || 'PAUSE');
    const resolvedUseFull = (typeof useFull === 'boolean')
        ? useFull
        : Boolean(state.musicControl && state.musicControl.useFull);
    const ctrl = {
        action: nextAction,
        useFull: resolvedUseFull,
        nonce: Date.now() + Math.floor(Math.random() * 1000)
    };
    state.musicControl = ctrl;
    await update(roomRef, { musicControl: ctrl });
}


export async function backupCurrentScoresToCloud(reason = 'MANUAL', extraInfo = {}) {
    if (!db || !roomRef) return false;
    try {
        const snap = await get(ref(db, `rooms/${state.roomCode}/scores`));
        const scoresData = snap.val() || {};
        const now = Date.now();
        const phase = String(extraInfo.phase || state.gamePhase || 'PLAYING');
        const qIndex = Number.isInteger(extraInfo.qIndex) ? extraInfo.qIndex : (Number.isInteger(state.currentQIndex) ? state.currentQIndex : 0);
        const qLabel = String(extraInfo.qLabel || `${phase} #${qIndex + 1}`);
        const snapshotPayload = {
            createdAt: now,
            timeText: new Date(now).toLocaleString('zh-TW', { hour12: false }),
            reason: String(reason || 'MANUAL'),
            phase,
            qIndex,
            qLabel,
            scores: scoresData
        };
        await set(ref(db, `rooms/${state.roomCode}/scoreSnapshots/${now}`), snapshotPayload);
        await set(ref(db, `rooms/${state.roomCode}/lastScoreSnapshot`), snapshotPayload);
        return true;
    } catch (e) {
        console.warn('backupCurrentScoresToCloud failed:', e);
        return false;
    }
}

export async function listScoreSnapshots() {
    if (!db || !roomRef) return [];
    try {
        const snap = await get(ref(db, `rooms/${state.roomCode}/scoreSnapshots`));
        const all = snap.val() || {};
        return Object.entries(all)
            .map(([key, val]) => ({ key, ...(val || {}) }))
            .sort((a, b) => Number(b.createdAt || b.key || 0) - Number(a.createdAt || a.key || 0));
    } catch (e) {
        console.warn('listScoreSnapshots failed:', e);
        return [];
    }
}

export async function restoreScoreSnapshotByKey(snapshotKey = '') {
    if (!db || !roomRef) return false;
    try {
        const list = await listScoreSnapshots();
        if (!list.length) {
            alert('目前雲端尚無任何積分快照可供還原！');
            return false;
        }

        let target = null;
        if (snapshotKey) {
            target = list.find(item => String(item.key) === String(snapshotKey)) || null;
        } else {
            const recent = list.slice(0, 15);
            const menuLines = recent.map((item, idx) => {
                const count = item.scores && typeof item.scores === 'object' ? Object.keys(item.scores).length : 0;
                return `${idx + 1}. [${item.timeText || item.key}] ${item.qLabel || item.phase || '未知題目'} (${item.reason || 'SNAPSHOT'}, ${count}人)`;
            });
            const pick = window.prompt(
                `請輸入要還原的積分版本編號（1 = 最新快照，數字越大越早）：\n\n${menuLines.join('\n')}`,
                '1'
            );
            if (pick === null) return false;
            const trimmed = String(pick).trim();
            const num = Number(trimmed);
            if (Number.isInteger(num) && num >= 1 && num <= recent.length) {
                target = recent[num - 1];
            } else {
                target = list.find(item => String(item.key) === trimmed) || null;
            }
        }

        if (!target) {
            alert('找不到指定的積分快照版本，請重新選擇！');
            return false;
        }

        const ok = confirm(
            `確定要將累積總積分還原至以下版本嗎？目前的最新分數將會被覆蓋！\n` +
            `・題目：${target.qLabel || '未知題目'}\n` +
            `・模式：${target.phase || '-'}\n` +
            `・時間：${target.timeText || target.key}\n` +
            `・類型：${target.reason || 'SNAPSHOT'}`
        );
        if (!ok) return false;

        await set(ref(db, `rooms/${state.roomCode}/scores`), target.scores || null);
        await set(ref(db, `rooms/${state.roomCode}/lastScoreSnapshot`), {
            createdAt: target.createdAt || Number(target.key) || Date.now(),
            timeText: target.timeText || '',
            reason: target.reason || 'SNAPSHOT',
            phase: target.phase || '',
            qIndex: target.qIndex ?? 0,
            qLabel: target.qLabel || '',
            scores: target.scores || null
        });
        playSound('click');
        alert(`✅ 已還原至快照：${target.qLabel || '未知題目'}（${target.timeText || ''}）`);
        return true;
    } catch (e) {
        console.warn('restoreScoreSnapshotByKey failed:', e);
        alert('還原失敗，請檢查網路連線與 Firebase 權限。');
        return false;
    }
}

export async function restorePreviousScoresSnapshot(snapshotKey = '') {
    return restoreScoreSnapshotByKey(snapshotKey);
}

export async function exportScoreSnapshotsCsv() {
    if (!db || !roomRef) return;
    try {
        const snap = await get(ref(db, `rooms/${state.roomCode}/scoreSnapshots`));
        const all = snap.val() || {};
        const keys = Object.keys(all).sort();
        if (keys.length === 0) {
            alert('目前雲端尚無任何積分備份紀錄！');
            return;
        }
        const rows = [['備份時間', '觸發類型', '模式', '題號/題目', '部門', '姓名', '身分鍵', '累積總分', '答對題數']];
        const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        for (const k of keys) {
            const item = all[k] || {};
            const scoresObj = (item.scores && typeof item.scores === 'object') ? item.scores : {};
            const scoreEntries = Object.entries(scoresObj);
            if (scoreEntries.length === 0) {
                rows.push([item.timeText || '', item.reason || '', item.phase || '', item.qLabel || '', '', '', '', 0, 0]);
            } else {
                for (const [idKey, s] of scoreEntries) {
                    const obj = s || {};
                    rows.push([
                        item.timeText || '',
                        item.reason || '',
                        item.phase || '',
                        item.qLabel || '',
                        obj.dept || '',
                        obj.name || '',
                        idKey,
                        obj.totalScore ?? 0,
                        obj.correctCount ?? 0
                    ]);
                }
            }
        }
        const csvContent = '\uFEFF' + rows.map(r => r.map(escCsv).join(',')).join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        a.href = url;
        a.download = `scores_backup_${state.roomCode}_${stamp}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
        console.warn('exportScoreSnapshotsCsv failed:', e);
        alert('匯出失敗，請檢查網路連線與瀏覽器下載權限。');
    }
}

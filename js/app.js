import {
    state,
    DEFAULT_BONUS_POINTS,
    defaultTestQuestions,
    defaultQuestions,
    defaultBonusQuestions,
    defaultGameRules,
    defaultAwards,
    normalizeTestFoulPenalty,
    normalizeZoomScale,
    normalizeHiddenSections,
    normalizeRoster,
    normalizeGameRules,
    normalizeAwards,
    normalizeQuestions,
    normalizeBonusQuestions,
    buildActiveQuestions,
    buildIdentityKey,
    escapeHtml
} from "./config-state.js";

import {
    setRenderCallback,
    getCurrentRegularList,
    getCurrentTestList,
    getCurrentBonusList,
    getCurrentMusicList,
    getAwardForRank,
    getMergedCompanyRoster,
    getGroupOptionsForBonusQ,
    getBonusCandidates,
    playSound,
    applyHostFullscreenState,
    syncOnlinePresenceIfJoined,
    initFirebaseRoom,
    setRoomCode,
    setDisplayVersion,
    selectAwardVersion,
    setTestFoulPenalty,
    setFormZoomScale,
    stepFormZoomScale,
    toggleSectionVisibility,
    showAllSections,
    toggleQuestionEnlarged,
    toggleHostAwardsDisplay,
    setDefaultShuffleOptions,
    toggleRoundOptionShuffle,
    triggerFullscreenFromConsole,
    confirmDropdownLogin,
    confirmGuestLogin,
    resetPlayerData,
    kickPlayer,
    adjustPlayerScore,
    playerSelectOption,
    submitBonusVote,
    startGame,
    startTestGame,
    startBonusGame,
    startMusicMode,
    selectMusicEraLocal,
    submitMusicComboVote,
    musicAction,
    sendMusicControl,
    returnToRegularGame,
    endGame,
    backToRulesLobby,
    hostAction,
    testAction,
    toggleRevealAnswer,
    bonusAction,
    revealAndScoreBonus,
    reshuffleQuestionsNow,
    clearPlayersList,
    clearTotalScores,
    backupCurrentScoresToCloud,
    restorePreviousScoresSnapshot,
    listScoreSnapshots,
    exportScoreSnapshotsCsv,
    syncConsolePassword,
    syncRoster,
    syncGameRules,
    syncAwards,
    syncQuestions
} from "./firebase-sync.js";

import { renderHostView } from "./view-host.js";
import { renderConsoleView } from "./view-console.js";
import { renderPlayerView } from "./view-player.js";
import { renderModals, bindModalGlobals } from "./modals.js";
import {
    CLOUD_CATEGORIES,
    listCloudPresets,
    saveCloudPresetWithConfirm,
    deleteCloudPresetWithConfirm
} from "./cloud-library.js";

function getSvgLogoHtml() {
    const tpl = document.getElementById('fst-logo-template');
    if (tpl && tpl.innerHTML.trim()) {
        return tpl.innerHTML.trim();
    }
    return `
        <svg class="fst-logo" viewBox="0 0 110 50" xmlns="http://www.w3.org/2000/svg">
            <polygon points="55,2 108,25 55,48 2,25" fill="#ffffff" stroke="#ff0000" stroke-width="4" stroke-linejoin="round"/>
            <text x="55" y="32" font-family="Arial, sans-serif" font-weight="900" font-size="22" fill="#ff0000" text-anchor="middle" letter-spacing="1">FST</text>
        </svg>
    `;
}

function getBonusModeLabel(mode) {
    if (mode === 'B') return '模式B・全公司點名';
    if (mode === 'C') return '模式C・桌號/組別';
    return '模式A・四選一';
}

function buildViewContext() {
    const svgLogoHTML = getSvgLogoHtml();
    const playersObj = (state.players && typeof state.players === 'object') ? state.players : {};
    const playersEntries = Object.entries(playersObj);
    const playerCount = playersEntries.length;

    const buzzList = Array.isArray(state.buzzes) ? state.buzzes : [];
    const buzzMap = {};
    buzzList.forEach(b => {
        if (b && b.identityKey) {
            buzzMap[b.identityKey] = b;
        }
    });

    const votesObj = (state.votes && typeof state.votes === 'object') ? state.votes : {};
    const voteCount = Object.keys(votesObj).length;

    const isTestRound = state.gamePhase === 'TEST';
    const isBonusRound = state.gamePhase === 'BONUS';
    const isMusicRound = state.gamePhase === 'MUSIC';
    const isBonusRulesView = isBonusRound && state.status === 'RULES';

    const regList = getCurrentRegularList();
    const testList = getCurrentTestList();
    const bonusList = getCurrentBonusList();
    const musicList = getCurrentMusicList();

    const activeList = isMusicRound
        ? musicList
        : isBonusRound
            ? bonusList
            : isTestRound
                ? testList
                : regList;

    const listLen = Math.max(1, activeList.length);
    const rawIdx = Number.isInteger(state.currentQIndex) ? state.currentQIndex : 0;
    const safeQIdx = ((rawIdx % listLen) + listLen) % listLen;
    const currentQ = activeList[safeQIdx] || activeList[0] || {
        question: '尚未設定題目',
        options: { A: '選項 A', B: '選項 B', C: '選項 C', D: '選項 D' },
        correctOption: 'A',
        mode: 'A',
        bonusPoints: DEFAULT_BONUS_POINTS
    };

    const currentBonusPoints = isBonusRound
        ? Math.max(0, parseInt(currentQ.bonusPoints, 10) || DEFAULT_BONUS_POINTS)
        : DEFAULT_BONUS_POINTS;
    const bonusModeLabel = getBonusModeLabel(currentQ.mode);

    const hiddenSecs = normalizeHiddenSections(state.hiddenSections);
    const isEnlarged = Boolean(state.questionEnlarged);
    const rules = normalizeGameRules(state.gameRules);
    const awardList = normalizeAwards(state.awards);

    const currentRoundSpeedRanking = buzzList
        .filter(b => b && !b.isFouled && b.isCorrect)
        .sort((a, b) => (Number(a.time) || 999) - (Number(b.time) || 999));

    const scoresObj = (state.scores && typeof state.scores === 'object') ? state.scores : {};
    const totalRanking = Object.entries(scoresObj)
        .map(([key, item]) => ({
            identityKey: (item && item.identityKey) || key,
            name: (item && item.name) || '未命名',
            dept: (item && item.dept) || '未填寫',
            group: (item && item.group) || '',
            totalScore: Number(item && item.totalScore) || 0,
            correctCount: Number(item && item.correctCount) || 0,
            totalTime: Number(item && item.totalTime) || 0
        }))
        .sort((a, b) => {
            if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
            if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
            return a.totalTime - b.totalTime;
        });

    const baseUrl = window.location.origin + window.location.pathname;
    const consoleUrl = `${baseUrl}?room=${encodeURIComponent(state.roomCode)}&role=console`;
    const modalsHtml = renderModals();

    return {
        svgLogoHTML,
        playersEntries,
        playerCount,
        buzzMap,
        votesObj,
        voteCount,
        isTestRound,
        isBonusRound,
        isMusicRound,
        isBonusRulesView,
        regList,
        testList,
        bonusList,
        musicList,
        safeQIdx,
        currentQ,
        currentBonusPoints,
        bonusModeLabel,
        hiddenSecs,
        isEnlarged,
        rules,
        awardList,
        currentRoundSpeedRanking,
        totalRanking,
        consoleUrl,
        modalsHtml
    };
}

function bindGlobalHandlers(renderFn) {
    window.setRole = (nextRole) => {
        if (!['host', 'console', 'player'].includes(nextRole)) return;
        state.role = nextRole;
        try {
            const url = new URL(window.location.href);
            url.searchParams.set('role', nextRole);
            url.searchParams.set('room', String(state.roomCode));
            url.hash = `role=${encodeURIComponent(nextRole)}&room=${encodeURIComponent(String(state.roomCode))}`;
            window.history.replaceState({}, '', url.toString());
        } catch (e) {}

        renderFn();
        if (nextRole === 'player' && state.isJoined && state.userProfile && state.userProfile.identityKey) {
            setTimeout(() => { syncOnlinePresenceIfJoined(); }, 250);
        }
    };

    window.openConsoleWindow = () => {
        const baseUrl = window.location.origin + window.location.pathname;
        const url = `${baseUrl}?room=${encodeURIComponent(state.roomCode)}&role=console`;
        const features = 'width=560,height=840,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes';
        const win = window.open(url, `fst_console_${state.roomCode}`, features);
        if (win) {
            win.focus();
        } else {
            alert('瀏覽器阻擋了彈出視窗！請在網址列右側允許此網站開啟彈出視窗後再點一次。');
        }
    };

    window.hostManualFullscreenAction = async (forceEnter = null) => {
        await applyHostFullscreenState(forceEnter);
    };

    window.verifyConsolePassword = (event) => {
        if (event && event.preventDefault) event.preventDefault();
        const inputEl = document.getElementById('console-pwd-input');
        const entered = (inputEl ? inputEl.value : '').trim();
        if (entered === state.consolePassword) {
            state.isConsoleAuthenticated = true;
            state.consoleAuthError = '';
            try {
                sessionStorage.setItem(`fst_console_auth_${state.roomCode}`, '1');
            } catch (e) {}
        } else {
            state.isConsoleAuthenticated = false;
            state.consoleAuthError = '控制台密碼錯誤，請重新輸入！';
        }
        renderFn();
    };

    window.lockConsole = () => {
        state.isConsoleAuthenticated = false;
        state.consoleAuthError = '';
        try {
            sessionStorage.removeItem(`fst_console_auth_${state.roomCode}`);
        } catch (e) {}
        renderFn();
    };

    window.toggleConsoleCardCollapse = (cardKey) => {
        if (!state.collapsedConsoleCards || typeof state.collapsedConsoleCards !== 'object') {
            state.collapsedConsoleCards = {};
        }
        state.collapsedConsoleCards[cardKey] = !state.collapsedConsoleCards[cardKey];
        renderFn();
    };

    window.stepZoom = async (delta) => {
        await stepFormZoomScale(delta);
    };

    window.resetZoom = async () => {
        await setFormZoomScale(1.0);
    };

    window.setDisplayVersion = setDisplayVersion;
    window.selectAwardVersion = selectAwardVersion;
    window.toggleSectionVisibility = toggleSectionVisibility;
    window.showAllSections = showAllSections;
    window.toggleQuestionEnlarged = toggleQuestionEnlarged;
    window.toggleHostAwardsDisplay = toggleHostAwardsDisplay;
    window.setDefaultShuffleOptions = setDefaultShuffleOptions;
    window.toggleRoundOptionShuffle = toggleRoundOptionShuffle;
    window.triggerFullscreenFromConsole = triggerFullscreenFromConsole;

    window.toggleSound = () => {
        state.soundEnabled = !state.soundEnabled;
        renderFn();
    };

    window.startGame = startGame;
    window.startTestGame = startTestGame;
    window.startBonusGame = startBonusGame;
    window.startMusicMode = startMusicMode;
    window.selectMusicEraLocal = selectMusicEraLocal;
    window.submitMusicComboVote = submitMusicComboVote;
    window.musicAction = musicAction;
    window.sendMusicControl = sendMusicControl;
    window.returnToRegularGame = returnToRegularGame;
    window.endGame = endGame;
    window.backToRulesLobby = backToRulesLobby;
    window.hostAction = hostAction;
    window.testAction = testAction;
window.toggleRevealAnswer = toggleRevealAnswer;
    window.bonusAction = bonusAction;
    window.togglePendingBonusWinner = (val) => {
        if (!Array.isArray(state.pendingBonusWinners)) {
            state.pendingBonusWinners = [];
        }
        const strVal = String(val || '');
        const idx = state.pendingBonusWinners.indexOf(strVal);
        if (idx >= 0) {
            state.pendingBonusWinners.splice(idx, 1);
        } else {
            state.pendingBonusWinners.push(strVal);
        }
        renderFn();
    };
    window.revealAndScoreBonus = revealAndScoreBonus;
    window.reshuffleQuestionsNow = reshuffleQuestionsNow;
    window.clearPlayersList = clearPlayersList;
    window.clearTotalScores = clearTotalScores;
window.backupCurrentScoresToCloud = async () => {
    const ok = await backupCurrentScoresToCloud('MANUAL');
    alert(ok ? '✅ 已手動備份目前積分至雲端！' : '備份失敗，請檢查連線。');
};
window.restorePreviousScoresSnapshot = restorePreviousScoresSnapshot;
window.listScoreSnapshots = listScoreSnapshots;
window.exportScoreSnapshotsCsv = exportScoreSnapshotsCsv;
    window.kickPlayer = kickPlayer;
    window.adjustPlayerScore = adjustPlayerScore;

    window.handleLoginDeptChange = (deptVal) => {
        state.loginSelectedDept = String(deptVal || '');
        state.loginSelectedEmpId = '';
        renderFn();
    };

    window.handleLoginEmpChange = (empId) => {
        state.loginSelectedEmpId = String(empId || '');
        renderFn();
    };

    window.confirmDropdownLogin = confirmDropdownLogin;
    window.openGuestLoginNotice = () => {
        if (!state.guestLoginExpanded) {
            const ok = confirm('⚠️ 此功能僅供「外部來賓」使用！\n\n公司同仁請務必從上方選擇部門與姓名登入，以免影響領獎資格。\n\n透過來賓登入者「仍可正常計分與參與答題」，但「最終結算獎項時會自動排除」。\n\n確定要以「來賓」身分登入嗎？');
            if (!ok) return;
        }
        state.guestLoginExpanded = !state.guestLoginExpanded;
        renderFn();
    };
    window.updateGuestLoginField = (field, val) => {
        if (field === 'company') state.guestCompany = String(val || '');
        if (field === 'name') state.guestName = String(val || '');
    };
    window.confirmGuestLogin = confirmGuestLogin;
    window.resetPlayerData = resetPlayerData;
    window.playerSelectOption = playerSelectOption;
    window.submitBonusVote = submitBonusVote;

    window.updateVoteSearch = (val) => {
        state.voteSearch = String(val || '');
        renderFn();
    };

    window.setVoteDeptFilter = (dept) => {
        state.voteDeptFilter = String(dept || 'ALL');
        renderFn();
    };

    window.selectPendingVote = (val) => {
        state.pendingVoteValue = String(val || '');
        renderFn();
    };

    window.cloudLibrary = {
        categories: CLOUD_CATEGORIES,
        list: listCloudPresets,
        saveWithConfirm: saveCloudPresetWithConfirm,
        deleteWithConfirm: deleteCloudPresetWithConfirm
    };
    bindModalGlobals(renderFn);
}

function renderApp() {
    const app = document.getElementById('app');
    if (!app) return;

    const ctx = buildViewContext();
    let viewHtml = '';

    if (state.role === 'console') {
        viewHtml = renderConsoleView(ctx);
    } else if (state.role === 'player') {
        viewHtml = renderPlayerView(ctx);
    } else {
        viewHtml = renderHostView(ctx);
    }

    const prevHostAudio = (state.role === 'host') ? document.getElementById('host-music-player') : null;
    const keepHostAudio = Boolean(prevHostAudio && state.gamePhase === 'MUSIC' && state.status !== 'MUSIC_VOTE');
    const prevHostAudioSrc = prevHostAudio ? (prevHostAudio.getAttribute('src') || '') : '';
    const prevHostAudioPlaying = Boolean(keepHostAudio && prevHostAudio && !prevHostAudio.paused);
    const prevHostAudioTime = keepHostAudio && prevHostAudio ? prevHostAudio.currentTime : 0;
    if (prevHostAudio && !keepHostAudio) {
        try { prevHostAudio.pause(); } catch (e) {}
    }

    app.innerHTML = viewHtml;
    bindGlobalHandlers(renderApp);

    if (state.role === 'host' && state.gamePhase === 'MUSIC' && state.status !== 'MUSIC_VOTE') {
        let audioEl = document.getElementById('host-music-player');
        let srcChanged = false;
        if (audioEl && keepHostAudio && prevHostAudio) {
            const nextSrc = audioEl.getAttribute('src') || '';
            const nextNonce = audioEl.getAttribute('data-nonce') || '0';
            const nextAction = audioEl.getAttribute('data-action') || 'PAUSE';
            if (nextSrc !== prevHostAudioSrc) {
                srcChanged = true;
                try { prevHostAudio.pause(); } catch (e) {}
                if (nextSrc) {
                    prevHostAudio.setAttribute('src', nextSrc);
                } else {
                    prevHostAudio.removeAttribute('src');
                }
                try { prevHostAudio.load(); } catch (e) {}
            }
            prevHostAudio.setAttribute('data-nonce', nextNonce);
            prevHostAudio.setAttribute('data-action', nextAction);
            if (audioEl.parentNode) {
                audioEl.parentNode.replaceChild(prevHostAudio, audioEl);
            }
            audioEl = prevHostAudio;
        }
        const ctrl = state.musicControl || {};
        const activeSrc = audioEl ? (audioEl.getAttribute('src') || '') : '';
        if (audioEl && ctrl.nonce && window._lastMusicNonce !== ctrl.nonce) {
            window._lastMusicNonce = ctrl.nonce;
            if (ctrl.action === 'PLAY' && activeSrc) {
                audioEl.play().catch(() => {});
            } else if (ctrl.action === 'PAUSE') {
                audioEl.pause();
            } else if (ctrl.action === 'REPLAY' && activeSrc) {
                try { audioEl.currentTime = 0; } catch (e) {}
                audioEl.play().catch(() => {});
            }
        } else if (audioEl && keepHostAudio && !srcChanged && prevHostAudioPlaying && activeSrc) {
            try {
                if (Math.abs(audioEl.currentTime - prevHostAudioTime) > 0.25) {
                    audioEl.currentTime = prevHostAudioTime;
                }
            } catch (e) {}
            if (audioEl.paused) {
                audioEl.play().catch(() => {});
            }
        }
    }
}

window.renderApp = renderApp;
setRenderCallback(renderApp);

function touchPlayerSession() {
    if (state.role !== 'player' || !state.isJoined || !state.userProfile || !state.userProfile.identityKey) return;
    try {
        const key = `fst_player_profile_${state.roomCode || 'none'}`;
        const raw = JSON.parse(localStorage.getItem(key) || 'null');
        if (raw && raw.identityKey === state.userProfile.identityKey) {
            raw.savedAt = Date.now();
            localStorage.setItem(key, JSON.stringify(raw));
        }
    } catch (e) {}
}

function checkPlayerSessionExpiry() {
    if (state.role !== 'player' || !state.isJoined) return;
    try {
        const key = `fst_player_profile_${state.roomCode || 'none'}`;
        const raw = JSON.parse(localStorage.getItem(key) || 'null');
        const lastAt = Number((raw && (raw.savedAt || raw.loginAt)) || 0);
        if (!raw || !lastAt || (Date.now() - lastAt) > 60 * 1000) {
            if (typeof window.resetPlayerData === 'function') {
                window.resetPlayerData();
            }
        }
    } catch (e) {}
}

window.addEventListener('DOMContentLoaded', async () => {
    renderApp();
    initFirebaseRoom();
    if (state.role === 'player' && state.isJoined && state.userProfile && state.userProfile.identityKey) {
        setTimeout(async () => {
            const ok = await syncOnlinePresenceIfJoined();
            if (ok === false) {
                alert('您的帳號已在其他裝置登入，請重新選擇人員！');
                if (typeof window.resetPlayerData === 'function') window.resetPlayerData();
            } else {
                touchPlayerSession();
            }
        }, 350);
    }
    ['click', 'touchstart'].forEach(evt => {
        window.addEventListener(evt, () => {
            if (state.role === 'player' && state.isJoined) touchPlayerSession();
        }, { passive: true });
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && state.role === 'player' && state.isJoined) {
            checkPlayerSessionExpiry();
        }
    });
    setInterval(checkPlayerSessionExpiry, 10000);
});

window.setRoomCode = async (nextRoomCode) => {
    await setRoomCode(nextRoomCode);
};

window.generateAndSetRoomCode = async () => {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    await setRoomCode(code);
};

window.copyCurrentPlayerUrl = () => {
    const url = window.location.href;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(url).then(() => {
            alert('✅ 已複製網址！請開啟 Safari 或 Chrome 貼上前往。');
        }).catch(() => {
            window.prompt('請長按全選並複製以下網址，再貼至 Safari / Chrome 開啟：', url);
        });
    } else {
        window.prompt('請長按全選並複製以下網址，再貼至 Safari / Chrome 開啟：', url);
    }
};

window.promptRoomCodeModal = async () => {
    const current = String(state.roomCode || '').trim();
    const input = window.prompt(
        '請輸入要使用的房號（留空並按確定將自動產生 4 位隨機房號）：',
        current
    );
    if (input === null) return;
    const trimmed = String(input || '').trim();
    if (!trimmed) {
        await window.generateAndSetRoomCode();
        return;
    }
    await setRoomCode(trimmed);
};

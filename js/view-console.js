import { state, escapeHtml, MIN_ZOOM_SCALE, MAX_ZOOM_SCALE, normalizeZoomScale, normalizeTestFoulPenalty, isRoundOptionShuffleEnabled } from "./config-state.js";
import { getGroupOptionsForBonusQ } from "./firebase-sync.js";

function cardCollapseBtn(cardKey) {
    const collapsed = Boolean(state.collapsedConsoleCards && state.collapsedConsoleCards[cardKey]);
    return `
        <button
            type="button"
            onclick="toggleConsoleCardCollapse('${cardKey}')"
            title="${collapsed ? '展開內容' : '留標題收合'}"
            aria-label="${collapsed ? '展開內容' : '留標題收合'}"
            class="w-6 h-6 rounded-full border border-white/50 bg-white/15 hover:bg-white/30 text-white font-black text-xs leading-none flex items-center justify-center transition shrink-0"
        >${collapsed ? '+' : '−'}</button>
    `;
}

function renderOnlineItems(playersEntries, buzzMap, votesObj) {
    if (!playersEntries || playersEntries.length === 0) {
        return '<div class="text-center py-8 text-gray-400 text-xs font-bold">目前尚無人員在線</div>';
    }
    const isBonus = state.gamePhase === 'BONUS';
    return playersEntries.map(([idKey, p], i) => {
        const b = buzzMap[idKey];
        const v = votesObj ? votesObj[idKey] : null;
        const safeName = escapeHtml(p.name || '未命名');
        const safeDept = escapeHtml(p.dept || '未填寫');
        const safeGroup = p.group ? `・${escapeHtml(p.group)}` : '';
        const foulText = b && b.isFouled
            ? (b.penaltyDeducted > 0 ? `偷跑 -${b.penaltyDeducted}` : '偷跑')
            : '';
        return `
            <div class="p-2 bg-white border border-slate-200 rounded-xl flex justify-between items-center gap-2 text-xs">
                <div class="min-w-0">
                    <span class="text-gray-400 font-mono font-bold mr-1">#${i+1}</span>
                    <span class="font-black text-gray-900">${safeName}</span>
                    <span class="text-[10px] text-gray-500 ml-1">(${safeDept}${safeGroup})</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0 text-[10px] font-bold">
                    ${isBonus
                        ? (v ? '<span class="px-2 py-0.5 bg-amber-500 text-gray-950 rounded font-black">已投票</span>' : '<span class="px-2 py-0.5 bg-slate-100 text-slate-600 rounded">未投票</span>')
                        : (b
                            ? (b.isFouled ? `<span class="px-2 py-0.5 bg-red-100 text-red-700 rounded">${foulText}</span>` : `<span class="px-2 py-0.5 bg-[#2563eb] text-white rounded">已選 ${b.choice}</span>`)
                            : '<span class="px-2 py-0.5 bg-slate-100 text-slate-600 rounded">在線中</span>')
                    }
                    <button onclick="adjustPlayerScore('${idKey}', '${escapeHtml(p.name || '')}')" title="手動加減總積分" class="px-1.5 py-0.5 bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 rounded transition">調分</button>
                    <button onclick="kickPlayer('${idKey}', '${escapeHtml(p.name || '')}')" title="移出在線名單" class="px-1.5 py-0.5 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded transition">踢除</button>
                </div>
            </div>
        `;
    }).join('');
}

export function renderConsoleView({
    svgLogoHTML,
    playerCount,
    playersEntries,
    buzzMap,
    votesObj,
    voteCount,
    isTestRound,
    isBonusRound,
    isBonusRulesView,
    regList,
    testList,
    bonusList,
    safeQIdx,
    currentQ,
    currentBonusPoints,
    bonusModeLabel,
    hiddenSecs,
    isEnlarged,
    consoleUrl,
    modalsHtml
}) {
    if (!state.isConsoleAuthenticated) {
        return `
            <div class="min-h-[75vh] flex items-center justify-center p-4">
                <div class="glass-card border-2 border-[#1e3a5f] rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center relative">
                    <div class="flex justify-between items-center mb-4">
                        <div class="scale-75 origin-left">${svgLogoHTML}</div>
                        <button onclick="setRole('host')" class="px-2.5 py-1 btn-secondary rounded-xl text-[11px]">返回大螢幕</button>
                    </div>
                    <div class="text-3xl mb-2">🔐</div>
                    <h2 class="text-lg font-black text-[#1e3a5f] mb-1">主持人控制台密碼驗證</h2>
                    <p class="text-[11px] text-gray-500 mb-4">房號：<span class="text-red-600 font-mono font-black">${state.roomCode}</span>・請輸入管理密碼後進入</p>
                    <form onsubmit="verifyConsolePassword(event)" class="space-y-3 text-left">
                        <input type="password" id="console-pwd-input" placeholder="請輸入控制台密碼" autofocus class="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-gray-900 focus:border-[#2563eb] outline-none" />
                        ${state.consoleAuthError ? `<div class="text-xs text-red-600 font-black text-center">${escapeHtml(state.consoleAuthError)}</div>` : ''}
                        <button type="submit" class="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl text-sm shadow-md transition">🔓 驗證並進入控制台</button>
                    </form>
                </div>
            </div>
        `;
    }

    const c = state.collapsedConsoleCards || {};
    const zoomScale = normalizeZoomScale(state.formZoomScale);
    const zoomPct = Math.round(zoomScale * 100);
    const penaltyPts = normalizeTestFoulPenalty(state.testFoulPenalty);

    const readyClick = isTestRound ? "testAction('READY')" : "hostAction('READY')";
    const goClick = isTestRound ? "testAction('GO')" : "hostAction('GO')";
    const resetClick = isTestRound ? "testAction('RESET')" : "hostAction('RESET')";
    const prevClick = isBonusRound ? "bonusAction('PREV')" : isTestRound ? "testAction('PREV')" : "hostAction('PREV')";
    const nextClick = isBonusRound ? "bonusAction('NEXT')" : isTestRound ? "testAction('NEXT')" : "hostAction('NEXT')";

    const flowStageBadge = state.gamePhase === 'ENDED'
        ? '🏆 已結束・頒獎中'
        : state.gamePhase === 'LOBBY'
            ? '📜 規則待命'
            : isTestRound
                ? `🧪 測試第 ${safeQIdx + 1} / ${testList.length} 題`
                : isBonusRound
                    ? `⭐ 加分第 ${safeQIdx + 1} / ${bonusList.length} 題`
                    : `正規第 ${safeQIdx + 1} / ${regList.length} 題`;

    const answerBadgeText = isBonusRound
        ? `${bonusModeLabel}・+${currentBonusPoints}分`
        : isTestRound
            ? `🧪 測試題・正解：選項 ${currentQ.correctOption}`
            : `正解：選項 ${currentQ.correctOption}`;

    return `
        <div class="max-w-xl mx-auto space-y-4">
            <header class="flex flex-wrap justify-between items-center gap-2 pb-3 border-b-4 border-red-600 glass-card p-3.5 rounded-2xl shadow-md border border-gray-200">
                <div class="flex items-center gap-2.5">
                    <div class="scale-75 origin-left">${svgLogoHTML}</div>
                    <div>
                        <h1 class="text-sm md:text-base font-black text-[#1e3a5f]">🎛️ 主持人獨立搶答控制台</h1>
                        <p class="text-[11px] text-gray-600 font-bold">
                            同步房號：<span class="text-red-600 font-mono font-black">${state.roomCode}</span>
                            <span class="mx-1.5 text-gray-300">|</span>
                            在線：<span class="text-[#1e3a5f]">${playerCount} 人</span>
                        </p>
                    </div>
                </div>
                <div class="flex items-center gap-1.5">
                    <button onclick="setRole('host')" class="px-2.5 py-1.5 btn-secondary rounded-xl text-xs">返回大螢幕畫面</button>
                    <button onclick="toggleQR(true, 'console')" class="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl text-xs shadow">📱 QR碼</button>
                </div>
            </header>

            <div class="glass-card border border-slate-300 rounded-2xl overflow-hidden shadow-md">
                <div class="bg-[#1e3a5f] text-white px-4 py-2 text-xs font-black flex justify-between items-center gap-2">
                    <span>📋 控台目前題目預覽</span>
                    ${cardCollapseBtn('preview')}
                </div>
                ${c.preview ? '' : `
                    <div class="p-4 flex justify-between items-center gap-3">
                        <div class="text-sm font-black text-gray-900 min-w-0">${escapeHtml(currentQ.question)}</div>
                        <span class="px-2.5 py-1 ${isTestRound ? 'bg-teal-600' : 'bg-red-600'} text-white rounded-lg text-[11px] font-black shrink-0">
                            ${answerBadgeText}
                        </span>
                    </div>
                `}
            </div>

            <div class="glass-card border border-slate-300 rounded-2xl overflow-hidden shadow-md">
                <div class="${isTestRound ? 'bg-teal-700' : 'bg-[#1e3a5f]'} text-white px-4 py-2 text-xs font-black flex justify-between items-center gap-2">
                    <div class="flex items-center gap-2 flex-wrap min-w-0">
                        <span>正規搶答流程與全域設定</span>
                        <span class="px-2 py-0.5 rounded text-[11px] font-black ${isTestRound ? 'bg-teal-500 text-white' : 'bg-white/20 text-blue-100'}">
                            ${flowStageBadge}
                        </span>
                    </div>
                    ${cardCollapseBtn('flow')}
                </div>
                ${c.flow ? '' : `
                    <div class="p-4 space-y-3">
                        <div class="grid grid-cols-2 gap-2">
                            <button onclick="startGame()" class="py-3 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs shadow transition">▶️ 開始正規遊戲</button>
                            <button onclick="endGame()" class="py-3 px-3 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl text-xs shadow transition">🏁 結束遊戲（放大頒獎）</button>
                        </div>

                        <div class="p-2.5 bg-teal-50/70 border border-teal-200 rounded-2xl">
                            <div class="grid grid-cols-2 gap-2">
                                <button onclick="startTestGame()" class="py-2 px-3 bg-teal-600 hover:bg-teal-700 text-white font-black rounded-xl text-xs shadow transition">🧪 開始測試題</button>
                                <button onclick="returnToRegularGame()" class="py-2 px-3 bg-teal-600 hover:bg-teal-700 text-white font-black rounded-xl text-xs shadow transition">↩ 切回正規題</button>
                            </div>
                        </div>

                        <div class="text-center py-2.5 px-3 rounded-xl ${isTestRound ? 'bg-teal-50 border border-teal-200' : 'bg-slate-50 border border-slate-200'}">
                            ${state.gamePhase === 'ENDED' ? '<span class="text-red-600 text-sm font-black">🏆 遊戲已結束・大螢幕已放大累積總積分榜準備頒獎</span>' : ''}
                            ${state.gamePhase === 'LOBBY' ? '<span class="text-[#1e3a5f] text-sm font-black">📜 尚未開始遊戲・大螢幕顯示遊戲規則中</span>' : ''}
                            ${isTestRound && state.status === 'IDLE' ? '<span class="text-teal-800 text-sm font-black">🧪 測試題打碼中（請按 1. 預告準備）</span>' : ''}
                            ${isTestRound && state.status === 'READY' ? `<span class="text-teal-800 text-sm font-black animate-pulse-fast">🧪 測試題預告準備中（偷按扣 ${penaltyPts} 分）</span>` : ''}
                            ${isTestRound && state.status === 'GO' ? '<span class="text-red-600 text-base font-black animate-bounce inline-block">🧪 測試題開放搶答中！</span>' : ''}
                            ${isBonusRulesView ? '<span class="text-amber-700 text-sm font-black">⭐ 大螢幕正在顯示「加分題規則說明」</span>' : ''}
                            ${isBonusRound && !isBonusRulesView ? '<span class="text-amber-700 text-sm font-black">⭐ 目前正在進行下方「加分題現場驗算猜哪一桌」</span>' : ''}
                            ${state.gamePhase === 'PLAYING' && state.status === 'IDLE' ? '<span class="text-[#1e3a5f] text-sm font-black">⏸ 選項打碼中（請按 1. 預告準備）</span>' : ''}
                            ${state.gamePhase === 'PLAYING' && state.status === 'READY' ? '<span class="text-[#2563eb] text-sm font-black animate-pulse-fast">🔒 已顯示選項・預告中 (偷按無效)</span>' : ''}
                            ${state.gamePhase === 'PLAYING' && state.status === 'GO' ? '<span class="text-red-600 text-base font-black animate-bounce inline-block">🔴 開放四選一搶答中！</span>' : ''}
                        </div>

                        <div class="grid grid-cols-2 gap-2">
                            <button onclick="${readyClick}" class="py-3 px-2 bg-[#2563eb] hover:bg-blue-700 text-white font-black rounded-xl text-xs shadow transition">1. 預告準備</button>
                            <button onclick="${goClick}" class="py-3 px-2 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl text-xs shadow transition">2. 開放搶答</button>
                            <button onclick="toggleRevealAnswer()" class="py-3 px-2 ${state.answerRevealed ? 'bg-slate-600 hover:bg-slate-700' : 'bg-emerald-600 hover:bg-emerald-700'} text-white font-black rounded-xl text-xs shadow transition">${state.answerRevealed ? '🙈 隱藏答案與原圖' : '📢 公布答案'}</button>
                            <button onclick="if(confirm('確定要重置本題作答與計分狀態嗎？')) { ${resetClick} }" class="py-3 px-2 btn-secondary rounded-xl text-xs">🔄 重置本題</button>
                        </div>

                        <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                            <button onclick="${prevClick}" class="py-2 px-2 btn-secondary rounded-xl text-xs">◀ 上一題</button>
                            <button onclick="${nextClick}" class="py-2 px-2 btn-secondary rounded-xl text-xs">下一題 ▶</button>
                            <button onclick="reshuffleQuestionsNow()" class="py-2 px-2 btn-secondary rounded-xl text-xs">🎲 重新洗牌</button>
                        </div>

                        ${!isBonusRound ? `
                            <div class="p-2.5 bg-indigo-50/80 border border-indigo-200 rounded-xl flex flex-wrap items-center justify-between gap-2">
                                ${(() => {
                                    const roundPhase = isTestRound ? 'TEST' : 'PLAYING';
                                    const roundShuffle = isRoundOptionShuffleEnabled(roundPhase, safeQIdx);
                                    return `
                                        <div class="text-xs font-black text-indigo-950">
                                            🔀 ABCD 位置（${isTestRound ? '測試' : '正規'}第 ${safeQIdx + 1} 題）：
                                            <span class="${roundShuffle ? 'text-red-600' : 'text-[#1e3a5f]'}">${roundShuffle ? '隨機位置（預備時洗牌）' : '固定位置'}</span>
                                        </div>
                                        <div class="flex items-center gap-1.5">
                                            <button type="button" onclick="toggleRoundOptionShuffle('${roundPhase}', ${safeQIdx})" class="px-2.5 py-1.5 rounded-lg border-2 text-[11px] font-black transition ${roundShuffle ? 'bg-indigo-600 border-indigo-700 text-white shadow' : 'bg-white border-indigo-300 text-indigo-900 hover:bg-indigo-100'}">
                                                ${roundShuffle ? '✓ 本題隨機' : '本題固定'}
                                            </button>
                                            <button type="button" onclick="setDefaultShuffleOptions(${!state.shuffleOptions})" class="px-2 py-1.5 rounded-lg border text-[11px] font-bold transition ${state.shuffleOptions ? 'bg-amber-100 border-amber-400 text-amber-950' : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'}">
                                                預設：${state.shuffleOptions ? '隨機' : '固定'}
                                            </button>
                                        </div>
                                    `;
                                })()}
                            </div>
                        ` : ''}

                        <div class="pt-1">
                            <button onclick="toggleEditorHubModal(true)" class="w-full py-2.5 px-3 bg-[#1e3a5f] hover:bg-[#2563eb] text-white font-black rounded-xl text-xs shadow transition">🛠️ 資料與題庫編輯</button>
                        </div>

                        ${state.gamePhase !== 'LOBBY' ? `
                            <div>
                                <button onclick="backToRulesLobby()" class="w-full py-2 btn-secondary rounded-xl text-xs">↩ 返回規則待命</button>
                            </div>
                        ` : ''}
                    </div>
                `}
            </div>

            <div class="glass-card border-2 border-amber-400 rounded-2xl overflow-hidden shadow-md">
                <div class="bg-amber-500 text-gray-950 px-4 py-2 text-xs font-black flex justify-between items-center gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span>⭐ 加分題遊戲（現場驗算猜哪一桌）</span>
                        <span class="px-2 py-0.5 bg-white/80 text-amber-950 rounded text-[11px]">
                            ${isBonusRulesView ? '規則說明中' : isBonusRound ? `加分第 ${safeQIdx + 1}/${bonusList.length} 題（${bonusModeLabel}）` : `共 ${bonusList.length} 題`}
                        </span>
                    </div>
                    <button
                        type="button"
                        onclick="toggleConsoleCardCollapse('bonus')"
                        title="${c.bonus ? '展開內容' : '留標題收合'}"
                        class="w-6 h-6 rounded-full border border-amber-900/40 bg-white/40 hover:bg-white/70 text-gray-950 font-black text-xs leading-none flex items-center justify-center transition shrink-0"
                    >${c.bonus ? '+' : '−'}</button>
                </div>
                ${c.bonus ? '' : `
                    <div class="p-3.5 bg-amber-50/70 space-y-2.5">
                        <div class="grid grid-cols-2 gap-2">
                            <button onclick="startBonusGame()" class="py-2.5 px-3 bg-amber-500 hover:bg-amber-600 text-gray-950 font-black rounded-xl text-xs shadow transition">
                                ${isBonusRound ? '⭐ 顯示加分題規則' : '⭐ 啟動加分題遊戲'}
                            </button>
                            <button onclick="toggleBonusEditModal(true)" class="py-2.5 px-3 btn-secondary rounded-xl text-xs">
                                🏅 編輯加分題庫
                            </button>
                        </div>

                        ${isBonusRound ? `
                            <div class="p-2.5 bg-white rounded-xl border border-amber-300 text-xs space-y-2">
                                <div class="flex justify-between items-center font-black text-amber-900">
                                    <span>本題已投票：${voteCount} / ${playerCount} 人</span>
                                    <span class="text-red-600">猜中 +${currentBonusPoints} 分</span>
                                </div>
                                ${isBonusRulesView ? `
                                    <div class="grid grid-cols-2 gap-2">
                                        <button onclick="bonusAction('ENTER_QUESTIONS')" class="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs shadow transition">▶️ 進入加分題目</button>
                                        <button onclick="bonusAction('START_VOTE')" class="py-2.5 bg-[#2563eb] hover:bg-blue-700 text-white font-black rounded-xl text-xs shadow transition">🗳️ 直接開放投票</button>
                                    </div>
                                ` : `
                                    <div class="space-y-2">
                                        <div class="grid grid-cols-2 gap-2">
                                            <button onclick="bonusAction('START_VOTE')" class="py-2.5 bg-[#2563eb] hover:bg-blue-700 text-white font-black rounded-xl text-xs shadow transition">🗳️ 1. 開放全場投票</button>
                                            <button onclick="bonusAction('CLOSE_VOTE')" class="py-2.5 bg-slate-700 hover:bg-slate-800 text-white font-black rounded-xl text-xs shadow transition">⏸ 2. 截止投票（開始驗算）</button>
                                        </div>

                                        <div class="p-2.5 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
                                            <div class="text-[11px] font-black text-amber-950">🎯 3. 現場驗算後，點選實際勝出桌（可複選並列）：</div>
                                            <div class="flex flex-wrap gap-1.5">
                                                ${(currentQ.mode === 'A' ? ['A', 'B', 'C', 'D'] : getGroupOptionsForBonusQ(currentQ)).map(opt => {
                                                    const selected = Array.isArray(state.pendingBonusWinners) && state.pendingBonusWinners.includes(opt);
                                                    return `
                                                        <button
                                                            type="button"
                                                            onclick='togglePendingBonusWinner(${JSON.stringify(opt)})'
                                                            class="px-2.5 py-1.5 rounded-lg border-2 text-xs font-black transition ${selected ? 'bg-red-600 border-red-700 text-white shadow' : 'bg-white border-amber-300 text-gray-800 hover:border-red-400'}"
                                                        >${selected ? '✓ ' : ''}${escapeHtml(opt)}</button>
                                                    `;
                                                }).join('')}
                                            </div>
                                            <button onclick="revealAndScoreBonus()" class="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl text-xs shadow transition">
                                                🎉 4. 公布結果並幫猜中者 +${currentBonusPoints} 分
                                            </button>
                                        </div>
                                    </div>
                                `}
                                <button onclick="if(confirm('確定要重置加分題票數嗎？')) bonusAction('RESET_VOTE')" class="w-full py-2 btn-secondary rounded-xl text-xs">🔄 重置票數</button>
                                <button onclick="returnToRegularGame()" class="w-full py-2 btn-secondary rounded-xl text-xs">↩ 切回正規題目</button>
                            </div>
                        ` : ''}
                    </div>
                `}
            </div>

            <div class="glass-card border-2 border-indigo-400 rounded-2xl overflow-hidden shadow-md">
                <div class="bg-indigo-600 text-white px-4 py-2 text-xs font-black flex justify-between items-center gap-2">
                    <span class="min-w-0 truncate">🎵 音樂猜歌模式</span>
                    <button
                        type="button"
                        onclick="toggleConsoleCardCollapse('music')"
                        title="${c.music ? '展開內容' : '留標題收合'}"
                        class="w-6 h-6 rounded-full border border-indigo-200/60 bg-white/20 hover:bg-white/40 text-white font-black text-xs leading-none flex items-center justify-center transition shrink-0"
                    >${c.music ? '+' : '−'}</button>
                </div>
                ${c.music ? '' : `
                    <div class="p-3.5 bg-indigo-50/70 space-y-2.5">
                        <div class="grid grid-cols-2 gap-2">
                            <button onclick="startMusicMode()" class="py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs shadow transition">
                                🎵 啟動音樂投票
                            </button>
                            <button onclick="toggleMusicEditModal(true)" class="py-2.5 px-3 btn-secondary rounded-xl text-xs">
                                🎼 編輯音樂題庫
                            </button>
                        </div>
                        ${state.gamePhase === 'MUSIC' ? `
                            <div class="p-2.5 bg-white rounded-xl border border-indigo-200 space-y-2">
                                ${state.status === 'MUSIC_VOTE' ? `
                                    <div class="text-xs font-bold text-slate-600">投票中（已投 ${Object.keys(state.musicVotes || {}).length} / ${playerCount} 人）</div>
                                    <div class="grid grid-cols-2 gap-2">
                                        <button onclick="musicAction('LOCK_AND_START')" class="py-2 bg-emerald-600 hover:bg-emerald-700 hover:shadow-md active:scale-[0.98] text-white font-black rounded-xl text-xs shadow transition cursor-pointer">✅ 鎖定最高票並開始</button>
                                        <button onclick="if(confirm('確定要重置本輪音樂投票票數嗎？')) musicAction('RESET_VOTE')" class="py-2 btn-secondary rounded-xl text-xs">🔄 重置本輪票數</button>
                                    </div>
                                    <button onclick="if(confirm('確定要清空所有「已玩過」的歌曲紀錄嗎？')) musicAction('RESET_PLAYED')" class="w-full py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold rounded-xl text-xs transition cursor-pointer">🧹 重置音樂已玩紀錄</button>
                                ` : `
                                    <div class="grid grid-cols-3 gap-2">
                                        <button onclick="sendMusicControl('PLAY', false)" class="py-2 bg-emerald-600 hover:bg-emerald-700 hover:shadow-md active:scale-[0.98] text-white font-black rounded-xl text-xs shadow transition cursor-pointer">▶ 播放</button>
                                        <button onclick="sendMusicControl('PAUSE')" class="py-2 bg-amber-500 hover:bg-amber-600 hover:shadow-md active:scale-[0.98] text-slate-900 font-black rounded-xl text-xs shadow transition cursor-pointer">⏸ 暫停</button>
                                        <button onclick="sendMusicControl('REPLAY', false)" class="py-2 bg-slate-700 hover:bg-slate-800 hover:shadow-md active:scale-[0.98] text-white font-black rounded-xl text-xs shadow transition cursor-pointer">↺ 重頭播</button>
                                    </div>
                                    <div class="grid grid-cols-2 gap-2">
                                        <button onclick="musicAction('READY')" class="py-2 bg-blue-600 hover:bg-blue-700 hover:shadow-md active:scale-[0.98] text-white font-black rounded-xl text-xs shadow transition cursor-pointer">準備搶答</button>
                                        <button onclick="musicAction('GO')" class="py-2 bg-red-600 hover:bg-red-700 hover:shadow-md active:scale-[0.98] text-white font-black rounded-xl text-xs shadow transition cursor-pointer">開放搶答</button>
                                    </div>
                                    <div class="grid grid-cols-2 gap-2">
                                        <button onclick="toggleRevealAnswer()" class="py-2 ${state.answerRevealed ? 'bg-slate-600 hover:bg-slate-700' : 'bg-purple-600 hover:bg-purple-700'} hover:shadow-md active:scale-[0.98] text-white font-black rounded-xl text-xs shadow transition cursor-pointer">${state.answerRevealed ? '🙈 隱藏答案' : '👁 公布答案'}</button>
                                        <button onclick="sendMusicControl('PLAY', true)" class="py-2 bg-indigo-700 hover:bg-indigo-800 hover:shadow-md active:scale-[0.98] text-white font-black rounded-xl text-xs shadow transition cursor-pointer">🎶 完整播放音樂</button>
                                    </div>
                                    <div class="grid grid-cols-3 gap-2">
                                        <button onclick="musicAction('PREV')" class="py-1.5 btn-secondary rounded-xl text-xs">⬅ 上一首</button>
                                        <button onclick="musicAction('NEXT')" class="py-1.5 btn-secondary rounded-xl text-xs">下一題投票 ➡</button>
                                        <button onclick="if(confirm('確定要清空本輪票數並重新投票嗎？')) musicAction('RESET_VOTE')" class="py-1.5 btn-secondary rounded-xl text-xs">重新投票</button>
                                    </div>
                                    <button onclick="if(confirm('確定要清空所有「已玩過」的歌曲紀錄嗎？')) musicAction('RESET_PLAYED')" class="w-full py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold rounded-xl text-xs transition cursor-pointer">🧹 重置音樂已玩紀錄</button>
                                `}
                                <button onclick="returnToRegularGame()" class="w-full py-2 btn-secondary rounded-xl text-xs">↩ 切回正規題目</button>
                            </div>
                        ` : ''}
                    </div>
                `}
            </div>

            <div class="glass-card border border-slate-300 rounded-2xl overflow-hidden shadow-md">
                <div class="bg-[#1e3a5f] text-white px-4 py-2 text-xs font-black flex justify-between items-center gap-2">
                    <div class="flex items-center gap-2">
                        <span>👥 在線人員管理</span>
                        <span class="px-2 py-0.5 bg-[#2563eb] rounded text-[11px]">${playerCount} 人在線</span>
                    </div>
                    ${cardCollapseBtn('online')}
                </div>
                ${c.online ? '' : `
                    <div class="p-3 space-y-2 max-h-[200px] overflow-y-auto">
                        ${renderOnlineItems(playersEntries, buzzMap, votesObj)}
                    </div>
                `}
            </div>

            <div class="glass-card border border-slate-300 rounded-2xl overflow-hidden shadow-md">
                <div class="bg-[#1e3a5f] text-white px-4 py-2 text-xs font-black flex justify-between items-center gap-2">
                    <span>⚙️ 音效、重置與連結</span>
                    ${cardCollapseBtn('system')}
                </div>
                ${c.system ? '' : `
                    <div class="p-4 space-y-3">
                        <div class="p-3 bg-blue-50/60 border border-blue-200 rounded-xl space-y-2.5">
                            <div class="flex justify-between items-center gap-2 flex-wrap">
                                <span class="text-xs font-black text-[#1e3a5f]">🖥️ 表單縮放比例（僅表單與字級，不含底圖）</span>
                                <div class="inline-flex items-center bg-white border border-slate-300 rounded-xl overflow-hidden shadow-sm">
                                    <button
                                        type="button"
                                        onclick="stepZoom(-1)"
                                        ${zoomScale <= MIN_ZOOM_SCALE ? 'disabled' : ''}
                                        title="縮小表單比例"
                                        class="w-8 h-7 flex items-center justify-center font-black text-sm text-[#1e3a5f] hover:bg-blue-50 disabled:opacity-40 transition"
                                    >−</button>
                                    <button
                                        type="button"
                                        onclick="resetZoom()"
                                        title="點擊還原 100%"
                                        class="px-2.5 h-7 border-x border-slate-200 font-mono font-black text-xs text-gray-900 hover:bg-slate-50 transition"
                                    >${zoomPct}%</button>
                                    <button
                                        type="button"
                                        onclick="stepZoom(1)"
                                        ${zoomScale >= MAX_ZOOM_SCALE ? 'disabled' : ''}
                                        title="放大表單比例"
                                        class="w-8 h-7 flex items-center justify-center font-black text-sm text-[#1e3a5f] hover:bg-blue-50 disabled:opacity-40 transition"
                                    >+</button>
                                </div>
                            </div>

                            <div class="flex justify-between items-center gap-2 flex-wrap pt-1 border-t border-blue-200/70">
                                <span class="text-xs font-black text-[#1e3a5f]">🖥️ 題目／規則縮放與區塊隱藏</span>
                                <div class="flex items-center gap-1.5">
                                    <button type="button" onclick="toggleQuestionEnlarged()" class="px-2.5 py-1 bg-white hover:bg-blue-100 text-[#1e3a5f] border border-blue-300 rounded-lg text-[11px] font-black transition">${isEnlarged ? '🔎 還原大小' : '🔍 放大題目／規則區'}</button>
                                    <button type="button" onclick="showAllSections()" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-black transition">全部顯示</button>
                                </div>
                            </div>

                            <div class="grid grid-cols-2 gap-2">
                                <button type="button" onclick="toggleSectionVisibility('question')" class="py-2 px-2 rounded-xl border-2 text-xs font-black transition ${hiddenSecs.question ? 'bg-slate-200 border-slate-400 text-slate-600' : 'bg-white border-[#2563eb] text-[#1e3a5f] hover:bg-blue-50'}">
                                    ${hiddenSecs.question ? '🙈 已隱藏：題目區' : '👁️ 顯示中：題目區'}
                                </button>
                                <button type="button" onclick="toggleSectionVisibility('totalRank')" class="py-2 px-2 rounded-xl border-2 text-xs font-black transition ${hiddenSecs.totalRank ? 'bg-slate-200 border-slate-400 text-slate-600' : 'bg-white border-[#2563eb] text-[#1e3a5f] hover:bg-blue-50'}">
                                    ${hiddenSecs.totalRank ? '🙈 已隱藏：累積排行區' : '👁️ 顯示中：累積排行區'}
                                </button>
                                <button type="button" onclick="toggleSectionVisibility('players')" class="py-2 px-2 rounded-xl border-2 text-xs font-black transition ${hiddenSecs.players ? 'bg-slate-200 border-slate-400 text-slate-600' : 'bg-white border-[#2563eb] text-[#1e3a5f] hover:bg-blue-50'}">
                                    ${hiddenSecs.players ? '🙈 已隱藏：參賽人員名單區' : '👁️ 顯示中：參賽人員名單區'}
                                </button>
                                <button type="button" onclick="toggleSectionVisibility('roundRank')" class="py-2 px-2 rounded-xl border-2 text-xs font-black transition ${hiddenSecs.roundRank ? 'bg-slate-200 border-slate-400 text-slate-600' : 'bg-white border-[#2563eb] text-[#1e3a5f] hover:bg-blue-50'}">
                                    ${hiddenSecs.roundRank ? '🙈 已隱藏：本題排行區' : '👁️ 顯示中：本題排行區'}
                                </button>
                            </div>
                        </div>

                        <div class="grid grid-cols-2 gap-2">
                            ${(() => {
                                const activeVer = state.displayVersion === 2 ? 2 : 1;
                                const isV1Selected = activeVer === 1;
                                const isV2Selected = activeVer === 2;
                                const isV1Open = Boolean(state.showAwardsOnHost && isV1Selected);
                                const isV2Open = Boolean(state.showAwardsOnHost && isV2Selected);
                                return `
                                    <div class="flex items-stretch rounded-xl border-2 overflow-hidden ${isV1Open ? 'border-[#1e3a5f] ring-2 ring-blue-300' : isV1Selected ? 'border-[#2563eb]' : 'border-slate-300'}">
                                        <label title="勾選頒獎／預設使用獎項 (V1)" class="px-2.5 flex items-center justify-center bg-slate-50 hover:bg-blue-50 border-r border-slate-200 cursor-pointer select-none">
                                            <input type="checkbox" ${isV1Selected ? 'checked' : ''} onchange="selectAwardVersion(1)" class="w-4 h-4 accent-[#2563eb] cursor-pointer" />
                                        </label>
                                        <button type="button" onclick="setDisplayVersion(1)" class="flex-1 py-2 px-2.5 text-xs font-black transition ${isV1Open ? 'bg-[#2563eb] text-white' : 'bg-white text-gray-800 hover:bg-slate-50'}">
                                            ${isV1Open ? '✓ 顯示中・V1' : '獎項 (V1)'}
                                        </button>
                                    </div>
                                    <div class="flex items-stretch rounded-xl border-2 overflow-hidden ${isV2Open ? 'border-red-700 ring-2 ring-red-300' : isV2Selected ? 'border-red-600' : 'border-slate-300'}">
                                        <label title="勾選頒獎／預設使用獎項 (V2)" class="px-2.5 flex items-center justify-center bg-slate-50 hover:bg-red-50 border-r border-slate-200 cursor-pointer select-none">
                                            <input type="checkbox" ${isV2Selected ? 'checked' : ''} onchange="selectAwardVersion(2)" class="w-4 h-4 accent-red-600 cursor-pointer" />
                                        </label>
                                        <button type="button" onclick="setDisplayVersion(2)" class="flex-1 py-2 px-2.5 text-xs font-black transition ${isV2Open ? 'bg-red-600 text-white' : 'bg-white text-gray-800 hover:bg-slate-50'}">
                                            ${isV2Open ? '✓ 顯示中・V2' : '獎項 (V2)'}
                                        </button>
                                    </div>
                                `;
                            })()}
                        </div>

                        <div class="grid grid-cols-2 gap-2">
                            <button onclick="togglePasswordModal(true)" class="py-2 btn-secondary rounded-xl text-xs">🔐 修改控台密碼</button>
                            <button onclick="lockConsole()" class="py-2 btn-secondary rounded-xl text-xs text-red-600">🔒 鎖定控制台</button>
                        </div>

                        <div class="flex flex-wrap gap-2">
                            <button onclick="toggleSound()" class="w-full py-2 btn-secondary rounded-xl text-xs">${state.soundEnabled ? '🔊 控台音效開' : '🔇 控台音效關'}</button>
                            <button onclick="if(confirm('確定要清空所有在線人員名單嗎？此動作無法復原。')) clearPlayersList()" class="flex-1 py-2 btn-secondary rounded-xl text-xs text-red-600">🗑️ 清空在線名單</button>
                            <button onclick="if(confirm('確定要清空所有累積總積分嗎？此動作無法復原。')) clearTotalScores()" class="flex-1 py-2 btn-secondary rounded-xl text-xs text-red-600">🏆 清空累積總積分</button>
                    </div>
                    <div class="flex gap-2 mt-2">
                        <button onclick="restorePreviousScoresSnapshot()" class="flex-1 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold rounded-xl text-xs">⏪ 選擇版本還原積分</button>
                        <button onclick="backupCurrentScoresToCloud()" class="flex-1 py-2 bg-blue-100 hover:bg-blue-200 text-blue-900 font-bold rounded-xl text-xs">☁️ 手動備份積分</button>
                        <button onclick="exportScoreSnapshotsCsv()" class="flex-1 py-2 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold rounded-xl text-xs">📥 匯出 Excel (CSV)</button>
                        </div>

                        <div>
                            <label class="block text-[10px] font-bold text-gray-500 mb-1">獨立控制台連結（可複製給另一台筆電或平板開啟）：</label>
                            <input type="text" readonly value="${consoleUrl}" onclick="this.select();" class="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-[10px] text-gray-700 select-all cursor-pointer" />
                        </div>
                    </div>
                `}
            </div>
        </div>

        ${modalsHtml}
    `;
}

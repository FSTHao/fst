import { escapeHtml, withAssetVersion, maskOptionText, shouldRevealOptions, normalizeZoomScale, normalizeRoster, buildIdentityKey, state } from "./config-state.js";
import { getAwardForRank, getGroupOptionsForBonusQ } from "./firebase-sync.js";

function renderPlayerListItems(playersEntries, buzzMap, votesObj, hideMusicSpoiler = false) {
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
                            ? (b.isFouled ? `<span class="px-2 py-0.5 bg-red-100 text-red-700 rounded">${foulText}</span>` : (hideMusicSpoiler ? '<span class="px-2 py-0.5 bg-indigo-600 text-white rounded">已作答</span>' : `<span class="px-2 py-0.5 bg-[#2563eb] text-white rounded">已選 ${b.choice}</span>`))
                            : '<span class="px-2 py-0.5 bg-slate-100 text-slate-600 rounded">在線中</span>')
                    }
                    <button onclick="kickPlayer('${idKey}', '${escapeHtml(p.name || '')}')" title="移出在線名單" class="px-1.5 py-0.5 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded transition">踢除</button>
                </div>
            </div>
        `;
    }).join('');
}

export function renderHostAwardsOverlay(awardList) {
    const count = awardList.length;
    const isDense = count >= 8;
    const rowPad = isDense ? 'px-4 py-2' : 'px-5 py-2.5';
    const rowGap = isDense ? 'space-y-1.5' : 'space-y-2';
    const badgeCls = isDense ? 'px-3 py-1 text-xs md:text-sm min-w-[96px]' : 'px-3.5 py-1 text-sm min-w-[104px]';
    const nameCls = isDense ? 'text-base md:text-lg' : 'text-lg md:text-xl';

    return `
        <div class="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 md:p-5 z-50 overflow-hidden">
            <div class="bg-white border-4 border-amber-400 rounded-3xl overflow-hidden max-w-md w-full shadow-2xl relative flex flex-col max-h-[94vh]">
                <div class="bg-gradient-to-r from-[#1e3a5f] via-[#2563eb] to-red-600 text-white px-5 py-3 flex justify-between items-center shrink-0">
                    <div>
                        <div class="text-[10px] font-black tracking-widest text-amber-300 uppercase">PRIZE LINEUP・獎項一覽</div>
                        <h3 class="text-lg md:text-xl font-black leading-tight">🏅 本次尾牙頒獎獎項 <span class="text-xs font-bold text-amber-200 ml-1">（共 ${count} 項）</span></h3>
                    </div>
                    <button onclick="toggleHostAwardsDisplay(false)" title="關閉獎項看板" class="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white font-black text-sm flex items-center justify-center transition shrink-0">✕</button>
                </div>

                <div class="p-3.5 md:p-4 bg-gradient-to-b from-amber-50/70 to-white overflow-y-auto">
                    ${count === 0
                        ? '<div class="text-center py-10 text-gray-400 text-base font-bold bg-slate-50 rounded-2xl border border-dashed border-slate-300">目前尚未設定獎項</div>'
                        : `<div class="${rowGap}">
                            ${awardList.map(aw => {
                                const rankBadge = aw.rank === 1 ? '👑 第 1 名' : aw.rank === 2 ? '🥈 第 2 名' : aw.rank === 3 ? '🥉 第 3 名' : `第 ${aw.rank} 名`;
                                const isTop = aw.rank === 1;
                                const isTop3 = aw.rank <= 3;
                                return `
                                    <div class="${rowPad} rounded-2xl border-2 flex items-center justify-between gap-4 shadow-sm ${isTop ? 'bg-red-50 border-red-600' : isTop3 ? 'bg-amber-50/80 border-amber-500' : 'bg-white border-amber-300'}">
                                        <span class="${badgeCls} rounded-xl font-black text-center shrink-0 ${isTop ? 'bg-red-600 text-white shadow-sm' : isTop3 ? 'bg-[#1e3a5f] text-white' : 'bg-slate-700 text-white'}">${rankBadge}</span>
                                        <div class="flex-1 border-b-2 border-dotted ${isTop ? 'border-red-300' : 'border-amber-300'}"></div>
                                        <span class="${nameCls} font-black font-mono shrink-0 ${isTop ? 'text-red-600' : 'text-gray-900'}">🏅 ${escapeHtml(aw.name)}</span>
                                    </div>
                                `;
                            }).join('')}
                        </div>`
                    }
                </div>
            </div>
        </div>
    `;
}


function renderMusicHostSection({ currentQ, safeQIdx, musicList, isEnlarged = false }) {
    const isVote = state.status === 'MUSIC_VOTE';
    const votes = Object.values(state.musicVotes || {});
    const allM = Array.isArray(state.musicQuestions) ? state.musicQuestions : [];
    const enabledM = allM.filter(q => q && q.enabled !== false);
    const voteList = enabledM.length > 0 ? enabledM : allM;
    const counts = {};
    voteList.forEach(q => {
        const key = String(q.id || q.slot || '');
        counts[key] = 0;
    });
    votes.forEach(v => {
        const key = String((v && (v.slot || v.combo)) || '');
        if (key && counts[key] !== undefined) counts[key] += 1;
    });
    const playedSet = new Set([
            ...(Array.isArray(state.musicPlayedKeys) ? state.musicPlayedKeys : []),
            ...Object.keys((state.musicPlayedMap && typeof state.musicPlayedMap === 'object') ? state.musicPlayedMap : {}).filter(k => state.musicPlayedMap[k])
        ].map(k => String(k || '').trim()).filter(Boolean));
    const maxCount = Math.max(1, ...Object.values(counts));

    if (isVote) {
        return `
        <div class="glass-card border-2 border-indigo-500 rounded-2xl overflow-hidden shadow-md">
            <div class="bg-[#1e3a5f] text-white ${isEnlarged ? 'px-6 py-3.5' : 'px-5 py-2.5'} flex justify-between items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 bg-indigo-600 text-white rounded-md ${isEnlarged ? 'text-sm md:text-base' : 'text-xs'} font-black tracking-wide">🎵 猜歌大賽｜選出你最期待的歌曲</span>
                <span class="${isEnlarged ? 'text-sm md:text-base' : 'text-xs'} font-bold text-indigo-200">目前累計投票：${votes.length} 人・已玩過 ${playedSet.size} 首</span>
            </div>
            <div class="${isEnlarged ? 'p-6 md:p-8 space-y-5' : 'p-4 md:p-5 space-y-3'}">
                <h2 class="${isEnlarged ? 'text-xl md:text-2xl' : 'text-base md:text-lg'} font-black text-gray-900 leading-snug">請選出一首你認為最有機會猜中，或最期待聽到的歌曲。</h2>
                <div class="grid grid-cols-2 md:grid-cols-3 ${isEnlarged ? 'gap-4' : 'gap-2.5'}">
                    ${voteList.map(q => {
                        const key = String(q.id || q.slot || '');
                        const hintText = (q.hint && String(q.hint).trim()) ? String(q.hint).trim() : '神秘歌曲';
                        const isPlayed = playedSet.has(key);
                        const cnt = isPlayed ? 0 : (counts[key] || 0);
                        const pct = isPlayed ? 0 : Math.round((cnt / maxCount) * 100);
                        return `
                        <div class="${isEnlarged ? 'p-4' : 'p-3'} rounded-xl border flex flex-col gap-1.5 ${isPlayed ? 'bg-amber-50/90 border-amber-300 opacity-80' : 'bg-white border-slate-200'}">
                            <div class="flex justify-between items-start gap-2">
                                <div class="min-w-0">
                                    <span class="${isEnlarged ? 'text-base md:text-lg' : 'text-xs md:text-sm'} font-black leading-snug break-words ${isPlayed ? 'text-amber-800 line-through' : 'text-slate-900'}">${escapeHtml(hintText)}</span>
                                    ${isPlayed ? '<span class="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px] font-black align-middle">已玩過</span>' : ''}
                                </div>
                                <span class="${isEnlarged ? 'text-lg md:text-xl' : 'text-sm'} font-black shrink-0 ${isPlayed ? 'text-amber-700' : 'text-indigo-600'}">${isPlayed ? '—' : `${cnt} 票`}</span>
                            </div>
                            <div class="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                                <div class="h-full transition-all duration-300 ${isPlayed ? 'bg-amber-400' : 'bg-indigo-500'}" style="width:${pct}%"></div>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>
        </div>`;
    }

    const safeMusicQ = currentQ || { question: '尚未設定音樂題目', options: {} };
    const useFull = Boolean(state.musicControl && state.musicControl.useFull);
    const activeSrc = useFull ? (safeMusicQ.fullAudioUrl || safeMusicQ.audioUrl || '') : (safeMusicQ.audioUrl || '');
    const dirLabel = (safeMusicQ.hint && String(safeMusicQ.hint).trim())
        ? String(safeMusicQ.hint).trim()
        : '全部音樂題';

    return `
    <div class="glass-card border-2 border-indigo-500 rounded-2xl overflow-hidden shadow-md">
        <div class="bg-[#1e3a5f] text-white ${isEnlarged ? 'px-6 py-3.5' : 'px-5 py-2.5'} flex justify-between items-center gap-2 flex-wrap">
            <span class="px-2.5 py-0.5 bg-indigo-600 text-white rounded-md ${isEnlarged ? 'text-sm md:text-base' : 'text-xs'} font-black tracking-wide">🎵 音樂猜歌・${dirLabel}</span>
            <span class="${isEnlarged ? 'text-sm md:text-base' : 'text-xs'} font-bold text-indigo-200">第 ${safeQIdx + 1} / ${Math.max(1, musicList.length)} 題</span>
        </div>
        <div class="${isEnlarged ? 'p-6 md:p-8 space-y-5' : 'p-4 md:p-5 space-y-3'}">
            <h2 class="${isEnlarged ? 'text-2xl md:text-4xl' : 'text-lg md:text-xl'} font-black text-gray-900 leading-snug">${escapeHtml(safeMusicQ.question || '')}</h2>
            <div class="${isEnlarged ? 'p-4' : 'p-3'} rounded-xl bg-indigo-50 border border-indigo-200">
                <div class="text-xs font-black text-indigo-700 mb-1.5">${useFull ? '🎶 完整版音樂播放中' : '🎧 題目剪輯播放區（由控制台遠端控制播放／暫停）'}</div>
                <audio id="host-music-player" controls preload="metadata" ${activeSrc ? `src="${escapeHtml(activeSrc)}"` : ''} data-nonce="${(state.musicControl && state.musicControl.nonce) || 0}" data-action="${(state.musicControl && state.musicControl.action) || 'PAUSE'}" class="w-full h-10"></audio>
                ${!activeSrc ? '<div class="text-xs text-amber-700 font-bold mt-1.5">⚠️ 本題尚未設定音檔網址，請至控制台「編輯音樂題庫」填入。</div>' : ''}
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 ${isEnlarged ? 'gap-3.5' : 'gap-2.5'}">
                ${['A','B','C','D'].map(k => {
                    const isAns = state.answerRevealed && safeMusicQ.correctOption === k;
                    const cls = isAns
                        ? 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-200'
                        : 'bg-white text-slate-800 border-slate-200';
                    return `
                    <div class="${isEnlarged ? 'p-4 text-lg' : 'px-3.5 py-2.5 text-sm'} rounded-xl border ${cls} font-black flex items-center gap-2.5">
                        <span class="${isEnlarged ? 'w-8 h-8 text-base' : 'w-6 h-6 text-xs'} rounded-full flex items-center justify-center shrink-0 ${isAns ? 'bg-white text-emerald-700' : 'bg-[#1e3a5f] text-white'}">${k}</span>
                        <span class="truncate">${escapeHtml((safeMusicQ.options && safeMusicQ.options[k]) || '')}</span>
                    </div>`;
                }).join('')}
            </div>
        </div>
    </div>`;
}

export function renderHostView({
    svgLogoHTML,
    playersEntries,
    playerCount,
    isTestRound,
    isBonusRound,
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
    buzzMap,
    votesObj,
    voteCount,
    modalsHtml
}) {
    const isLobby = state.gamePhase === 'LOBBY';
    const isEnded = state.gamePhase === 'ENDED';
    const isMusicRound = state.gamePhase === 'MUSIC';
    const hasRevealImagesQ = Boolean(currentQ && currentQ.optionRevealImages && Object.values(currentQ.optionRevealImages).some(v => v && String(v).trim()));
    const hideMusicSpoiler = ((isMusicRound && state.status !== 'MUSIC_VOTE') || (state.gamePhase === 'PLAYING' && hasRevealImagesQ)) && !state.answerRevealed;
    const answeredCount = Object.values(buzzMap || {}).filter(b => b && !b.isFouled).length;
    const zoomScale = normalizeZoomScale(state.formZoomScale);
    const scaleStyle = `transform: scale(${zoomScale}); transform-origin: top center; font-size: ${zoomScale}em;`;
    const activeTotalCount = isTestRound ? testList.length : regList.length;

    const stageInnerHtml = isBonusRound ? `
        <div class="bg-amber-600 text-white px-5 py-2.5 flex justify-between items-center gap-2 flex-wrap">
            <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 bg-amber-300 text-gray-950 rounded-md text-xs font-black tracking-wide">
                    ⭐ 加分題 ${safeQIdx + 1} / ${bonusList.length}（${bonusModeLabel}）
                </span>
                <span class="px-2.5 py-0.5 bg-red-600 text-white rounded-md text-xs font-black">+${currentBonusPoints} 分</span>
            </div>
            <span class="text-xs font-black tracking-wide">
                ${state.status === 'VOTING' ? `🗳️ 全場投票中（已投 ${voteCount} / ${playerCount} 人）` : state.status === 'CLOSED' ? '⏸ 已截止投票（現場驗算中）' : state.status === 'REVEALED' ? '🎉 已截止並揭曉得票結果！' : '⏸ 等待控台按「開放投票」'}
            </span>
        </div>

        <div class="${isEnlarged ? 'p-6 md:p-8 space-y-5' : 'p-4 md:p-5 space-y-3'}">
            <h2 class="${isEnlarged ? 'text-2xl md:text-4xl' : 'text-xl md:text-2xl'} font-black text-gray-900 leading-snug">${escapeHtml(currentQ.question)}</h2>

            ${state.status === 'REVEALED' && state.bonusRevealedResult ? `
                <div class="space-y-2.5 pt-1">
                    <div class="p-3 bg-red-50 border-2 border-red-600 rounded-2xl flex flex-wrap justify-between items-center gap-2">
                        <div>
                            <div class="text-[11px] font-black text-red-600">
                                ${state.bonusRevealedResult.targetMode === 'SPECIFIC' ? '🏆 現場驗算勝出：' : '👑 全場最高票勝出：'}
                            </div>
                            <div class="text-lg font-black text-gray-900">
                                ${state.bonusRevealedResult.winningValues.length > 0
                                    ? state.bonusRevealedResult.winningValues.map(wv => {
                                        const found = (state.bonusRevealedResult.ranking || []).find(r => r.value === wv);
                                        return escapeHtml(found ? found.label : wv);
                                    }).join('、')
                                    : '無人投票'}
                            </div>
                        </div>
                        <span class="px-3 py-1 bg-red-600 text-white rounded-xl text-xs font-black">
                            共 ${(state.bonusRevealedResult.winners || []).length} 人獲得 +${state.bonusRevealedResult.bonusPoints} 分
                        </span>
                    </div>

                    <div class="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                        ${(state.bonusRevealedResult.ranking || []).filter(r => r.count > 0).map(item => {
                            const totalV = Math.max(1, state.bonusRevealedResult.totalVotes || 1);
                            const pct = Math.round((item.count / totalV) * 100);
                            const isWin = (state.bonusRevealedResult.winningValues || []).includes(item.value);
                            return `
                                <div class="p-2.5 rounded-xl border ${isWin ? 'bg-amber-50 border-amber-500 font-black' : 'bg-white border-slate-200 font-bold'} text-xs">
                                    <div class="flex justify-between items-center mb-1">
                                        <span>${isWin ? '👑 ' : ''}${escapeHtml(item.label)}</span>
                                        <span class="font-mono text-red-600">${item.count} 票 (${pct}%)</span>
                                    </div>
                                    <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div class="h-full ${isWin ? 'bg-red-600' : 'bg-[#2563eb]'}" style="width: ${pct}%"></div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            ` : `
                ${currentQ.mode === 'A' ? `
                    <div class="grid grid-cols-1 sm:grid-cols-2 ${isEnlarged ? 'gap-4' : 'gap-2.5'} mt-2">
                        ${['A', 'B', 'C', 'D'].map(key => `
                            <div class="${isEnlarged ? 'p-4 text-base md:text-lg min-h-[76px]' : 'p-2.5 text-xs'} rounded-xl border-2 bg-white border-amber-200 text-gray-900 font-bold flex items-center gap-3 transition-all">
                                <span class="${isEnlarged ? 'w-8 h-8 text-base' : 'w-6 h-6 text-xs'} rounded-lg bg-amber-500 text-gray-950 flex items-center justify-center shrink-0 font-black">${key}</span>
                                <span class="${isEnlarged ? 'break-words' : 'truncate'}">${escapeHtml((currentQ.options && currentQ.options[key]) || '')}</span>
                            </div>
                        `).join('')}
                    </div>
                ` : currentQ.mode === 'B' ? `
                    <div class="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs text-amber-950 font-bold">
                        👥 本題為「全公司人員票選」：請使用手機在全公司名單中選出你預測的對象！目前已有 <span class="text-red-600 font-black text-sm">${voteCount}</span> 人完成投票。
                    </div>
                ` : `
                    <div class="flex flex-wrap gap-2 pt-1">
                        ${getGroupOptionsForBonusQ(currentQ).map(grp => `
                            <span class="${isEnlarged ? 'px-4 py-2.5 text-base' : 'px-3 py-1.5 text-xs'} bg-white border-2 border-amber-300 rounded-xl font-black text-[#1e3a5f]">🪑 ${escapeHtml(grp)}</span>
                        `).join('')}
                    </div>
                `}
            `}
        </div>
    ` : `
        <div class="${isTestRound ? 'bg-teal-700' : 'bg-[#1e3a5f]'} text-white px-5 py-2.5 flex justify-between items-center gap-2 flex-wrap">
            <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 ${isTestRound ? 'bg-teal-500' : 'bg-[#2563eb]'} text-white rounded-md text-xs font-black tracking-wide">
                    ${isTestRound ? `🧪 測試題 ${safeQIdx + 1} / ${activeTotalCount} 題` : `第 ${safeQIdx + 1} / ${activeTotalCount} 題`}
                </span>
            </div>
            <span class="text-xs font-black tracking-wide ${state.status === 'GO' ? 'text-red-200 animate-pulse' : state.status === 'READY' ? 'text-blue-200' : 'text-slate-200'}">
                ${state.status === 'GO'
                    ? '🔴 請用手機快速作答！'
                    : state.status === 'READY'
                        ? '🔒 預告準備中，請勿偷按'
                        : '⏸ 選項打碼中，等待控台按準備'}
            </span>
        </div>

        <div class="${isEnlarged ? 'p-6 md:p-8' : 'p-4 md:p-5'}">
            <h2 class="${isEnlarged ? 'text-2xl md:text-4xl mb-5' : 'text-xl md:text-2xl mb-3'} font-black text-gray-900 leading-snug">${escapeHtml(currentQ.question)}</h2>

            ${currentQ.imageUrl ? `
                <div class="mb-3 rounded-xl overflow-hidden border border-gray-200 bg-white flex justify-center p-2">
                    <img src="${escapeHtml(withAssetVersion(currentQ.imageUrl))}" alt="題目圖片" class="${isEnlarged ? 'max-h-64' : 'max-h-44'} object-contain rounded-lg" />
                </div>
            ` : ''}

            ${currentQ.audioUrl ? `
                <div class="mb-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3">
                    <span class="text-xs font-black text-[#1e3a5f] shrink-0">🎵 題目音檔：</span>
                    <audio controls src="${escapeHtml(currentQ.audioUrl)}" class="w-full h-8"></audio>
                </div>
            ` : ''}

            <div class="grid grid-cols-1 sm:grid-cols-2 ${isEnlarged ? 'gap-4 mt-4' : 'gap-2.5 mt-3'}">
                ${['A', 'B', 'C', 'D'].map(key => {
                    const opts = currentQ.options || {};
                    const optImgs = currentQ.optionImages || {};
                    const optRevealImgs = currentQ.optionRevealImages || {};
                    const rawText = opts[key] || '';
                    const optionsRevealed = shouldRevealOptions(state.status);
                    const isAnswerRevealed = Boolean(state.answerRevealed);
                    const showAns = (isAnswerRevealed && currentQ.correctOption === key);

                    const maskImg = optImgs[key] || '';
                    const revealImg = optRevealImgs[key] || maskImg;
                    const displayImg = isAnswerRevealed ? revealImg : maskImg;
                    const hasImg = Boolean(maskImg || revealImg);

                    const displayText = (optionsRevealed || showAns) ? rawText : maskOptionText(rawText);

                    return `
                        <div class="${isEnlarged ? 'p-4 text-base md:text-lg min-h-[76px]' : 'p-2.5 text-xs'} rounded-xl border-2 flex flex-col gap-2 transition-all ${showAns ? 'bg-red-600 border-red-700 text-white font-black shadow-md' : optionsRevealed ? 'bg-white border-slate-200 text-gray-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-400 font-black tracking-widest'}">
                            ${(hasImg && (optionsRevealed || isAnswerRevealed)) ? `
                                <div class="w-full flex justify-center bg-slate-100/80 rounded-lg overflow-hidden p-1">
                                    <img src="${escapeHtml(withAssetVersion(displayImg))}" alt="選項 ${key}" class="${isEnlarged ? 'max-h-48' : 'max-h-32'} object-contain rounded transition-all duration-500 ${isAnswerRevealed ? 'option-reveal-anim' : ''}" />
                                </div>
                            ` : ''}
                            <div class="flex items-center gap-3">
                                <span class="${isEnlarged ? 'w-8 h-8 text-base' : 'w-6 h-6 text-xs'} rounded-lg flex items-center justify-center shrink-0 font-black ${showAns ? 'bg-white text-red-600' : optionsRevealed ? (isTestRound ? 'bg-teal-700 text-white' : 'bg-[#1e3a5f] text-white') : 'bg-slate-300 text-slate-700'}">${key}</span>
                                <span class="${isEnlarged ? 'break-words' : 'truncate'}">${escapeHtml(displayText)}</span>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    const playersCardHtml = !hiddenSecs.players ? `
        <div class="glass-card border border-slate-300 rounded-2xl overflow-hidden shadow-md">
            <div class="bg-[#1e3a5f] text-white px-4 py-2 flex justify-between items-center">
                <span class="text-xs font-black tracking-wide">👥 參賽人員名單</span>
                <span class="px-2 py-0.5 bg-[#2563eb] text-white rounded text-[11px] font-black">${playerCount} 人在線</span>
            </div>
            <div class="p-3 space-y-2 max-h-[200px] overflow-y-auto">
                ${renderPlayerListItems(playersEntries, buzzMap, votesObj, hideMusicSpoiler)}
            </div>
        </div>
    ` : '';

    const roundRankCardHtml = !hiddenSecs.roundRank ? `
        <div class="glass-card border border-slate-300 rounded-2xl overflow-hidden shadow-md">
            <div class="bg-[#1e3a5f] text-white px-4 py-2 flex justify-between items-center">
                <span class="text-xs font-black tracking-wide">
                    ${isBonusRound ? '🎉 本題猜中加分名單' : '⚡ 本題答對與速度排行'}
                </span>
                <span class="px-2 py-0.5 bg-red-600 text-white rounded text-[11px] font-black">
                    ${isBonusRound ? `${(state.bonusRevealedResult && state.bonusRevealedResult.winners ? state.bonusRevealedResult.winners.length : 0)} 人猜中` : hideMusicSpoiler ? `${answeredCount} 人已作答` : `${currentRoundSpeedRanking.length} 人答對`}
                </span>
            </div>
            <div class="p-3 space-y-2 max-h-[200px] overflow-y-auto">
                ${isBonusRound
                    ? (!(state.bonusRevealedResult && state.bonusRevealedResult.winners && state.bonusRevealedResult.winners.length > 0)
                        ? '<div class="text-center py-6 text-gray-400 text-xs font-bold">等待控台揭曉本題投票結果</div>'
                        : state.bonusRevealedResult.winners.map((w, idx) => `
                            <div class="p-2 rounded-xl border bg-amber-50/70 border-amber-300 flex justify-between items-center text-xs">
                                <div class="min-w-0 pr-2">
                                    <span class="font-mono font-black mr-1.5 text-red-600">#${idx+1}</span>
                                    <span class="font-black text-gray-900">${escapeHtml(w.name)}</span>
                                    <span class="text-[10px] text-gray-500 ml-1">(${escapeHtml(w.dept)})</span>
                                </div>
                                <span class="font-mono font-black text-red-600 shrink-0">+${w.points ?? w.bonusPoints ?? 0} 分</span>
                            </div>
                        `).join(''))
                    : hideMusicSpoiler
                        ? '<div class="text-center py-6 text-indigo-700 text-xs font-bold">⏳ 答案尚未公布，公布後將顯示答對與速度排行</div>'
                        : (currentRoundSpeedRanking.length === 0
                        ? '<div class="text-center py-6 text-gray-400 text-xs font-bold">本題尚無人答對</div>'
                        : currentRoundSpeedRanking.map((b, idx) => `
                            <div class="p-2 rounded-xl border flex justify-between items-center text-xs ${idx === 0 ? 'bg-blue-50/80 border-[#2563eb] shadow-sm' : 'bg-white border-slate-200'}">
                                <div class="min-w-0 pr-2">
                                    <span class="font-mono font-black mr-1.5 ${idx === 0 ? 'text-red-600' : 'text-[#2563eb]'}">${idx === 0 ? '⚡#1' : '#' + (idx+1)}</span>
                                    <span class="font-black text-gray-900">${escapeHtml(b.name)}</span>
                                    <span class="text-[10px] text-gray-500 ml-1">(${escapeHtml(b.dept)})</span>
                                </div>
                                <div class="text-right shrink-0">
                                    <span class="font-mono font-black text-[#2563eb] text-xs">${Number(b.time).toFixed(3)}s</span>
                                    <span class="block text-[9px] text-red-600 font-black">+${b.scoreEarned} 分</span>
                                </div>
                            </div>
                        `).join(''))
                }
            </div>
        </div>
    ` : '';

    const displayTotalRanking = hideMusicSpoiler
        ? totalRanking
            .map(s => {
                const b = buzzMap[s.identityKey];
                if (!b || b.isFouled) return s;
                const earned = Number(b.scoreEarned) || 0;
                const wasCorrect = Boolean(b.isCorrect);
                const buzzTime = Number(b.time) || 0;
                return {
                    ...s,
                    totalScore: s.totalScore - earned,
                    correctCount: Math.max(0, s.correctCount - (wasCorrect ? 1 : 0)),
                    totalTime: Math.max(0, s.totalTime - (wasCorrect ? buzzTime : 0))
                };
            })
            .filter(s => !(buzzMap[s.identityKey] && !buzzMap[s.identityKey].isFouled && s.totalScore === 0 && s.correctCount === 0))
            .sort((a, b) => {
                if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
                if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
                return a.totalTime - b.totalTime;
            })
        : totalRanking;

    const totalRankCardHtml = !hiddenSecs.totalRank ? `
        <div class="glass-card border border-slate-300 rounded-2xl overflow-hidden shadow-md">
            <div class="bg-[#1e3a5f] text-white px-4 py-2.5 flex justify-between items-center">
                <span class="text-xs font-black tracking-wide">🏆 累積排行區</span>
                <span class="text-[11px] font-bold bg-[#2563eb] px-2 py-0.5 rounded">${hideMusicSpoiler ? '揭曉後更新' : '跨場次累積'}</span>
            </div>
            <div class="p-3 space-y-2 max-h-[320px] overflow-y-auto">
                ${displayTotalRanking.length === 0
                    ? '<div class="text-center py-6 text-gray-400 text-xs font-bold">尚無作答積分紀錄</div>'
                    : displayTotalRanking.map((s, idx) => `
                        <div class="p-2 rounded-xl border flex justify-between items-center text-xs ${idx === 0 ? 'bg-red-50 border-red-400 shadow-sm' : 'bg-white border-slate-200'}">
                            <div class="min-w-0 pr-2">
                                <span class="font-mono font-black mr-1.5 ${idx === 0 ? 'text-red-600' : 'text-[#1e3a5f]'}">${idx === 0 ? '👑' : '#' + (idx+1)}</span>
                                <span class="font-black text-gray-900">${escapeHtml(s.name)}</span>
                                <span class="text-[10px] text-gray-500 ml-1">(${escapeHtml(s.dept)})</span>
                            </div>
                            <div class="text-right shrink-0">
                                <span class="font-mono font-black text-red-600 text-sm">${s.totalScore} 分</span>
                                <span class="block text-[9px] text-gray-500 font-bold">答對/猜中 ${s.correctCount} 題</span>
                            </div>
                        </div>
                    `).join('')
                }
            </div>
        </div>
    ` : '';

    const subCards = [playersCardHtml, roundRankCardHtml].filter(Boolean);
    const subGridClass = subCards.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2';
    const hasRightCol = !hiddenSecs.totalRank;
    const leftSpanClass = hasRightCol ? 'lg:col-span-8' : 'lg:col-span-12';

    return `
        <div style="${scaleStyle}">
            <header class="flex flex-col md:flex-row justify-between items-center gap-3 mb-4 pb-3 border-b-4 border-red-600 glass-card p-3.5 rounded-2xl shadow-md border border-gray-200">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="shrink-0">${svgLogoHTML}</div>
                    <div class="min-w-0">
                        <h1 class="text-base md:text-lg font-black text-[#1e3a5f] tracking-wide flex items-center gap-2 whitespace-nowrap">
                            <span>FISHION TRADING <span class="text-red-600 font-extrabold text-xs md:text-sm">| 尾牙即時互動搶答大賽</span></span>
                        </h1>
                        <p class="text-xs text-gray-600 flex items-center gap-3 mt-0.5 flex-wrap">
                            <span class="whitespace-nowrap"><span class="w-2 h-2 rounded-full bg-[#2563eb] inline-block animate-pulse"></span> 房號: <span class="text-[#1e3a5f] font-mono font-black">${state.roomCode}</span></span>
                            <span class="text-gray-300">|</span>
                            <span class="text-gray-900 font-bold whitespace-nowrap">👥 在線人數: ${playerCount} 人</span>
                            <span class="text-gray-300">|</span>
                            <span class="font-black whitespace-nowrap ${isEnded ? 'text-red-600' : isTestRound ? 'text-teal-700' : isBonusRound ? 'text-amber-600' : state.gamePhase === 'MUSIC' ? (state.status === 'GO' ? 'text-red-600' : state.status === 'READY' ? 'text-[#2563eb]' : 'text-indigo-700') : isLobby ? 'text-[#1e3a5f]' : state.status === 'GO' ? 'text-red-600' : state.status === 'READY' ? 'text-[#2563eb]' : 'text-gray-500'}">
                                ${isEnded ? '🏆 遊戲結束・頒獎典禮' : isTestRound ? '🧪 測試題模式' : isBonusRulesView ? '⭐ 加分題規則說明待命' : isBonusRound ? `⭐ 加分題投票（${bonusModeLabel}・+${currentBonusPoints}分）` : state.gamePhase === 'MUSIC' ? (state.status === 'MUSIC_VOTE' ? '🎵 音樂猜歌・類型投票中' : state.status === 'GO' ? '🎵 音樂猜歌・開放搶答中' : state.status === 'READY' ? '🎵 音樂猜歌・預告準備中' : '🎵 音樂猜歌模式') : isLobby ? '📜 遊戲規則待命' : state.status === 'GO' ? '🔴 開放搶答中' : state.status === 'READY' ? '🔒 預告準備中' : '⏸ 等待出題'}
                            </span>
                        </p>
                    </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0 flex-nowrap">
                    ${state.isHostFullscreen ? `
                        <button onclick="hostManualFullscreenAction(false)" class="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl text-xs shadow-sm transition whitespace-nowrap">✕ 退出全螢幕</button>
                    ` : ''}
                    <button onclick="openConsoleWindow()" class="px-2.5 py-1.5 bg-[#1e3a5f] hover:bg-[#2563eb] text-white font-black rounded-xl text-xs shadow-sm transition whitespace-nowrap">🎛️ 彈出獨立控制台</button>
                    <button onclick="setRole('player')" class="px-2.5 py-1.5 btn-secondary rounded-xl text-xs whitespace-nowrap">切換手機端</button>
                    <button onclick="toggleQR(true, 'player')" class="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl shadow-md text-xs md:text-sm transition whitespace-nowrap">📱 掃碼加入</button>
                </div>
            </header>

            ${isEnded ? `
                <main class="grid grid-cols-1 ${!hiddenSecs.players ? 'lg:grid-cols-12' : 'grid-cols-1'} gap-5 items-start">
                    <div class="${!hiddenSecs.players ? 'lg:col-span-8' : 'col-span-1'} glass-card border-2 border-red-600 rounded-3xl overflow-hidden shadow-2xl">
                        <div class="bg-gradient-to-r from-[#1e3a5f] via-[#2563eb] to-red-600 text-white px-6 py-4 flex justify-between items-center">
                            <div>
                                <div class="text-xs font-black tracking-widest text-blue-100 uppercase">AWARD CEREMONY・頒獎典禮</div>
                                <h2 class="text-2xl md:text-3xl font-black mt-0.5">🏆 累積總積分榜</h2>
                            </div>
                            <span class="px-3 py-1 bg-white text-red-600 rounded-full text-xs font-black shadow">共 ${(() => { const ex = new Set(normalizeRoster(state.roster).filter(e => e.excludeFromAwards).map(e => buildIdentityKey(e.name, e.dept, e.id))); return totalRanking.filter(p => { const k = p.identityKey || p.key || buildIdentityKey(p.name, p.dept, p.rosterId); const pl = (state.players && state.players[k]) || {}; return !String(k).startsWith('guest_') && !pl.isGuest && !pl.excludeFromAwards && !ex.has(k); }).length; })()} 位具領獎資格</span>
                        </div>

                        <div class="p-5 space-y-3 max-h-[540px] overflow-y-auto">
                            ${(() => {
                                const excludedKeys = new Set(
                                    normalizeRoster(state.roster)
                                        .filter(emp => emp.excludeFromAwards)
                                        .map(emp => buildIdentityKey(emp.name, emp.dept, emp.id))
                                );
                                const awardEligibleRanking = totalRanking.filter(p => {
                                    const k = p.identityKey || p.key || buildIdentityKey(p.name, p.dept, p.rosterId);
                                    const pl = (state.players && state.players[k]) || {};
                                    return !String(k).startsWith('guest_') && !pl.isGuest && !pl.excludeFromAwards && !excludedKeys.has(k);
                                });
                                return awardEligibleRanking.length === 0
                                    ? '<div class="text-center py-12 text-gray-400 text-sm font-bold">目前尚無具領獎資格的積分紀錄</div>'
                                    : awardEligibleRanking.map((s, idx) => {
                                    const rankNum = idx + 1;
                                    const awardName = getAwardForRank(rankNum);
                                    const rankLabel = rankNum === 1 ? '👑 第 1 名' : rankNum === 2 ? '🥈 第 2 名' : rankNum === 3 ? '🥉 第 3 名' : `第 ${rankNum} 名`;
                                    const hasAward = Boolean(awardName);
                                    return `
                                        <div class="p-3.5 rounded-2xl border-2 flex justify-between items-center gap-2 transition ${hasAward ? 'bg-red-50/90 border-red-600 shadow-md' : 'bg-white border-slate-200'}">
                                            <div class="flex items-center gap-2.5 min-w-0 flex-wrap">
                                                <span class="px-3 py-1 rounded-xl text-xs md:text-sm font-black shrink-0 ${rankNum === 1 ? 'bg-red-600 text-white' : hasAward ? 'bg-[#1e3a5f] text-white' : 'bg-slate-200 text-slate-700'}">${rankLabel}</span>
                                                ${hasAward ? `<span class="px-2.5 py-1 rounded-xl text-xs md:text-sm font-black bg-amber-400 text-gray-950 border border-amber-500 shadow-sm shrink-0">🏅 ${escapeHtml(awardName)}</span>` : ''}
                                                <div class="truncate">
                                                    <span class="text-base md:text-lg font-black text-gray-900">${escapeHtml(s.name)}</span>
                                                    <span class="text-xs text-gray-500 font-bold ml-1.5">(${escapeHtml(s.dept)})</span>
                                                </div>
                                            </div>
                                            <div class="text-right shrink-0 ml-2">
                                                <div class="text-xl md:text-2xl font-mono font-black text-red-600">${s.totalScore} <span class="text-xs">分</span></div>
                                                <div class="text-[11px] text-gray-600 font-bold">答對/猜中 ${s.correctCount} 題</div>
                                            </div>
                                        </div>
                                    `;
                                }).join('');
                            })()}
                        </div>
                    </div>

                    ${!hiddenSecs.players ? `
                        <div class="lg:col-span-4 glass-card border border-slate-300 rounded-2xl overflow-hidden shadow-md">
                            <div class="bg-[#1e3a5f] text-white px-4 py-2.5 flex justify-between items-center">
                                <span class="text-xs font-black tracking-wide">👥 參賽人員名單</span>
                                <span class="px-2 py-0.5 bg-[#2563eb] text-white rounded text-[11px] font-black">${playerCount} 人在線</span>
                            </div>
                            <div class="p-3 space-y-2 max-h-[360px] overflow-y-auto">
                                ${renderPlayerListItems(playersEntries, buzzMap, votesObj)}
                            </div>
                        </div>
                    ` : ''}
                </main>
            ` : `
                <main class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div class="${leftSpanClass} space-y-4">
                        ${hiddenSecs.question ? '' : isLobby ? `
                            <div class="glass-card border-2 ${isEnlarged ? 'border-[#2563eb]' : 'border-slate-300'} rounded-2xl overflow-hidden shadow-md">
                                <div class="bg-[#1e3a5f] text-white ${isEnlarged ? 'px-6 py-3.5' : 'px-5 py-2.5'} flex justify-between items-center gap-2 flex-wrap">
                                    <span class="px-2.5 py-0.5 bg-[#2563eb] text-white rounded-md ${isEnlarged ? 'text-sm md:text-base' : 'text-xs'} font-black tracking-wide">📜 系統遊戲規則</span>
                                    <span class="${isEnlarged ? 'text-sm md:text-base' : 'text-xs'} font-bold text-blue-200">等待控制台按「開始正規遊戲」</span>
                                </div>
                                <div class="${isEnlarged ? 'p-6 md:p-8 space-y-5' : 'p-4 md:p-5 space-y-2.5'}">
                                    <h2 class="${isEnlarged ? 'text-2xl md:text-4xl' : 'text-lg md:text-xl'} font-black text-gray-900 leading-snug">${escapeHtml(rules.title)}</h2>
                                    <div class="grid grid-cols-1 sm:grid-cols-2 ${isEnlarged ? 'gap-4 text-base md:text-lg' : 'gap-2.5 text-xs'}">
                                        <div class="${isEnlarged ? 'p-4' : 'p-3'} bg-white border border-slate-200 rounded-xl">
                                            <div class="font-black text-[#1e3a5f] mb-1">🎯 計分規則</div>
                                            <div class="text-gray-700 font-medium leading-relaxed">${escapeHtml(rules.scoringRule)}</div>
                                        </div>
                                        <div class="${isEnlarged ? 'p-4' : 'p-3'} bg-white border border-slate-200 rounded-xl">
                                            <div class="font-black text-red-600 mb-1">⚠️ 作答與投票規範</div>
                                            <div class="text-gray-700 font-medium leading-relaxed">${escapeHtml(rules.foulRule)}</div>
                                        </div>
                                        <div class="${isEnlarged ? 'p-4' : 'p-3'} bg-white border border-slate-200 rounded-xl">
                                            <div class="font-black text-[#2563eb] mb-1">🕹️ 進行與頒獎規則</div>
                                            <div class="text-gray-700 font-medium leading-relaxed">${escapeHtml(rules.flowRule)}</div>
                                        </div>
                                        <div class="${isEnlarged ? 'p-4' : 'p-3'} bg-white border border-slate-200 rounded-xl">
                                            <div class="font-black text-[#1e3a5f] mb-1">📌 參賽提醒</div>
                                            <div class="text-gray-700 font-medium leading-relaxed">${escapeHtml(rules.notes)}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ` : isBonusRulesView ? `
                            <div class="glass-card border-2 border-amber-500 rounded-2xl overflow-hidden shadow-md">
                                <div class="bg-amber-500 text-gray-950 ${isEnlarged ? 'px-6 py-3.5' : 'px-5 py-2.5'} flex justify-between items-center gap-2 flex-wrap">
                                    <span class="px-2.5 py-0.5 bg-white text-amber-950 rounded-md ${isEnlarged ? 'text-sm md:text-base' : 'text-xs'} font-black tracking-wide">⭐ 加分題規則說明（共 ${bonusList.length} 題）</span>
                                    <span class="${isEnlarged ? 'text-sm md:text-base' : 'text-xs'} font-black">等待主持人講解規則並開始出題</span>
                                </div>
                                <div class="${isEnlarged ? 'p-6 md:p-8 space-y-5' : 'p-4 md:p-5 space-y-3'}">
                                    <h2 class="${isEnlarged ? 'text-2xl md:text-4xl' : 'text-lg md:text-xl'} font-black text-amber-950 leading-snug">${escapeHtml(rules.bonusTitle)}</h2>
                                    <div class="grid grid-cols-1 ${isEnlarged ? 'gap-4 text-base md:text-lg' : 'gap-2.5 text-xs'}">
                                        <div class="${isEnlarged ? 'p-4' : 'p-3'} bg-amber-50/70 border border-amber-200 rounded-xl">
                                            <div class="font-black text-red-600 mb-1">🎯 得分與投票規則</div>
                                            <div class="text-gray-800 font-bold leading-relaxed">${escapeHtml(rules.bonusScoringRule)}</div>
                                        </div>
                                        <div class="grid grid-cols-1 sm:grid-cols-2 ${isEnlarged ? 'gap-4' : 'gap-2.5'}">
                                            <div class="${isEnlarged ? 'p-4' : 'p-3'} bg-white border border-amber-200 rounded-xl">
                                                <div class="font-black text-[#1e3a5f] mb-1">🗳️ 三種投票題型</div>
                                                <div class="text-gray-700 font-medium leading-relaxed">${escapeHtml(rules.bonusModeRule)}</div>
                                            </div>
                                            <div class="${isEnlarged ? 'p-4' : 'p-3'} bg-white border border-amber-200 rounded-xl">
                                                <div class="font-black text-amber-800 mb-1">📌 投票提醒</div>
                                                <div class="text-gray-700 font-medium leading-relaxed">${escapeHtml(rules.bonusNotes)}</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ` : isMusicRound ? renderMusicHostSection({ currentQ, safeQIdx, musicList, isEnlarged }) : `
                            <div class="glass-card border ${isBonusRound ? 'border-2 border-amber-500' : isTestRound ? 'border-2 border-teal-600' : 'border-slate-300'} rounded-2xl overflow-hidden shadow-md">
                                ${stageInnerHtml}
                            </div>
                        `}

                        ${subCards.length > 0 ? `
                            <div class="grid ${subGridClass} gap-4">
                                ${subCards.join('')}
                            </div>
                        ` : ''}
                    </div>

                    ${hasRightCol ? `
                        <div class="lg:col-span-4 flex flex-col justify-between min-h-[260px]">
                            ${totalRankCardHtml}
                            <div class="flex-1 pointer-events-none"></div>
                        </div>
                    ` : ''}
                </main>
            `}
        </div>

        ${state.showAwardsOnHost ? renderHostAwardsOverlay(awardList) : ''}
        ${modalsHtml}
    `;
}
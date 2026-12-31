import { escapeHtml, buildIdentityKey, isRoundOptionShuffleEnabled, state } from "./config-state.js";
import { getBonusCandidates } from "./firebase-sync.js";

function jsArg(val) {
    return JSON.stringify(String(val ?? '')).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function getShuffledOptionKeys(currentQ, identityKey, qIndex) {
    const keys = ['A', 'B', 'C', 'D'];
    const shuffleEnabled = isRoundOptionShuffleEnabled(state.gamePhase, qIndex);
    if (!shuffleEnabled || state.status === 'IDLE') {
        return keys;
    }

    const qSeed = (currentQ && (currentQ.id || currentQ.question)) ? String(currentQ.id || currentQ.question) : '';
    const seedRound = Number(state.optionShuffleSeed) || 0;
    const seedStr = `${identityKey || 'guest'}#${state.gamePhase}#${qIndex}#${qSeed}#${seedRound}`;
    let hash = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
        hash ^= seedStr.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }

    const nextRand = () => {
        hash += 0x6D2B79F5;
        let t = Math.imul(hash ^ (hash >>> 15), 1 | hash);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const shuffled = [...keys];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}


function renderMusicPlayerSection(ctx) {
    const { currentQ, safeQIdx } = (ctx || {});
    const myKey = (state.userProfile && state.userProfile.identityKey) ? String(state.userProfile.identityKey) : '';
    const myVote = (myKey && state.musicVotes && typeof state.musicVotes === 'object') ? state.musicVotes[myKey] : null;

    if (state.status === 'MUSIC_VOTE') {
        const allM = Array.isArray(state.musicQuestions) ? state.musicQuestions : [];
        const enabledM = allM.filter(q => q && q.enabled !== false);
        const voteList = enabledM.length > 0 ? enabledM : allM;
        const playedSet = new Set([
            ...(Array.isArray(state.musicPlayedKeys) ? state.musicPlayedKeys : []),
            ...Object.keys((state.musicPlayedMap && typeof state.musicPlayedMap === 'object') ? state.musicPlayedMap : {}).filter(k => state.musicPlayedMap[k])
        ].map(k => String(k || '').trim()).filter(Boolean));
        const hintById = {};
        voteList.forEach(q => {
            const qId = String(q.id || q.slot || '');
            if (qId) hintById[qId] = (q.hint && String(q.hint).trim()) ? String(q.hint).trim() : '神秘歌曲';
        });
        if (myVote) {
            const votedKey = String(myVote.slot || myVote.combo || '');
            const votedHint = myVote.hint || hintById[votedKey] || '神秘歌曲';
            return `
            <div class="p-6 bg-white rounded-3xl shadow-md text-center border-2 border-emerald-200">
                <div class="text-4xl mb-2">✅</div>
                <div class="text-xl font-black text-emerald-700">投票完成！</div>
                <div class="text-slate-600 font-bold mt-2">您選擇了：<span class="text-indigo-700 font-black">${escapeHtml(votedHint)}</span></div>
                <div class="text-xs text-slate-400 mt-3">請等待主持人鎖定最高票並開始播放音樂…</div>
            </div>`;
        }
        return `
        <div class="p-5 bg-white rounded-3xl shadow-md border-2 border-indigo-200 space-y-4">
            <div class="text-center space-y-1">
                <div class="text-lg font-black text-slate-900">猜歌大賽｜選出你最期待的歌曲</div>
                <div class="text-xs font-bold text-slate-500">請選出一首你認為最有機會猜中，或最期待聽到的歌曲（已玩過不可再投）。</div>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
                ${voteList.map(q => {
                    const qId = String(q.id || '').trim();
                    const qSlot = String(q.slot || '').trim();
                    const qKey = qId || qSlot;
                    const hintText = (q.hint && String(q.hint).trim()) ? String(q.hint).trim() : '神秘歌曲';
                    const isPlayed = qId ? playedSet.has(qId) : (qSlot ? playedSet.has(qSlot) : false);
                    if (isPlayed) {
                        return `
                        <div aria-disabled="true" class="min-h-[84px] py-4 px-3 rounded-2xl bg-amber-200/90 text-amber-900 border-2 border-amber-400 flex flex-col items-center justify-center gap-1 text-center select-none pointer-events-none opacity-85">
                            <span class="text-sm font-black leading-snug break-words line-through">${escapeHtml(hintText)}</span>
                            <span class="px-2 py-0.5 rounded-full bg-amber-700 text-white text-[10px] font-black">已玩過</span>
                        </div>`;
                    }
                    return `
                    <button type="button" onclick="this.blur(); submitMusicComboVote('${escapeHtml(qKey)}');" class="min-h-[84px] py-4 px-3 rounded-2xl bg-slate-900 text-white border border-slate-700 shadow flex items-center justify-center text-center focus:outline-none focus:ring-0 active:bg-slate-900">
                        <span class="text-sm font-black leading-snug break-words">${escapeHtml(hintText)}</span>
                    </button>`;
                }).join('')}
            </div>
        </div>`;
    }

    const safeMusicQ = currentQ || { question: '尚未設定音樂題目', options: {} };
    if (state.isFouled) {
        return `
        <div class="glass-card border-2 border-red-600 rounded-3xl p-8 text-center shadow-xl space-y-3">
            <div class="w-24 h-24 rounded-full bg-red-600 text-white flex items-center justify-center mx-auto"><span class="text-4xl font-black">✕</span></div>
            <div class="text-red-600 font-black text-xl">偷跑無效！</div>
            <p class="text-xs text-gray-600 font-bold">主持人尚未開放搶答，本題計 0 分</p>
        </div>`;
    }
    if (state.myChoice !== null) {
        if (!state.answerRevealed) {
            return `
            <div class="glass-card border-2 border-indigo-600 rounded-3xl p-7 text-center shadow-xl space-y-3">
                <div class="w-20 h-20 rounded-full bg-indigo-600 text-white flex items-center justify-center mx-auto shadow-md">
                    <span class="text-3xl font-black">${escapeHtml(state.myChoice)}</span>
                </div>
                <div class="text-gray-900 font-black text-lg">已送出選項 ${escapeHtml(state.myChoice)}！</div>
                <div class="text-sm font-mono font-black text-indigo-600">作答時間：${Number(state.myBuzzTime || 0).toFixed(3)} 秒</div>
                <div class="inline-block px-4 py-1.5 rounded-full text-xs font-black bg-indigo-100 text-indigo-800">
                    ⏳ 已鎖定答案，等待主持人公布結果…
                </div>
            </div>`;
        }
        const wrongText = safeMusicQ.correctOption
            ? `答錯了，本題 0 分（正解：${escapeHtml(safeMusicQ.correctOption)}）`
            : '答錯了，本題 0 分';
        return `
        <div class="glass-card border-2 ${state.myScoreEarned > 0 ? 'border-red-600' : 'border-indigo-600'} rounded-3xl p-7 text-center shadow-xl space-y-3">
            <div class="w-20 h-20 rounded-full ${state.myScoreEarned > 0 ? 'bg-red-600 text-white' : 'bg-indigo-600 text-white'} flex items-center justify-center mx-auto shadow-md">
                <span class="text-3xl font-black">${escapeHtml(state.myChoice)}</span>
            </div>
            <div class="text-gray-900 font-black text-lg">已送出選項 ${escapeHtml(state.myChoice)}！</div>
            <div class="text-sm font-mono font-black text-red-600">作答時間：${Number(state.myBuzzTime || 0).toFixed(3)} 秒</div>
            <div class="inline-block px-4 py-1.5 rounded-full text-xs font-black ${state.myScoreEarned > 0 ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-800'}">
                ${state.myScoreEarned > 0 ? `🎉 答對！獲得 +${state.myScoreEarned} 分` : wrongText}
            </div>
        </div>`;
    }

    const isMusicIdle = Boolean(state.answerRevealed) || (state.status !== 'READY' && state.status !== 'GO');
    const musicBtnCls = state.status === 'GO'
        ? 'border-red-500 bg-white active:bg-red-50 text-slate-900 shadow-md cursor-pointer'
        : state.status === 'READY'
            ? 'border-indigo-400 bg-indigo-50 text-indigo-900 cursor-pointer'
            : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed';

    return `
    <div class="p-4 bg-white rounded-3xl shadow-md border-2 border-indigo-200">
        <div class="flex items-center justify-between gap-2 mb-1.5">
            <div class="text-xs font-black text-indigo-600">🎵 音樂猜歌 第 ${(safeQIdx || 0) + 1} 題</div>
            <div class="text-xs font-black ${state.status === 'GO' ? 'text-red-600 animate-pulse' : state.status === 'READY' ? 'text-[#2563eb]' : 'text-gray-500'}">
                ${state.status === 'GO' ? '🔴 請快速作答！' : state.status === 'READY' ? '🔒 準備中，勿偷按' : '⏳ 等待開放搶答'}
            </div>
        </div>
        <div class="font-black text-slate-800 text-base mb-3">${escapeHtml(safeMusicQ.question || '')}</div>
        <div class="grid grid-cols-1 gap-2.5">
            ${['A','B','C','D'].map(k => `
                <button type="button" onclick="playerSelectOption('${k}')" ${isMusicIdle ? 'disabled' : ''} class="w-full py-4 px-4 rounded-2xl border-2 ${musicBtnCls} text-left font-black flex items-center gap-3 transition active:scale-95">
                    <span class="w-8 h-8 rounded-full ${state.status === 'GO' ? 'bg-red-600 text-white' : state.status === 'READY' ? 'bg-indigo-600 text-white' : 'bg-slate-300 text-slate-600'} flex items-center justify-center text-sm shrink-0">${k}</span>
                    <span class="break-words">${escapeHtml((safeMusicQ.options && safeMusicQ.options[k]) || '')}</span>
                </button>
            `).join('')}
        </div>
    </div>`;
}

export function renderPlayerView({
    svgLogoHTML,
    isBonusRound,
    isBonusRulesView,
    safeQIdx,
    currentQ,
    currentBonusPoints,
    bonusModeLabel,
    rules,
    votesObj
}) {
    const safeRoster = Array.isArray(state.roster) ? state.roster : [];
    const safeProfile = state.userProfile || { identityKey: '', name: '', dept: '', group: '' };

    if (!state.isJoined || !safeProfile.identityKey) {
        const deptOptions = Array.from(new Set(safeRoster.map(r => r.dept || '未填寫')));
        const deptEmployees = state.loginSelectedDept
            ? safeRoster.filter(r => (r.dept || '未填寫') === state.loginSelectedDept)
            : [];
        const selectedEmp = deptEmployees.find(r => r.id === state.loginSelectedEmpId) || null;
        const selectedEmpKey = selectedEmp ? buildIdentityKey(selectedEmp.name, selectedEmp.dept, selectedEmp.id) : '';
        const existingScore = (selectedEmpKey && state.scores && state.scores[selectedEmpKey])
            ? state.scores[selectedEmpKey].totalScore
            : 0;

        return `
            <div class="min-h-[75vh] flex items-center justify-center p-4">
                <div class="glass-card border-2 border-[#1e3a5f] rounded-3xl p-5 max-w-sm w-full shadow-2xl text-center relative">
                    <div class="absolute top-4 left-4 scale-75 origin-top-left">${svgLogoHTML}</div>
                    <h2 class="text-xl font-black text-[#1e3a5f] mb-1 mt-9">尾牙搶答大賽</h2>
                    <p class="text-[11px] text-gray-500 mb-4">房間代碼: <span class="text-red-600 font-black">${state.roomCode}</span></p>
                    ${/\bLine\//i.test(navigator.userAgent || '') ? `
                        <div class="mb-4 p-3 rounded-2xl bg-amber-50 border-2 border-amber-400 text-left space-y-2">
                            <div class="text-xs font-black text-amber-900 leading-snug">
                                ⚠️ 偵測到您正使用 LINE 內建瀏覽器
                            </div>
                            <p class="text-[11px] font-bold text-amber-800 leading-relaxed">
                                為避免音效受阻、搶答延遲或畫面被系統重置，建議改用手機內建的 <b>Safari</b> 或 <b>Chrome</b> 開啟。
                            </p>
                            <button type="button" onclick="copyCurrentPlayerUrl()" class="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs shadow transition cursor-pointer">
                                📋 一鍵複製網址（貼至瀏覽器開啟）
                            </button>
                            <div class="text-[10px] text-amber-700 font-bold text-center">
                                或點選右上角「⋯」→「以預設瀏覽器開啟」
                            </div>
                        </div>
                    ` : ''}

                    <div class="space-y-3 text-left">
                        <div>
                            <label class="block text-[11px] font-black text-[#1e3a5f] mb-1">1. 請選擇部門 / 據點</label>
                            <select onchange="handleLoginDeptChange(this.value)" class="w-full bg-white border-2 border-slate-300 focus:border-[#2563eb] rounded-xl px-3 py-2.5 text-xs font-black text-gray-900 outline-none">
                                <option value="">-- 請選擇部門 --</option>
                                ${deptOptions.map(d => `<option value="${escapeHtml(d)}" ${state.loginSelectedDept === d ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}
                            </select>
                        </div>

                        <div>
                            <label class="block text-[11px] font-black text-[#1e3a5f] mb-1">2. 請選擇姓名（僅顯示該部門人員）</label>
                            <select onchange="handleLoginEmpChange(this.value)" ${!state.loginSelectedDept ? 'disabled' : ''} class="w-full bg-white border-2 ${state.loginSelectedDept ? 'border-slate-300 focus:border-[#2563eb] text-gray-900' : 'border-slate-200 bg-gray-100 text-gray-400'} rounded-xl px-3 py-2.5 text-xs font-black outline-none">
                                <option value="">${state.loginSelectedDept ? `-- 請選擇 ${escapeHtml(state.loginSelectedDept)} 人員 --` : '-- 請先選擇上方部門 --'}</option>
                                ${deptEmployees.map(emp => `<option value="${escapeHtml(emp.id)}" ${state.loginSelectedEmpId === emp.id ? 'selected' : ''}>${escapeHtml(emp.name)}</option>`).join('')}
                            </select>
                        </div>

                        <div>
                            <label class="block text-[11px] font-black text-[#1e3a5f] mb-1">3. 桌號 / 組別（系統自動帶入）</label>
                            <div class="w-full bg-slate-100 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-black flex justify-between items-center gap-2">
                                <span class="min-w-0 truncate ${selectedEmp ? 'text-[#1e3a5f]' : 'text-gray-400'}">
                                    ${selectedEmp ? (selectedEmp.group ? `🪑 ${escapeHtml(selectedEmp.group)}` : '未設定桌號') : '選擇姓名後自動顯示'}
                                </span>
                                ${selectedEmp && existingScore > 0 ? `<span class="text-red-600 font-mono shrink-0">已累積 ${existingScore} 分</span>` : ''}
                            </div>
                        </div>

                        <button type="button" onclick="confirmDropdownLogin()" ${!selectedEmp ? 'disabled' : ''} class="w-full py-3 px-3 rounded-xl font-black text-sm shadow-lg transition break-words ${selectedEmp ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}">
                            ${selectedEmp ? `確認以【${escapeHtml(selectedEmp.name)}】進入現場` : '請完成部門與姓名選擇'}
                        </button>

                        <div class="mt-4 pt-3 border-t border-slate-200 text-left space-y-2.5">
                            <button
                                type="button"
                                onclick="openGuestLoginNotice()"
                                class="w-full py-2.5 px-3 rounded-xl border-2 border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 font-black text-xs transition cursor-pointer"
                            >
                                🎟️ 外部來賓登入（自行填寫公司與姓名・不計入獎項）
                            </button>

                            ${state.guestLoginExpanded ? `
                                <div class="p-3 rounded-2xl bg-amber-50/70 border border-amber-300 space-y-2">
                                    <div class="text-[11px] font-black text-amber-900">
                                        ⚠️ 防誤用提醒：公司同仁請勿使用此區，來賓登入可計分但排除領獎。
                                    </div>
                                    <div>
                                        <label class="block text-[11px] font-bold text-gray-700 mb-0.5">公司 / 單位</label>
                                        <input
                                            type="text"
                                            id="guest-company-input"
                                            value="${escapeHtml(state.guestCompany || '')}"
                                            oninput="updateGuestLoginField('company', this.value)"
                                            placeholder="例如：XX 合作廠商"
                                            class="w-full bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-gray-900 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label class="block text-[11px] font-bold text-gray-700 mb-0.5">來賓姓名</label>
                                        <input
                                            type="text"
                                            id="guest-name-input"
                                            value="${escapeHtml(state.guestName || '')}"
                                            oninput="updateGuestLoginField('name', this.value)"
                                            placeholder="請輸入您的姓名"
                                            class="w-full bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 text-xs font-black text-gray-900 outline-none"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onclick="confirmGuestLogin()"
                                        class="w-full py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#2563eb] text-white font-black text-xs shadow transition cursor-pointer"
                                    >
                                        確認以「來賓」身分進入現場
                                    </button>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    const idKey = safeProfile.identityKey;
    const myScoreObj = (state.scores && state.scores[idKey]) ? state.scores[idKey] : null;
    const myTotalScore = myScoreObj ? (myScoreObj.totalScore || 0) : 0;
    const hasRevealImagesQ = Boolean(currentQ && currentQ.optionRevealImages && Object.values(currentQ.optionRevealImages).some(v => v && String(v).trim()));
    const isDelayedRevealQ = (state.gamePhase === 'MUSIC' || (state.gamePhase === 'PLAYING' && hasRevealImagesQ));
    const hideMusicResult = (isDelayedRevealQ && state.myChoice !== null && !state.isFouled && !state.answerRevealed);
    const displayTotalScore = hideMusicResult ? (myTotalScore - (Number(state.myScoreEarned) || 0)) : myTotalScore;
    const myVote = votesObj ? votesObj[idKey] : null;
    const safeQ = currentQ || { mode: 'A', bonusPoints: 1000 };

    let bonusPlayerHtml = '';
    if (isBonusRulesView) {
        bonusPlayerHtml = `
            <div class="glass-card border-2 border-amber-500 rounded-3xl p-5 text-center shadow-xl space-y-3">
                <div class="text-3xl">⭐</div>
                <div class="text-lg font-black text-amber-900 break-words">${escapeHtml(rules.bonusTitle)}</div>
                <div class="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-gray-800 font-bold leading-relaxed text-left break-words">
                    ${escapeHtml(rules.bonusScoringRule)}
                </div>
                <p class="text-[11px] text-gray-600 font-bold leading-relaxed break-words">${escapeHtml(rules.bonusNotes)}</p>
            </div>
        `;
    } else if (isBonusRound) {
        const candidates = getBonusCandidates(safeQ);
        if (state.status === 'REVEALED' && state.bonusRevealedResult) {
            const winVals = state.bonusRevealedResult.winningValues || [];
            const didIWin = myVote && winVals.includes(myVote.choice);
            const myChoiceObj = myVote ? candidates.find(c => c.value === myVote.choice) : null;
            bonusPlayerHtml = `
                <div class="glass-card border-2 ${didIWin ? 'border-red-600' : 'border-amber-500'} rounded-3xl p-6 text-center shadow-xl space-y-3">
                    <div class="text-4xl">${didIWin ? '🎉' : '📊'}</div>
                    <div class="text-lg font-black text-gray-900 break-words">
                        ${myVote ? `您投給了：${escapeHtml(myChoiceObj ? myChoiceObj.shortLabel : myVote.choice)}` : '本題您未投票'}
                    </div>
                    <div class="inline-block px-4 py-1.5 rounded-full text-xs font-black break-words ${didIWin ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-800'}">
                        ${didIWin ? `👑 猜中目標！獲得 +${state.bonusRevealedResult.bonusPoints} 分` : '差一點點！請看大螢幕票數揭曉'}
                    </div>
                </div>
            `;
        } else if (myVote) {
            const myChoiceObj = candidates.find(c => c.value === myVote.choice);
            bonusPlayerHtml = `
                <div class="glass-card border-2 border-amber-500 rounded-3xl p-6 text-center shadow-xl space-y-3">
                    <div class="text-4xl">🗳️</div>
                    <div class="text-lg font-black text-[#1e3a5f]">已完成投票！</div>
                    <div class="p-3 bg-amber-50 border border-amber-300 rounded-2xl text-sm font-black text-amber-950 break-words">
                        您的選擇：${escapeHtml(myChoiceObj ? myChoiceObj.shortLabel : myVote.choice)}
                    </div>
                    <p class="text-xs text-gray-500 font-bold">等待主持人截止並揭曉計分...</p>
                </div>
            `;
        } else if (state.status !== 'VOTING') {
            bonusPlayerHtml = `
                <div class="glass-card border-2 border-amber-400 rounded-3xl p-7 text-center shadow-xl space-y-3">
                    <div class="text-3xl">⭐</div>
                    <div class="text-base font-black text-amber-900">加分題準備中（${bonusModeLabel}）</div>
                    <p class="text-xs text-gray-600 font-bold">等待主持人按下「開放全場投票」...</p>
                </div>
            `;
        } else if (safeQ.mode === 'A') {
            bonusPlayerHtml = `
                <div class="glass-card border-2 border-amber-500 rounded-3xl p-4 shadow-xl space-y-3">
                    <div class="text-center pb-2 border-b border-slate-200">
                        <span class="inline-block px-3 py-0.5 mb-1 bg-amber-400 text-gray-950 rounded-full text-[11px] font-black">⭐ 模式A・猜中加 +${currentBonusPoints} 分</span>
                        <div class="text-red-600 font-black text-sm animate-pulse">🗳️ 請點選選項！</div>
                    </div>
                    <div class="grid grid-cols-2 gap-3 pt-1">
                        ${['A', 'B', 'C', 'D'].map(key => `
                            <button type="button" onclick="submitBonusVote('${key}')" class="min-h-[96px] w-full p-2 rounded-2xl border-2 border-amber-500 bg-amber-500 text-gray-950 flex items-center justify-center transition transform active:scale-95 shadow-sm cursor-pointer">
                                <span class="font-black text-5xl leading-none select-none">${key}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `;
        } else if (safeQ.mode === 'B') {
            const otherCandidates = candidates.filter(c => c.value !== idKey);
            const depts = ['ALL', ...Array.from(new Set(otherCandidates.map(c => c.dept || '未填寫')))];
            const vSearch = (state.voteSearch || '').trim().toLowerCase();
            const filtered = otherCandidates.filter(c => {
                const matchDept = state.voteDeptFilter === 'ALL' || (c.dept || '未填寫') === state.voteDeptFilter;
                const matchText = !vSearch || c.label.toLowerCase().includes(vSearch);
                return matchDept && matchText;
            });
            const pendingObj = otherCandidates.find(c => c.value === state.pendingVoteValue);

            bonusPlayerHtml = `
                <div class="glass-card border-2 border-amber-500 rounded-3xl p-4 shadow-xl space-y-2.5">
                    <div class="text-center">
                        <span class="inline-block px-3 py-0.5 bg-amber-400 text-gray-950 rounded-full text-[11px] font-black">⭐ 模式B・全公司點名投票（+${currentBonusPoints}分）</span>
                    </div>
                    <input type="text" id="vote-search-input" value="${escapeHtml(state.voteSearch)}" oninput="updateVoteSearch(this.value)" placeholder="🔍 搜尋同事姓名或桌號..." class="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-900 outline-none focus:border-[#2563eb]" />
                    <div class="flex gap-1.5 overflow-x-auto pb-1">
                        ${depts.map(d => `
                            <button type="button" onclick='setVoteDeptFilter(${jsArg(d)})' class="px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0 border ${state.voteDeptFilter === d ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]' : 'bg-white text-gray-700 border-slate-200'}">
                                ${d === 'ALL' ? '全部門' : escapeHtml(d)}
                            </button>
                        `).join('')}
                    </div>
                    <div class="grid grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pr-1">
                        ${filtered.map(c => {
                            const isSelected = state.pendingVoteValue === c.value;
                            return `
                                <button type="button" onclick='selectPendingVote(${jsArg(c.value)})' class="min-w-0 p-2 rounded-xl border-2 text-left transition ${isSelected ? 'bg-red-50 border-red-600 shadow-sm' : 'bg-white border-slate-200 hover:border-amber-400'}">
                                    <div class="text-xs font-black text-gray-900 break-words">${escapeHtml(c.shortLabel)}</div>
                                    <div class="text-[10px] text-gray-500 font-bold break-words">${escapeHtml(c.sub)}</div>
                                </button>
                            `;
                        }).join('')}
                    </div>
                    <button type="button" onclick="submitBonusVote()" ${!pendingObj ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl font-black text-xs shadow transition break-words ${pendingObj ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}">
                        ${pendingObj ? `🗳️ 確認投票給【${escapeHtml(pendingObj.shortLabel)}】` : '請先點選一位同事'}
                    </button>
                </div>
            `;
        } else {
            const pendingGrp = state.pendingVoteValue;
            bonusPlayerHtml = `
                <div class="glass-card border-2 border-amber-500 rounded-3xl p-4 shadow-xl space-y-3">
                    <div class="text-center">
                        <span class="inline-block px-3 py-0.5 bg-amber-400 text-gray-950 rounded-full text-[11px] font-black">⭐ 模式C・組別/桌號預測（+${currentBonusPoints}分）</span>
                        <div class="text-xs text-gray-600 font-bold mt-1">請選擇你預測的組別或桌號</div>
                    </div>
                    <div class="grid grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
                        ${candidates.map(c => {
                            const isSelected = pendingGrp === c.value;
                            return `
                                <button type="button" onclick='selectPendingVote(${jsArg(c.value)})' class="min-w-0 min-h-[68px] px-2 py-3.5 rounded-2xl border-2 text-center flex items-center justify-center transition ${isSelected ? 'bg-red-600 border-red-700 text-white font-black shadow-sm' : 'bg-amber-500/90 border-amber-500 text-gray-950 font-black hover:bg-amber-400'}">
                                    <span class="text-xl sm:text-2xl font-black leading-tight break-words">🪑 ${escapeHtml(c.shortLabel)}</span>
                                </button>
                            `;
                        }).join('')}
                    </div>
                    <button type="button" onclick="submitBonusVote()" ${!pendingGrp ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl font-black text-xs shadow transition break-words ${pendingGrp ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}">
                        ${pendingGrp ? `🗳️ 確認投票給【${escapeHtml(pendingGrp)}】` : '請先點選一個組別或桌號'}
                    </button>
                </div>
            `;
        }
    }

    const isMaskedInShuffleReady = Boolean(isRoundOptionShuffleEnabled(state.gamePhase, safeQIdx) && state.status === 'READY');
    const isButtonDisabled = state.status === 'IDLE';

    const regModeClass = state.status === 'GO'
        ? 'opt-go cursor-pointer shadow-md'
        : state.status === 'READY'
            ? 'opt-ready cursor-pointer'
            : 'opt-idle cursor-not-allowed';

    const playerOptionKeys = getShuffledOptionKeys(currentQ, idKey, safeQIdx);

    return `
        <div class="min-h-[82vh] flex flex-col justify-between items-center py-3 px-2 max-w-md mx-auto">
            <header class="w-full flex justify-between items-center gap-2 pb-2.5 border-b-2 border-red-600 glass-card p-3 rounded-2xl shadow-sm">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                    <div class="scale-50 origin-left shrink-0" style="width: 48px; height: 20px;">${svgLogoHTML}</div>
                    <div class="min-w-0 flex-1">
                        <div class="text-xs text-gray-900 font-black break-words">${escapeHtml(safeProfile.name)} <span class="text-[10px] text-gray-500 font-bold">(${escapeHtml(safeProfile.dept)}${safeProfile.group ? '・' + escapeHtml(safeProfile.group) : ''})</span></div>
                        <div class="text-[10px] text-gray-600 font-bold">
                            累積總積分：<span class="text-red-600 font-black">${displayTotalScore} 分</span>
                        </div>
                    </div>
                </div>
                <div class="text-right shrink-0">
                    <span class="px-2.5 py-1 inline-block ${isBonusRound ? 'bg-amber-600 text-white' : state.gamePhase === 'MUSIC' ? 'bg-indigo-600 text-white' : 'bg-[#1e3a5f] text-white'} rounded-lg text-xs font-black whitespace-nowrap">
                        ${state.gamePhase === 'ENDED' ? '頒獎階段' : state.gamePhase === 'LOBBY' ? '等待開始' : state.gamePhase === 'MUSIC' ? (state.status === 'MUSIC_VOTE' ? '音樂投票' : `猜歌第 ${safeQIdx + 1} 題`) : isBonusRulesView ? '加分規則' : isBonusRound ? `加分第 ${safeQIdx + 1} 題` : `第 ${safeQIdx + 1} 題`}
                    </span>
                </div>
            </header>

            <main class="w-full flex-1 flex flex-col justify-center my-3 min-w-0">
                ${state.gamePhase === 'MUSIC' ? renderMusicPlayerSection({ currentQ, safeQIdx }) : state.gamePhase === 'ENDED' ? `
                    <div class="glass-card border-2 border-red-600 rounded-3xl p-7 text-center shadow-xl space-y-3">
                        <div class="text-4xl">🏆</div>
                        <div class="text-xl font-black text-[#1e3a5f]">遊戲已結束！</div>
                        <p class="text-xs text-gray-600 font-bold">請看大螢幕累積總積分榜與頒獎</p>
                        <div class="p-4 bg-red-50 border border-red-200 rounded-2xl">
                            <div class="text-xs text-gray-600 font-bold">您的累積總積分</div>
                            <div class="text-3xl font-mono font-black text-red-600 mt-1">${myTotalScore} 分</div>
                        </div>
                    </div>
                ` : state.gamePhase === 'LOBBY' ? `
                    <div class="glass-card border-2 border-[#1e3a5f] rounded-3xl p-7 text-center shadow-xl space-y-3">
                        <div class="text-3xl">📜</div>
                        <div class="text-lg font-black text-[#1e3a5f]">等待主持人按下「開始正規遊戲」</div>
                        <p class="text-xs text-gray-600 font-bold leading-relaxed break-words">${escapeHtml(rules.scoringRule)}</p>
                    </div>
                ` : isBonusRound ? bonusPlayerHtml : state.isFouled ? `
                    <div class="glass-card border-2 border-red-600 rounded-3xl p-8 text-center shadow-xl space-y-3">
                        <div class="w-24 h-24 rounded-full bg-red-600 text-white flex items-center justify-center mx-auto"><span class="text-4xl font-black">✕</span></div>
                        <div class="text-red-600 font-black text-xl">偷跑無效！</div>
                        <p class="text-xs text-gray-600 font-bold">主持人尚未開放搶答，本題計 0 分</p>
                    </div>
                ` : state.myChoice !== null ? (hideMusicResult ? `
                    <div class="glass-card border-2 border-[#1e3a5f] rounded-3xl p-7 text-center shadow-xl space-y-3">
                        <div class="w-20 h-20 rounded-full bg-[#1e3a5f] text-white flex items-center justify-center mx-auto shadow-md">
                            <span class="text-3xl font-black">${state.myChoice}</span>
                        </div>
                        <div class="text-gray-900 font-black text-lg">已送出選項 ${state.myChoice}！</div>
                        <div class="text-sm font-mono font-black text-[#2563eb]">作答時間：${Number(state.myBuzzTime || 0).toFixed(3)} 秒</div>
                        <div class="inline-block px-4 py-1.5 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300">
                            ⏳ 等待主持人揭曉答案
                        </div>
                    </div>
                ` : `
                    <div class="glass-card border-2 ${state.myScoreEarned > 0 ? 'border-red-600' : 'border-[#1e3a5f]'} rounded-3xl p-7 text-center shadow-xl space-y-3">
                        <div class="w-20 h-20 rounded-full ${state.myScoreEarned > 0 ? 'bg-red-600 text-white' : 'bg-[#1e3a5f] text-white'} flex items-center justify-center mx-auto shadow-md">
                            <span class="text-3xl font-black">${state.myChoice}</span>
                        </div>
                        <div class="text-gray-900 font-black text-lg">已送出選項 ${state.myChoice}！</div>
                        <div class="text-sm font-mono font-black text-red-600">作答時間：${Number(state.myBuzzTime || 0).toFixed(3)} 秒</div>
                        <div class="inline-block px-4 py-1.5 rounded-full text-xs font-black ${state.myScoreEarned > 0 ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-800'}">
                            ${state.myScoreEarned > 0 ? `🎉 答對！獲得 +${state.myScoreEarned} 分` : '答錯了，本題 0 分'}
                        </div>
                    </div>
                `) : `
                    <div class="glass-card border border-slate-300 rounded-3xl p-4 shadow-xl space-y-3">
                        <div class="text-center pb-2 border-b border-slate-200">
                            ${state.status === 'GO'
                                ? '<span class="text-red-600 font-black text-base animate-pulse">🔴 請快速點選選項！</span>'
                                : state.status === 'READY'
                                    ? '<span class="text-[#2563eb] font-black text-sm">🔒 預告準備中，請勿偷按！</span>'
                                    : '<span class="text-gray-500 font-bold text-sm">⏳ 等待主持人按準備...</span>'
                            }
                        </div>

                        <div class="grid grid-cols-2 gap-3 pt-1">
                            ${playerOptionKeys.map(optKey => `
                                <button
                                    type="button"
                                    onclick="playerSelectOption('${optKey}')"
                                    ${isButtonDisabled ? 'disabled' : ''}
                                    class="mobile-opt-btn ${regModeClass} min-h-[96px] w-full p-2 rounded-2xl border-2 flex items-center justify-center transition-transform active:scale-95 shadow-sm">
                                    <span class="font-black ${isMaskedInShuffleReady ? 'text-4xl tracking-widest' : 'text-5xl'} leading-none select-none">${isMaskedInShuffleReady ? '＊' : optKey}</span>
                                </button>
                            `).join('')}
                        </div>
                    </div>
                `}
            </main>

            <footer class="w-full text-center pt-2">
                <button onclick="resetPlayerData()" class="px-4 py-1.5 btn-secondary rounded-full text-[11px]">切換參賽人員</button>
            </footer>
        </div>
    `;
}
import {
    DEFAULT_BONUS_POINTS,
    defaultGameRules,
    defaultAwards,
    defaultAwardsV2,
    defaultRoster,
    defaultTestQuestions,
    defaultQuestions,
    defaultBonusQuestions,
    defaultMusicQuestions,
    normalizeTestFoulPenalty,
    normalizeRoster,
    normalizeGameRules,
    normalizeAwards,
    normalizeQuestions,
    normalizeBonusQuestions,
    normalizeMusicQuestions,
    buildIdentityKey,
    escapeHtml,
    state
} from "./config-state.js";
import {
    getMergedCompanyRoster,
    getGroupOptionsForBonusQ,
    syncConsolePassword,
    syncRoster,
    syncGameRules,
    syncAwards,
    syncQuestions,
    syncHotelWifi
} from "./firebase-sync.js";

function getDisplayCompanyRoster() {
    return getMergedCompanyRoster();
}


function renderCloudLibraryBar(category, label) {
    const safeCat = escapeHtml(category);
    const safeLabel = escapeHtml(label);
    return `
        <div class="mb-4 p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2" data-cloud-bar="${safeCat}">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="text-xs font-black text-[#1e3a5f]">☁️ ${safeLabel}</div>
                <button type="button" onclick="cloudRefreshPresets('${safeCat}')" class="px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 rounded-lg hover:bg-slate-100">↻ 重新載入清單</button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                <select id="cloud-preset-select-${safeCat}" class="md:col-span-5 px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white">
                    <option value="">— 選擇已存雲端版本 —</option>
                </select>
                <input id="cloud-preset-title-${safeCat}" type="text" placeholder="輸入雲端版本名稱（如：2027尾牙正式版）" class="md:col-span-4 px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white" />
                <div class="md:col-span-3 flex gap-1.5">
                    <button type="button" onclick="cloudApplyPreset('${safeCat}')" class="flex-1 px-2.5 py-1.5 text-xs font-black bg-[#1e3a5f] text-white rounded-xl hover:bg-[#2563eb]">套用</button>
                    <button type="button" onclick="cloudSavePreset('${safeCat}', '${safeLabel}')" class="flex-1 px-2.5 py-1.5 text-xs font-black bg-emerald-600 text-white rounded-xl hover:bg-emerald-700">存回雲端</button>
                    <button type="button" onclick="cloudDeletePreset('${safeCat}', '${safeLabel}')" class="px-2 py-1.5 text-xs font-black bg-red-50 text-red-600 border border-red-200 rounded-xl hover:bg-red-600 hover:text-white">刪</button>
                </div>
            </div>
            <div id="cloud-preset-status-${safeCat}" class="text-[11px] text-slate-500">尚未載入雲端清單（開啟視窗後可按「重新載入清單」或直接輸入名稱存回）。</div>
        </div>
    `;
}

export function renderModals() {
    const baseUrl = window.location.origin + window.location.pathname;
    const safeRoomCode = encodeURIComponent(state.roomCode);
    const playerQrUrl = `${baseUrl}?room=${safeRoomCode}&role=player#role=player&room=${safeRoomCode}`;
    const consoleQrUrl = `${baseUrl}?room=${safeRoomCode}&role=console#role=console&room=${safeRoomCode}`;
    const isConsoleQr = state.qrTargetRole === 'console';
    const activeQrUrl = isConsoleQr ? consoleQrUrl : playerQrUrl;
    const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(activeQrUrl)}`;

    const qList = normalizeQuestions(state.questions);
    const tList = normalizeQuestions(state.testQuestions, defaultTestQuestions);
    const testPenaltyVal = normalizeTestFoulPenalty(state.testFoulPenalty);
    const bonusList = normalizeBonusQuestions(state.bonusQuestions);
    const musicList = normalizeMusicQuestions(state.musicQuestions);
    const rosterList = normalizeRoster(state.roster);
    const mergedCompanyRoster = getDisplayCompanyRoster();
    const rules = normalizeGameRules(state.gameRules);

    const editingVer = state.editingAwardsVersion === 2 ? 2 : 1;
    const awardsList = editingVer === 2
        ? normalizeAwards(state.awardsV2, defaultAwardsV2)
        : normalizeAwards(state.awardsV1, defaultAwards);

    const wifi = state.hotelWifi || { ssid: '', password: '' };

    return `
        ${state.showQR ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-[#1e3a5f] rounded-3xl p-6 max-w-md w-full shadow-2xl relative text-center">
                    <button onclick="toggleQR(false)" class="absolute top-4 right-5 text-gray-400 hover:text-gray-900 font-black text-xl leading-none">✕</button>
                    <h3 class="text-xl md:text-2xl font-black text-[#1e3a5f] mb-1">${isConsoleQr ? '掃描 QR Code 進入控制台' : '掃描 QR Code 參賽'}</h3>
                    <p class="text-sm md:text-base text-gray-500 mb-2.5">
                        房間代碼: <span class="text-red-600 font-black">${state.roomCode}</span>
                        ${isConsoleQr ? '・<span class="text-[#1e3a5f] font-bold">控制台連結（需密碼）</span>' : ''}
                    </p>
                    <div class="bg-gray-50 p-3.5 rounded-2xl inline-block mb-3.5 border border-gray-200 shadow-inner">
                        <img src="${qrApiUrl}" alt="QR Code" class="w-56 h-56 mx-auto block" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
                        <div class="hidden w-56 h-56 mx-auto flex items-center justify-center p-4 bg-amber-50 border-2 border-amber-300 rounded-xl text-amber-900 text-xs font-bold text-center leading-relaxed">QR 圖片載入失敗（可能受網路或防火牆阻擋），請直接複製下方連結提供給參賽者。</div>
                    </div>
                    <div class="mb-3.5">
                        <input type="text" readonly value="${escapeHtml(activeQrUrl)}" onclick="this.select();" class="w-full bg-gray-100 border border-gray-300 rounded-lg px-2.5 py-1 text-xs md:text-sm text-gray-700 text-center select-all cursor-pointer" />
                        <span class="text-[11px] md:text-xs text-gray-400 mt-1 block">點擊上方網址即可直接複製連結</span>
                    </div>

                    ${!isConsoleQr ? `
                        <div class="mb-4 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-2.5">
                            <div class="text-sm md:text-base font-black text-[#1e3a5f]"><span class="text-base md:text-lg">📶</span> 現場飯店 Wi-Fi</div>
                            <div class="flex items-center gap-2">
                                <label for="qr-wifi-ssid" class="text-sm md:text-base font-bold text-gray-600 w-12 shrink-0">帳號：</label>
                                <input
                                    id="qr-wifi-ssid"
                                    type="text"
                                    value="${escapeHtml(wifi.ssid || '')}"
                                    oninput="updateHotelWifiField('ssid', this.value)"
                                    placeholder="點擊輸入 Wi-Fi 名稱"
                                    class="flex-1 min-w-0 bg-white border border-gray-300 focus:border-[#2563eb] rounded-lg px-2.5 py-1 text-sm md:text-base font-mono font-black text-gray-900 outline-none"
                                />
                            </div>
                            <div class="flex items-center gap-2">
                                <label for="qr-wifi-pwd" class="text-sm md:text-base font-bold text-gray-600 w-12 shrink-0">密碼：</label>
                                <input
                                    id="qr-wifi-pwd"
                                    type="text"
                                    value="${escapeHtml(wifi.password || '')}"
                                    oninput="updateHotelWifiField('password', this.value)"
                                    placeholder="點擊輸入 Wi-Fi 密碼"
                                    class="flex-1 min-w-0 bg-white border border-gray-300 focus:border-[#2563eb] rounded-lg px-2.5 py-1 text-sm md:text-base font-mono font-black text-red-600 outline-none"
                                />
                            </div>
                        </div>
                    ` : ''}

                    <button onclick="toggleQR(false)" class="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl text-base md:text-lg shadow transition">關閉視窗</button>
                </div>
            </div>
        ` : ''}

        ${state.showPasswordModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-[#1e3a5f] rounded-3xl p-6 max-w-sm w-full shadow-2xl relative">
                    <button onclick="togglePasswordModal(false)" class="absolute top-4 right-4 text-gray-400 hover:text-gray-900 font-black">✕</button>
                    <h3 class="text-lg font-black text-[#1e3a5f] mb-1">🔑 變更控制台密碼</h3>
                    <p class="text-[11px] text-gray-500 mb-4">修改後將即時同步至本房間（預設密碼：FST20270122）</p>
                    <div class="space-y-3 text-xs">
                        <div>
                            <label class="block font-bold text-gray-700 mb-1">目前密碼</label>
                            <input type="password" id="pwd-old" placeholder="輸入目前密碼" class="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-gray-900 outline-none focus:border-[#2563eb]" />
                        </div>
                        <div>
                            <label class="block font-bold text-gray-700 mb-1">新密碼</label>
                            <input type="password" id="pwd-new" placeholder="請輸入新密碼（至少 4 碼）" class="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-gray-900 outline-none focus:border-[#2563eb]" />
                        </div>
                        <div>
                            <label class="block font-bold text-gray-700 mb-1">確認新密碼</label>
                            <input type="password" id="pwd-confirm" placeholder="再次輸入新密碼" class="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-gray-900 outline-none focus:border-[#2563eb]" />
                        </div>
                        ${state.passwordChangeError ? `<p class="text-red-600 font-bold text-[11px]">${escapeHtml(state.passwordChangeError)}</p>` : ''}
                        <div class="flex gap-2 pt-2">
                            <button onclick="togglePasswordModal(false)" class="flex-1 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl">取消</button>
                            <button onclick="saveNewConsolePassword()" class="flex-1 py-2.5 bg-[#1e3a5f] hover:bg-[#2563eb] text-white font-black rounded-xl">儲存新密碼</button>
                        </div>
                    </div>
                </div>
            </div>
        ` : ''}

        ${state.showEditorHubModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-[#1e3a5f] rounded-3xl p-6 max-w-2xl w-full shadow-2xl relative">
                    <button onclick="toggleEditorHubModal(false)" class="absolute top-4 right-4 text-gray-400 hover:text-gray-900 font-black">✕</button>
                    <h3 class="text-lg font-black text-[#1e3a5f] mb-1">⚙️ 題庫與活動設定總覽</h3>
                    <p class="text-xs text-gray-500 mb-4">請選擇要編輯的項目，所有變更皆會即時同步至大螢幕與參賽者手機</p>
                    <div class="mb-4 flex justify-end">
                        <button type="button" onclick="toggleCloudBundleModal(true)" class="px-4 py-2 bg-[#1e3a5f] hover:bg-[#2563eb] text-white font-black rounded-xl text-xs shadow transition">☁️ 雲端完整活動套件</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                        <button onclick="openHubSubModal('questions')" class="p-4 rounded-2xl border-2 border-blue-200 bg-blue-50/60 hover:border-[#2563eb] hover:bg-blue-50 transition text-left">
                            <div class="font-black text-sm text-[#1e3a5f]">📝 正規題庫管理（${qList.length} 題）</div>
                            <div class="text-[11px] text-gray-600 mt-1">編輯正規搶答題目、圖片/音訊網址、選項與正解</div>
                        </button>
                        <button onclick="openHubSubModal('test')" class="p-4 rounded-2xl border-2 border-cyan-200 bg-cyan-50/60 hover:border-cyan-500 hover:bg-cyan-50 transition text-left">
                            <div class="font-black text-sm text-cyan-900">🧪 測試題庫與罰分（${tList.length} 題）</div>
                            <div class="text-[11px] text-gray-600 mt-1">編輯暖身測試題與預告偷跑扣分（目前 -${testPenaltyVal} 分）</div>
                        </button>
                        <button onclick="openHubSubModal('bonus')" class="p-4 rounded-2xl border-2 border-amber-200 bg-amber-50/60 hover:border-amber-500 hover:bg-amber-50 transition text-left">
                            <div class="font-black text-sm text-amber-900">⭐ 加分題庫管理（${bonusList.length} 題）</div>
                            <div class="text-[11px] text-gray-600 mt-1">設定模式 A（四選一）、模式 B（全公司點名）、模式 C（桌號投票）</div>
                        </button>
                        <button onclick="openHubSubModal('music')" class="p-4 rounded-2xl border-2 border-fuchsia-200 bg-fuchsia-50/60 hover:border-fuchsia-500 hover:bg-fuchsia-50 transition text-left">
                            <div class="font-black text-sm text-fuchsia-900">🎵 音樂題庫管理（${musicList.length} 題）</div>
                            <div class="text-[11px] text-gray-600 mt-1">編輯猜歌題目、年代/語言標籤、剪輯與完整版音檔、選項與正解</div>
                        </button>
                        <button onclick="openHubSubModal('roster')" class="p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 hover:border-emerald-500 hover:bg-emerald-50 transition text-left">
                            <div class="font-black text-sm text-emerald-900">👥 在職人員名單（${rosterList.length} 人）</div>
                            <div class="text-[11px] text-gray-600 mt-1">設定部門、姓名與桌號（供登入下拉選單與模式 B/C 使用）</div>
                        </button>
                        <button onclick="openHubSubModal('rules')" class="p-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50/60 hover:border-indigo-500 hover:bg-indigo-50 transition text-left">
                            <div class="font-black text-sm text-indigo-900">📜 遊戲規則說明</div>
                            <div class="text-[11px] text-gray-600 mt-1">編輯大螢幕待機畫面與加分題規則文案</div>
                        </button>
                        <button onclick="openHubSubModal('awards')" class="p-4 rounded-2xl border-2 border-rose-200 bg-rose-50/60 hover:border-rose-500 hover:bg-rose-50 transition text-left">
                            <div class="font-black text-sm text-rose-900">🏆 獎項名次設定（V1 / V2 雙版）</div>
                            <div class="text-[11px] text-gray-600 mt-1">分開設定第一版與第二版獎項，中場可直接於控台一鍵切換</div>
                        </button>
                    </div>
                </div>
            </div>
        ` : ''}

        ${state.showEditModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-[#1e3a5f] rounded-3xl p-6 max-w-3xl w-full shadow-2xl flex flex-col max-h-[90vh]">
                    <div class="flex justify-between items-center mb-3 pb-3 border-b border-gray-200">
                        <div>
                            <h3 class="text-lg font-black text-[#1e3a5f]">📝 編輯正規題庫（共 ${qList.length} 題・已勾選 <span class="text-emerald-600">${qList.filter(q => q.enabled !== false).length}</span> 題出題）</h3>
                            <p class="text-[11px] text-gray-500">勾選「啟用本題」才會出現在正式遊戲中，未勾選會保留為備用題；支持圖片與音訊網址</p>
                        </div>
                        <button onclick="toggleEditModal(false)" class="text-gray-400 hover:text-gray-900 font-black">✕</button>
                    </div>
                    <div id="edit-q-list" class="overflow-y-auto space-y-4 pr-2 flex-1">
                        ${qList.map((q, idx) => `
                            <div class="p-4 rounded-2xl border space-y-2.5 transition ${q.enabled !== false ? 'bg-gray-50 border-gray-200' : 'bg-slate-100/80 border-dashed border-slate-300 opacity-65'}">
                                <div class="flex justify-between items-center gap-2">
                                    <div class="flex items-center gap-2">
                                        <label class="inline-flex items-center gap-1 cursor-pointer select-none px-2 py-0.5 rounded-lg border text-[11px] font-black ${q.enabled !== false ? 'bg-emerald-50 border-emerald-400 text-emerald-700' : 'bg-white border-slate-300 text-slate-500'}">
                                            <input type="checkbox" data-q-idx="${idx}" data-field="enabled" ${q.enabled !== false ? 'checked' : ''} onchange="toggleRegularQEnabled(${idx}, this.checked)" class="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500" />
                                            ${q.enabled !== false ? '啟用本題' : '已停用'}
                                        </label>
                                        <span class="text-xs font-black text-[#1e3a5f]">第 ${idx + 1} 題</span>
                                        <label class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-blue-200 bg-blue-50 text-[11px] font-bold text-blue-800" title="開啟隨機順序時，可指定此題固定出現在第幾題；留空則參與隨機排序">
                                            固定第
                                            <input type="number" min="1" max="${qList.length}" data-q-idx="${idx}" data-field="fixedOrder" value="${q.fixedOrder || ''}" placeholder="隨機" onchange="setRegularQFixedOrder(${idx}, this.value)" class="w-10 bg-white border border-blue-300 rounded px-1 py-0.5 text-center text-[11px] font-black text-blue-900 outline-none" />
                                            題
                                        </label>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <button onclick="moveRegularQ(${idx}, -1)" class="text-xs bg-white border border-gray-300 px-2 py-0.5 rounded hover:bg-gray-100" ${idx === 0 ? 'disabled' : ''}>↑</button>
                                        <button onclick="moveRegularQ(${idx}, 1)" class="text-xs bg-white border border-gray-300 px-2 py-0.5 rounded hover:bg-gray-100" ${idx === qList.length - 1 ? 'disabled' : ''}>↓</button>
                                        <button onclick="deleteRegularQ(${idx})" class="text-xs text-red-600 hover:underline font-bold">刪除</button>
                                    </div>
                                </div>
                                <input type="text" data-q-idx="${idx}" data-field="question" value="${escapeHtml(q.question)}" placeholder="請輸入題目內容" class="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold text-gray-900" />
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input type="text" data-q-idx="${idx}" data-field="imageUrl" value="${escapeHtml(q.imageUrl || '')}" placeholder="圖片網址（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700" />
                                    <input type="text" data-q-idx="${idx}" data-field="audioUrl" value="${escapeHtml(q.audioUrl || '')}" placeholder="音訊網址 MP3（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700" />
                                </div>
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    ${['A', 'B', 'C', 'D'].map(optKey => `
                                        <div class="space-y-1">
                                            <div class="flex items-center gap-1.5">
                                                <span class="text-xs font-black w-5 text-center ${q.correctOption === optKey ? 'text-green-600' : 'text-gray-500'}">${optKey}</span>
                                                <input type="text" data-q-idx="${idx}" data-opt="${optKey}" value="${escapeHtml((q.options && q.options[optKey]) || '')}" placeholder="選項 ${optKey}" class="flex-1 bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs text-gray-900" />
                                            </div>
                                            <div class="grid grid-cols-2 gap-1 pl-6">
                                                <input type="text" data-q-idx="${idx}" data-opt-img="${optKey}" value="${escapeHtml((q.optionImages && q.optionImages[optKey]) || '')}" placeholder="遮罩圖網址（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2 py-1 text-[10px] text-gray-700" />
                                                <input type="text" data-q-idx="${idx}" data-opt-reveal-img="${optKey}" value="${escapeHtml((q.optionRevealImages && q.optionRevealImages[optKey]) || '')}" placeholder="還原原圖網址（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2 py-1 text-[10px] text-gray-700" />
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                                <div class="flex items-center gap-2 pt-1">
                                    <span class="text-xs font-bold text-gray-600">正確答案：</span>
                                    <select data-q-idx="${idx}" data-field="correctOption" class="bg-white border border-gray-300 rounded-lg px-2.5 py-1 text-xs font-black text-green-700">
                                        ${['A', 'B', 'C', 'D'].map(k => `<option value="${k}" ${q.correctOption === k ? 'selected' : ''}>選項 ${k}</option>`).join('')}
                                    </select>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    <div class="flex justify-between items-center gap-2 mt-4 pt-3 border-t border-gray-200">
                        <div class="flex flex-wrap gap-1.5">
                            <button onclick="addRegularQ()" class="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs">+ 新增一題</button>
                            <button onclick="setAllRegularQEnabled(true)" class="px-2.5 py-2 bg-blue-50 hover:bg-blue-100 text-[#1e3a5f] border border-blue-200 font-bold rounded-xl text-xs">全選</button>
                            <button onclick="setAllRegularQEnabled(false)" class="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 font-bold rounded-xl text-xs">取消全選</button>
                            <button onclick="if(confirm('確定要將「正規題庫」還原為預設值嗎？目前的自訂修改將會被覆蓋。')) resetDefaultRegularQ()" class="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs">還原預設</button>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="toggleEditModal(false)" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl text-xs">取消</button>
                            <button onclick="saveRegularQuestions()" class="px-5 py-2 bg-[#1e3a5f] hover:bg-[#2563eb] text-white font-black rounded-xl text-xs shadow">💾 儲存並同步</button>
                        </div>
                    </div>
                </div>
            </div>
        ` : ''}

        ${state.showTestEditModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-cyan-600 rounded-3xl p-6 max-w-3xl w-full shadow-2xl flex flex-col max-h-[90vh]">
                    <div class="flex justify-between items-center mb-3 pb-3 border-b border-gray-200">
                        <div>
                            <h3 class="text-lg font-black text-cyan-900">🧪 編輯測試題庫與偷跑罰分（共 ${tList.length} 題・已勾選 <span class="text-cyan-700">${tList.filter(q => q.enabled !== false).length}</span> 題）</h3>
                            <p class="text-[11px] text-gray-500">勾選「啟用本題」才會出現在測試階段，不影響正規題庫順序</p>
                        </div>
                        <button onclick="toggleTestEditModal(false)" class="text-gray-400 hover:text-gray-900 font-black">✕</button>
                    </div>
                    <div class="mb-3 p-3 bg-cyan-50 border border-cyan-200 rounded-xl flex items-center justify-between gap-3">
                        <span class="text-xs font-black text-cyan-950">⚠️ 測試題預告階段（READY）提前偷按扣分：</span>
                        <div class="flex items-center gap-1.5">
                            <input type="number" id="test-foul-penalty-input" min="0" step="50" value="${testPenaltyVal}" class="w-24 bg-white border border-cyan-300 rounded-lg px-2.5 py-1 text-xs font-black text-red-600 text-right" />
                            <span class="text-xs font-bold text-gray-600">分（0 表示不扣分）</span>
                        </div>
                    </div>
                    <div id="edit-test-q-list" class="overflow-y-auto space-y-4 pr-2 flex-1">
                        ${tList.map((q, idx) => `
                            <div class="p-4 rounded-2xl border space-y-2.5 transition ${q.enabled !== false ? 'bg-gray-50 border-gray-200' : 'bg-slate-100/80 border-dashed border-slate-300 opacity-65'}">
                                <div class="flex justify-between items-center gap-2">
                                    <div class="flex items-center gap-2">
                                        <label class="inline-flex items-center gap-1 cursor-pointer select-none px-2 py-0.5 rounded-lg border text-[11px] font-black ${q.enabled !== false ? 'bg-cyan-50 border-cyan-400 text-cyan-800' : 'bg-white border-slate-300 text-slate-500'}">
                                            <input type="checkbox" data-tq-idx="${idx}" data-field="enabled" ${q.enabled !== false ? 'checked' : ''} onchange="toggleTestQEnabled(${idx}, this.checked)" class="rounded border-gray-300 text-cyan-600 focus:ring-cyan-500" />
                                            ${q.enabled !== false ? '啟用本題' : '已停用'}
                                        </label>
                                        <span class="text-xs font-black text-cyan-800">測試第 ${idx + 1} 題</span>
                                    </div>
                                    <button onclick="deleteTestQ(${idx})" class="text-xs text-red-600 hover:underline font-bold">刪除</button>
                                </div>
                                <input type="text" data-tq-idx="${idx}" data-field="question" value="${escapeHtml(q.question)}" placeholder="請輸入測試題目" class="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold text-gray-900" />
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input type="text" data-tq-idx="${idx}" data-field="imageUrl" value="${escapeHtml(q.imageUrl || '')}" placeholder="圖片網址（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700" />
                                    <input type="text" data-tq-idx="${idx}" data-field="audioUrl" value="${escapeHtml(q.audioUrl || '')}" placeholder="音訊網址（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700" />
                                </div>
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    ${['A', 'B', 'C', 'D'].map(optKey => `
                                        <div class="flex items-center gap-1.5">
                                            <span class="text-xs font-black w-5 text-center ${q.correctOption === optKey ? 'text-green-600' : 'text-gray-500'}">${optKey}</span>
                                            <input type="text" data-tq-idx="${idx}" data-opt="${optKey}" value="${escapeHtml((q.options && q.options[optKey]) || '')}" placeholder="選項 ${optKey}" class="flex-1 bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs text-gray-900" />
                                        </div>
                                    `).join('')}
                                </div>
                                <div class="flex items-center gap-2 pt-1">
                                    <span class="text-xs font-bold text-gray-600">正確答案：</span>
                                    <select data-tq-idx="${idx}" data-field="correctOption" class="bg-white border border-gray-300 rounded-lg px-2.5 py-1 text-xs font-black text-green-700">
                                        ${['A', 'B', 'C', 'D'].map(k => `<option value="${k}" ${q.correctOption === k ? 'selected' : ''}>選項 ${k}</option>`).join('')}
                                    </select>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    <div class="flex justify-between items-center gap-2 mt-4 pt-3 border-t border-gray-200">
                        <div class="flex flex-wrap gap-1.5">
                            <button onclick="addTestQ()" class="px-3 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-bold rounded-xl text-xs">+ 新增測試題</button>
                            <button onclick="setAllTestQEnabled(true)" class="px-2.5 py-2 bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border border-cyan-200 font-bold rounded-xl text-xs">全選</button>
                            <button onclick="setAllTestQEnabled(false)" class="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 font-bold rounded-xl text-xs">取消全選</button>
                            <button onclick="if(confirm('確定要將「測試題庫」還原為預設值嗎？目前的自訂修改將會被覆蓋。')) resetDefaultTestQ()" class="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs">還原預設</button>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="toggleTestEditModal(false)" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl text-xs">取消</button>
                            <button onclick="saveTestQuestions()" class="px-5 py-2 bg-cyan-700 hover:bg-cyan-800 text-white font-black rounded-xl text-xs shadow">💾 儲存並同步</button>
                        </div>
                    </div>
                </div>
            </div>
        ` : ''}

        ${state.showBonusEditModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-amber-500 rounded-3xl p-6 max-w-3xl w-full shadow-2xl flex flex-col max-h-[90vh]">
                    <div class="flex justify-between items-center mb-3 pb-3 border-b border-gray-200">
                        <div>
                            <h3 class="text-lg font-black text-amber-900">⭐ 編輯加分題庫（共 ${bonusList.length} 題・已勾選 <span class="text-amber-700">${bonusList.filter(q => q.enabled !== false).length}</span> 題）</h3>
                            <p class="text-[11px] text-gray-500">勾選「啟用本題」才會出現在加分題階段｜A：四選一｜B：全公司點名｜C：桌號/組別</p>
                        </div>
                        <button onclick="toggleBonusEditModal(false)" class="text-gray-400 hover:text-gray-900 font-black">✕</button>
                    </div>
                    <div id="edit-bonus-list" class="overflow-y-auto space-y-4 pr-2 flex-1">
                        ${bonusList.map((bq, idx) => {
                            const groupOpts = getGroupOptionsForBonusQ(bq);
                            return `
                            <div class="p-4 rounded-2xl border space-y-2.5 transition ${bq.enabled !== false ? 'bg-amber-50/40 border-amber-200' : 'bg-slate-100/80 border-dashed border-slate-300 opacity-65'}">
                                <div class="flex flex-wrap justify-between items-center gap-2">
                                    <div class="flex items-center gap-2">
                                        <label class="inline-flex items-center gap-1 cursor-pointer select-none px-2 py-0.5 rounded-lg border text-[11px] font-black ${bq.enabled !== false ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white border-slate-300 text-slate-500'}">
                                            <input type="checkbox" data-bq-idx="${idx}" data-field="enabled" ${bq.enabled !== false ? 'checked' : ''} onchange="toggleBonusQEnabled(${idx}, this.checked)" class="rounded border-gray-300 text-amber-600 focus:ring-amber-500" />
                                            ${bq.enabled !== false ? '啟用本題' : '已停用'}
                                        </label>
                                        <span class="text-xs font-black text-amber-900">加分第 ${idx + 1} 題</span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <label class="text-[11px] font-bold text-gray-600">模式：</label>
                                        <select data-bq-idx="${idx}" data-field="mode" onchange="changeBonusModeInline(${idx}, this.value)" class="bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs font-black text-amber-900">
                                            <option value="A" ${bq.mode === 'A' ? 'selected' : ''}>模式 A（四選一）</option>
                                            <option value="B" ${bq.mode === 'B' ? 'selected' : ''}>模式 B（全公司點名）</option>
                                            <option value="C" ${bq.mode === 'C' ? 'selected' : ''}>模式 C（桌號/組別）</option>
                                        </select>
                                        <label class="text-[11px] font-bold text-gray-600">加分：</label>
                                        <input type="number" data-bq-idx="${idx}" data-field="bonusPoints" value="${bq.bonusPoints}" step="100" min="0" class="w-20 bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs font-black text-red-600 text-right" />
                                        <button onclick="deleteBonusQ(${idx})" class="text-xs text-red-600 hover:underline font-bold ml-1">刪除</button>
                                    </div>
                                </div>
                                <input type="text" data-bq-idx="${idx}" data-field="question" value="${escapeHtml(bq.question)}" placeholder="請輸入加分題題目" class="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold text-gray-900" />
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input type="text" data-bq-idx="${idx}" data-field="imageUrl" value="${escapeHtml(bq.imageUrl || '')}" placeholder="圖片網址（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700" />
                                    <input type="text" data-bq-idx="${idx}" data-field="audioUrl" value="${escapeHtml(bq.audioUrl || '')}" placeholder="音訊網址（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700" />
                                </div>

                                ${bq.mode === 'A' ? `
                                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        ${['A', 'B', 'C', 'D'].map(optKey => `
                                            <div class="flex items-center gap-1.5">
                                                <span class="text-xs font-black w-5 text-center text-amber-800">${optKey}</span>
                                                <input type="text" data-bq-idx="${idx}" data-opt="${optKey}" value="${escapeHtml((bq.options && bq.options[optKey]) || '')}" placeholder="選項 ${optKey}" class="flex-1 bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs text-gray-900" />
                                            </div>
                                        `).join('')}
                                    </div>
                                ` : bq.mode === 'C' ? `
                                    <div>
                                        <label class="block text-[11px] font-bold text-gray-600 mb-1">自訂組別/桌號選項（以逗號分隔；留空則自動帶入名單內所有桌號）：</label>
                                        <input type="text" data-bq-idx="${idx}" data-field="customGroups" value="${escapeHtml(bq.customGroups || '')}" placeholder="例如：第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs text-gray-900" />
                                    </div>
                                ` : `
                                    <div class="text-[11px] text-amber-800 bg-amber-100/60 px-3 py-1.5 rounded-lg font-bold">
                                        模式 B 將自動載入在職名單全部 ${mergedCompanyRoster.length} 位同仁作為選項，並於每位參賽者手機上自動隱藏自己。
                                    </div>
                                `}

                                <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-200/70">
                                    <span class="text-[11px] font-bold text-gray-700">給分判定：</span>
                                    <select data-bq-idx="${idx}" data-field="targetMode" onchange="changeBonusTargetModeInline(${idx}, this.value)" class="bg-white border border-gray-300 rounded-lg px-2 py-1 text-xs font-bold text-gray-800">
                                        <option value="MAJORITY" ${bq.targetMode !== 'SPECIFIC' ? 'selected' : ''}>猜中全場最高票者得分（同票並列）</option>
                                        <option value="SPECIFIC" ${bq.targetMode === 'SPECIFIC' ? 'selected' : ''}>猜中指定目標者得分</option>
                                    </select>
                                    ${bq.targetMode === 'SPECIFIC' ? `
                                        <select data-bq-idx="${idx}" data-field="specificTarget" class="bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs font-bold text-amber-900">
                                            ${bq.mode === 'A'
                                                ? ['A', 'B', 'C', 'D'].map(k => `<option value="${k}" ${bq.specificTarget === k ? 'selected' : ''}>指定選項 ${k}</option>`).join('')
                                                : bq.mode === 'B'
                                                    ? mergedCompanyRoster.map(emp => `<option value="${emp.key}" ${bq.specificTarget === emp.key ? 'selected' : ''}>${escapeHtml(emp.name)}（${escapeHtml(emp.dept)}）</option>`).join('')
                                                    : groupOpts.map(g => `<option value="${escapeHtml(g)}" ${bq.specificTarget === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('')
                                            }
                                        </select>
                                    ` : ''}
                                </div>
                            </div>
                        `}).join('')}
                    </div>
                    <div class="flex justify-between items-center gap-2 mt-4 pt-3 border-t border-gray-200">
                        <div class="flex flex-wrap gap-1.5">
                            <button onclick="addBonusQ()" class="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs">+ 新增加分題</button>
                            <button onclick="setAllBonusQEnabled(true)" class="px-2.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded-xl text-xs">全選</button>
                            <button onclick="setAllBonusQEnabled(false)" class="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 font-bold rounded-xl text-xs">取消全選</button>
                            <button onclick="if(confirm('確定要將「加分題庫」還原為預設值嗎？目前的自訂修改將會被覆蓋。')) resetDefaultBonusQ()" class="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs">還原預設</button>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="toggleBonusEditModal(false)" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl text-xs">取消</button>
                            <button onclick="saveBonusQuestions()" class="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl text-xs shadow">💾 儲存並同步</button>
                        </div>
                    </div>
                </div>
            </div>
        ` : ''}

        ${state.showMusicEditModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-fuchsia-600 rounded-3xl p-6 max-w-3xl w-full shadow-2xl flex flex-col max-h-[90vh]">
                    <div class="flex justify-between items-center mb-3 pb-3 border-b border-gray-200">
                        <div>
                            <h3 class="text-lg font-black text-fuchsia-900">🎵 編輯音樂題庫（共 ${musicList.length} 題・已勾選 <span class="text-fuchsia-700">${musicList.filter(q => q.enabled !== false).length}</span> 題）</h3>
                            <p class="text-[11px] text-gray-500">勾選「啟用本題」才會出現在音樂猜歌模式｜直接輸入投票顯示的歌曲提示詞（建議 20 字內）與雙音檔路徑</p>
                        </div>
                        <button onclick="toggleMusicEditModal(false)" class="text-gray-400 hover:text-gray-900 font-black">✕</button>
                    </div>
                    <div id="edit-music-list" class="overflow-y-auto space-y-4 pr-2 flex-1">
                        ${musicList.map((mq, idx) => `
                            <div class="p-4 rounded-2xl border space-y-2.5 transition ${mq.enabled !== false ? 'bg-fuchsia-50/40 border-fuchsia-200' : 'bg-slate-100/80 border-dashed border-slate-300 opacity-65'}">
                                <div class="flex flex-wrap justify-between items-center gap-2">
                                    <div class="flex items-center gap-2">
                                        <label class="inline-flex items-center gap-1 cursor-pointer select-none px-2 py-0.5 rounded-lg border text-[11px] font-black ${mq.enabled !== false ? 'bg-fuchsia-100 border-fuchsia-400 text-fuchsia-900' : 'bg-white border-slate-300 text-slate-500'}">
                                            <input type="checkbox" data-mq-idx="${idx}" data-field="enabled" ${mq.enabled !== false ? 'checked' : ''} onchange="toggleMusicQEnabled(${idx}, this.checked)" class="rounded border-gray-300 text-fuchsia-600 focus:ring-fuchsia-500" />
                                            ${mq.enabled !== false ? '啟用本題' : '已停用'}
                                        </label>
                                        <span class="text-xs font-black text-fuchsia-900">音樂第 ${idx + 1} 題</span>
                                    </div>
                                    <div class="flex flex-wrap items-center gap-2">
                                        <label class="text-[11px] font-bold text-gray-600">提示詞：</label>
                                        <input type="text" data-mq-idx="${idx}" data-field="hint" maxlength="20" value="${escapeHtml(mq.hint || '神秘歌曲')}" placeholder="輸入提示詞（20字內）" class="w-48 sm:w-56 bg-white border border-fuchsia-300 rounded-lg px-2.5 py-1 text-xs font-bold text-fuchsia-900" />
                                        <div class="flex items-center gap-1 ml-1">
                                            <button type="button" onclick="moveMusicQ(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded bg-white border border-gray-300 text-[11px] font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40" title="上移">↑</button>
                                            <button type="button" onclick="moveMusicQ(${idx}, 1)" ${idx === musicList.length - 1 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded bg-white border border-gray-300 text-[11px] font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40" title="下移">↓</button>
                                            <button type="button" onclick="deleteMusicQ(${idx})" class="text-xs text-red-600 hover:underline font-bold ml-1">刪除</button>
                                        </div>
                                    </div>
                                </div>
                                <input type="text" data-mq-idx="${idx}" data-field="question" value="${escapeHtml(mq.question || '')}" placeholder="請輸入音樂題目文字" class="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold text-gray-900" />
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                        <label class="block text-[10px] font-bold text-gray-500 mb-0.5">題目剪輯音檔（audioUrl）</label>
                                        <input type="text" data-mq-idx="${idx}" data-field="audioUrl" value="${escapeHtml(mq.audioUrl || '')}" placeholder="例如：./assets/music/song1-clip.mp3 或網址" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700" />
                                    </div>
                                    <div>
                                        <label class="block text-[10px] font-bold text-gray-500 mb-0.5">完整版音檔（fullAudioUrl）</label>
                                        <input type="text" data-mq-idx="${idx}" data-field="fullAudioUrl" value="${escapeHtml(mq.fullAudioUrl || '')}" placeholder="揭曉解答時播放的完整版音檔（選填）" class="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700" />
                                    </div>
                                </div>
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    ${['A', 'B', 'C', 'D'].map(optKey => `
                                        <div class="flex items-center gap-1.5">
                                            <span class="text-xs font-black w-5 text-center text-fuchsia-800">${optKey}</span>
                                            <input type="text" data-mq-idx="${idx}" data-opt="${optKey}" value="${escapeHtml((mq.options && mq.options[optKey]) || '')}" placeholder="選項 ${optKey}" class="flex-1 bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs text-gray-900" />
                                        </div>
                                    `).join('')}
                                </div>
                                <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-fuchsia-200/70">
                                    <span class="text-[11px] font-bold text-gray-700">正確答案：</span>
                                    <select data-mq-idx="${idx}" data-field="correctOption" class="bg-white border border-fuchsia-300 rounded-lg px-2.5 py-1 text-xs font-black text-fuchsia-900">
                                        ${['A', 'B', 'C', 'D'].map(k => `<option value="${k}" ${(mq.correctOption || mq.answer || 'A') === k ? 'selected' : ''}>選項 ${k}</option>`).join('')}
                                    </select>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    <div class="flex justify-between items-center gap-2 mt-4 pt-3 border-t border-gray-200">
                        <div class="flex flex-wrap gap-1.5">
                            <button onclick="addMusicQ()" class="px-3 py-2 bg-fuchsia-600 hover:bg-fuchsia-700 text-white font-bold rounded-xl text-xs">+ 新增音樂題</button>
                            <button onclick="setAllMusicQEnabled(true)" class="px-2.5 py-2 bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-900 border border-fuchsia-300 font-bold rounded-xl text-xs">全選</button>
                            <button onclick="setAllMusicQEnabled(false)" class="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 font-bold rounded-xl text-xs">取消全選</button>
                            <button onclick="if(confirm('確定要將「音樂猜歌題庫」還原為預設值嗎？目前的自訂修改將會被覆蓋。')) resetDefaultMusicQ()" class="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs">還原預設</button>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="toggleMusicEditModal(false)" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl text-xs">取消</button>
                            <button onclick="saveMusicQuestions()" class="px-5 py-2 bg-fuchsia-600 hover:bg-fuchsia-700 text-white font-black rounded-xl text-xs shadow">💾 儲存並同步</button>
                        </div>
                    </div>
                </div>
            </div>
        ` : ''}

        ${state.showRosterModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-emerald-600 rounded-3xl p-6 max-w-3xl w-full shadow-2xl flex flex-col max-h-[90vh]">
                    <div class="flex justify-between items-center mb-3 pb-3 border-b border-gray-200">
                        <div>
                            <h3 class="text-lg font-black text-emerald-900">👥 在職人員名單管理（共 ${rosterList.length} 人）</h3>
                            <p class="text-[11px] text-gray-500">支持批次貼上（格式：部門,姓名,桌號 每行一筆）或逐筆編輯</p>
                        </div>
                        <button onclick="toggleRosterModal(false)" class="text-gray-400 hover:text-gray-900 font-black">✕</button>
                    </div>
                    <div class="mb-3 p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2">
                        <div class="text-xs font-black text-emerald-900">📋 批次匯入名單（可從 Excel 直接複製三欄貼上）</div>
                        <textarea id="roster-bulk-input" rows="3" placeholder="範例：&#10;台中總公司,王大明,第 1 桌&#10;新竹辦事處,陳志豪,第 2 桌" class="w-full bg-white border border-emerald-300 rounded-xl p-2 text-xs font-mono text-gray-800"></textarea>
                        <div class="flex justify-end gap-2">
                            <button onclick="importBulkRoster(false)" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs">追加匯入</button>
                            <button onclick="importBulkRoster(true)" class="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs">覆蓋整份名單</button>
                        </div>
                    </div>
                    <div id="edit-roster-list" class="overflow-y-auto space-y-2 pr-2 flex-1">
                        ${rosterList.map((emp, idx) => `
                            <div class="grid grid-cols-12 gap-2 items-center bg-gray-50 p-2 rounded-xl border border-gray-200">
                                <span class="col-span-1 text-center text-xs font-black text-gray-400">${idx + 1}</span>
                                <input type="text" data-r-idx="${idx}" data-field="dept" value="${escapeHtml(emp.dept)}" placeholder="部門" class="col-span-3 bg-white border border-gray-300 rounded-lg px-2 py-1 text-xs font-bold text-gray-800" />
                                <input type="text" data-r-idx="${idx}" data-field="name" value="${escapeHtml(emp.name)}" placeholder="姓名" class="col-span-2 bg-white border border-gray-300 rounded-lg px-2 py-1 text-xs font-black text-gray-900" />
                                <input type="text" data-r-idx="${idx}" data-field="group" value="${escapeHtml(emp.group || '')}" placeholder="桌號/組別" class="col-span-3 bg-white border border-gray-300 rounded-lg px-2 py-1 text-xs text-gray-700" />
                                <label class="col-span-2 flex items-center justify-center gap-1 text-[11px] font-bold ${emp.excludeFromAwards ? 'text-amber-700' : 'text-gray-600'} cursor-pointer" title="勾選後仍可答題，但最終結算獎項時自動排除">
                                    <input type="checkbox" data-r-idx="${idx}" data-field="excludeFromAwards" ${emp.excludeFromAwards ? 'checked' : ''} class="rounded border-gray-300 text-amber-600 focus:ring-amber-500" />
                                    排除結算
                                </label>
                                <button onclick="deleteRosterRow(${idx})" class="col-span-1 text-xs text-red-600 hover:underline font-bold">刪</button>
                            </div>
                        `).join('')}
                    </div>
                    <div class="flex justify-between items-center gap-2 mt-4 pt-3 border-t border-gray-200">
                        <div class="flex gap-2">
                            <button onclick="addRosterRow()" class="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs">+ 新增一人</button>
                            <button onclick="if(confirm('確定要將「參賽人員名單」還原為預設名單嗎？')) resetDefaultRoster()" class="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs">還原預設名單</button>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="toggleRosterModal(false)" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl text-xs">取消</button>
                            <button onclick="saveRosterList()" class="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-black rounded-xl text-xs shadow">💾 儲存並同步</button>
                        </div>
                    </div>
                </div>
            </div>
        ` : ''}

        ${state.showRulesModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-indigo-600 rounded-3xl p-6 max-w-2xl w-full shadow-2xl flex flex-col max-h-[90vh]">
                    <div class="flex justify-between items-center mb-3 pb-3 border-b border-gray-200">
                        <h3 class="text-lg font-black text-indigo-900">📜 編輯遊戲規則說明</h3>
                        <button onclick="toggleRulesModal(false)" class="text-gray-400 hover:text-gray-900 font-black">✕</button>
                    </div>
                    <div class="overflow-y-auto space-y-3 pr-2 flex-1 text-xs">
                        <div>
                            <label class="block font-black text-gray-700 mb-1">活動主標題</label>
                            <input type="text" id="rule-title" value="${escapeHtml(rules.title)}" class="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 font-bold text-gray-900" />
                        </div>
                        <div>
                            <label class="block font-black text-gray-700 mb-1">正規題計分方式</label>
                            <textarea id="rule-scoring" rows="2" class="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-gray-900">${escapeHtml(rules.scoringRule)}</textarea>
                        </div>
                        <div>
                            <label class="block font-black text-gray-700 mb-1">犯規／偷跑判定</label>
                            <textarea id="rule-foul" rows="2" class="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-gray-900">${escapeHtml(rules.foulRule)}</textarea>
                        </div>
                        <div>
                            <label class="block font-black text-gray-700 mb-1">活動流程說明</label>
                            <textarea id="rule-flow" rows="2" class="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-gray-900">${escapeHtml(rules.flowRule)}</textarea>
                        </div>
                        <div>
                            <label class="block font-black text-gray-700 mb-1">參賽注意事項</label>
                            <textarea id="rule-notes" rows="2" class="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-gray-900">${escapeHtml(rules.notes)}</textarea>
                        </div>
                        <hr class="border-gray-200" />
                        <div>
                            <label class="block font-black text-amber-800 mb-1">加分題規則標題</label>
                            <input type="text" id="rule-bonus-title" value="${escapeHtml(rules.bonusTitle)}" class="w-full bg-amber-50/50 border border-amber-300 rounded-xl px-3 py-2 font-bold text-gray-900" />
                        </div>
                        <div>
                            <label class="block font-black text-amber-800 mb-1">加分題計分說明</label>
                            <textarea id="rule-bonus-scoring" rows="2" class="w-full bg-amber-50/50 border border-amber-300 rounded-xl px-3 py-2 text-gray-900">${escapeHtml(rules.bonusScoringRule)}</textarea>
                        </div>
                        <div>
                            <label class="block font-black text-amber-800 mb-1">加分題模式 A/B/C 說明</label>
                            <textarea id="rule-bonus-mode" rows="2" class="w-full bg-amber-50/50 border border-amber-300 rounded-xl px-3 py-2 text-gray-900">${escapeHtml(rules.bonusModeRule)}</textarea>
                        </div>
                        <div>
                            <label class="block font-black text-amber-800 mb-1">加分題注意事項</label>
                            <textarea id="rule-bonus-notes" rows="2" class="w-full bg-amber-50/50 border border-amber-300 rounded-xl px-3 py-2 text-gray-900">${escapeHtml(rules.bonusNotes)}</textarea>
                        </div>
                    </div>
                    <div class="flex justify-between items-center gap-2 mt-4 pt-3 border-t border-gray-200">
                        <button onclick="if(confirm('確定要將「遊戲規則」還原為預設規則嗎？')) resetDefaultGameRules()" class="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs">還原預設規則</button>
                        <div class="flex gap-2">
                            <button onclick="toggleRulesModal(false)" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl text-xs">取消</button>
                            <button onclick="saveGameRulesModal()" class="px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-black rounded-xl text-xs shadow">💾 儲存並同步</button>
                        </div>
                    </div>
                </div>
            </div>
        ` : ''}

        ${state.showAwardsModal ? `
            <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-rose-600 rounded-3xl p-6 max-w-lg w-full shadow-2xl flex flex-col max-h-[85vh]">
                    <div class="flex justify-between items-center mb-3 pb-3 border-b border-gray-200">
                        <div>
                            <h3 class="text-lg font-black text-rose-900">🏆 獎項名次設定</h3>
                            <p class="text-[11px] text-gray-500">
                                目前大螢幕顯示：<span class="font-black ${state.displayVersion === 2 ? 'text-red-600' : 'text-[#2563eb]'}">${state.displayVersion === 2 ? '第二版（V2）' : '第一版（V1）'}</span>
                            </p>
                        </div>
                        <button onclick="toggleAwardsModal(false)" class="text-gray-400 hover:text-gray-900 font-black">✕</button>
                    </div>

                    <div class="grid grid-cols-2 gap-2 mb-3">
                        <button
                            type="button"
                            onclick="switchAwardsEditVersion(1)"
                            class="py-2 px-3 rounded-xl border-2 text-xs font-black transition ${editingVer === 1 ? 'bg-[#2563eb] border-[#1e3a5f] text-white shadow' : 'bg-white border-slate-200 text-gray-600 hover:bg-slate-50'}"
                        >${editingVer === 1 ? '✏️ ' : ''}編輯第一版（V1）</button>
                        <button
                            type="button"
                            onclick="switchAwardsEditVersion(2)"
                            class="py-2 px-3 rounded-xl border-2 text-xs font-black transition ${editingVer === 2 ? 'bg-red-600 border-red-700 text-white shadow' : 'bg-white border-slate-200 text-gray-600 hover:bg-slate-50'}"
                        >${editingVer === 2 ? '✏️ ' : ''}編輯第二版（V2）</button>
                    </div>

                    <div id="edit-awards-list" class="overflow-y-auto space-y-2 pr-2 flex-1">
                        ${awardsList.map((aw, idx) => `
                            <div class="flex items-center gap-2 ${editingVer === 2 ? 'bg-red-50/50 border-red-200' : 'bg-rose-50/50 border-rose-200'} p-2.5 rounded-xl border">
                                <span class="text-xs font-black text-rose-800 shrink-0">第</span>
                                <input type="number" data-aw-idx="${idx}" data-field="rank" min="1" value="${aw.rank}" class="w-16 bg-white border border-rose-300 rounded-lg px-2 py-1 text-xs font-black text-center text-gray-900" />
                                <span class="text-xs font-black text-rose-800 shrink-0">名：</span>
                                <input type="text" data-aw-idx="${idx}" data-field="name" value="${escapeHtml(aw.name)}" placeholder="獎項名稱（如：頭獎現金）" class="flex-1 bg-white border border-rose-300 rounded-lg px-2.5 py-1 text-xs font-bold text-gray-900" />
                                <button onclick="deleteAwardRow(${idx})" class="text-xs text-red-600 hover:underline font-bold">刪</button>
                            </div>
                        `).join('')}
                    </div>
                    <div class="flex justify-between items-center gap-2 mt-4 pt-3 border-t border-gray-200">
                        <div class="flex gap-2">
                            <button onclick="addAwardRow()" class="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs">+ 新增名次</button>
                            <button onclick="if(confirm('確定要將「此版本獎項設定」還原為預設值嗎？')) resetDefaultAwards()" class="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-xs">還原此版預設</button>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="toggleAwardsModal(false)" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl text-xs">取消</button>
                            <button onclick="saveAwardsModal()" class="px-5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-black rounded-xl text-xs shadow">💾 儲存並同步</button>
                        </div>
                    </div>
                </div>
            </div>
        ` : ''}
    
        ${state.showCloudBundleModal ? `
            <div class="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div class="bg-white border-2 border-[#1e3a5f] rounded-3xl p-6 max-w-2xl w-full shadow-2xl relative">
                    <button type="button" onclick="toggleCloudBundleModal(false)" class="absolute top-4 right-4 text-gray-400 hover:text-gray-900 font-black">✕</button>
                    <h3 class="text-lg font-black text-[#1e3a5f] mb-1">☁️ 雲端完整活動套件</h3>
                    <p class="text-xs text-gray-500 mb-4">存入與套用皆包含總覽內所有設定（正規題庫、測試題庫與罰分、加分題、音樂題庫、人員名單、遊戲規則、獎項 V1/V2）</p>
                    ${renderCloudLibraryBar("bundle", "完整活動套件")}
                    <div class="flex justify-end mt-4">
                        <button type="button" onclick="toggleCloudBundleModal(false)" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl text-xs">關閉</button>
                    </div>
                </div>
            </div>
        ` : ''}
    `;
}

export function bindModalGlobals(renderFn) {
    window.toggleCloudBundleModal = (show) => {
        state.showCloudBundleModal = typeof show === 'boolean' ? show : !state.showCloudBundleModal;
        renderFn();
        if (state.showCloudBundleModal && typeof window.cloudRefreshPresets === 'function') {
            window.cloudRefreshPresets('bundle');
        }
    };
    window.toggleQR = (show, targetRole = 'player') => {
        if (typeof show === 'boolean') {
            state.showQR = show;
        } else {
            state.showQR = !state.showQR;
        }
        if (targetRole) {
            state.qrTargetRole = targetRole;
        }
        renderFn();
    };

    let wifiSyncTimer = null;
    window.updateHotelWifiField = (field, value) => {
        if (!state.hotelWifi) state.hotelWifi = { ssid: '', password: '' };
        state.hotelWifi[field] = value;
        clearTimeout(wifiSyncTimer);
        wifiSyncTimer = setTimeout(() => {
            syncHotelWifi();
        }, 300);
    };

    window.togglePasswordModal = (show) => {
        state.showPasswordModal = typeof show === 'boolean' ? show : !state.showPasswordModal;
        state.passwordChangeError = '';
        renderFn();
    };

    window.saveNewConsolePassword = async () => {
        const oldPwd = (document.getElementById('pwd-old')?.value || '').trim();
        const newPwd = (document.getElementById('pwd-new')?.value || '').trim();
        const confirmPwd = (document.getElementById('pwd-confirm')?.value || '').trim();
        if (oldPwd !== state.consolePassword) {
            state.passwordChangeError = '目前密碼輸入不正確！';
            renderFn();
            return;
        }
        if (newPwd.length < 4) {
            state.passwordChangeError = '新密碼長度至少需 4 碼！';
            renderFn();
            return;
        }
        if (newPwd !== confirmPwd) {
            state.passwordChangeError = '兩次輸入的新密碼不一致！';
            renderFn();
            return;
        }
        state.consolePassword = newPwd;
        state.passwordChangeError = '';
        state.showPasswordModal = false;
        await syncConsolePassword();
        alert('控制台密碼已更新並同步！');
        renderFn();
    };

    window.toggleEditorHubModal = (show) => {
        state.showEditorHubModal = typeof show === 'boolean' ? show : !state.showEditorHubModal;
        renderFn();
    };

    const modalSnapshots = {};
    const deepClone = (obj) => {
        try { return JSON.parse(JSON.stringify(obj)); } catch (_) { return obj; }
    };
    const saveSnapshot = (key) => {
        if (key === 'questions') modalSnapshots.questions = deepClone(state.questions);
        else if (key === 'test') {
            modalSnapshots.test = deepClone(state.testQuestions);
            modalSnapshots.testFoulPenalty = state.testFoulPenalty;
        } else if (key === 'bonus') modalSnapshots.bonus = deepClone(state.bonusQuestions);
        else if (key === 'music') modalSnapshots.music = deepClone(state.musicQuestions);
        else if (key === 'roster') modalSnapshots.roster = deepClone(state.roster);
        else if (key === 'rules') modalSnapshots.rules = deepClone(state.gameRules);
        else if (key === 'awards') {
            modalSnapshots.awardsV1 = deepClone(state.awardsV1);
            modalSnapshots.awardsV2 = deepClone(state.awardsV2);
        }
    };
    const restoreSnapshot = (key) => {
        if (key === 'questions' && modalSnapshots.questions !== undefined) {
            state.questions = modalSnapshots.questions;
            delete modalSnapshots.questions;
        } else if (key === 'test' && modalSnapshots.test !== undefined) {
            state.testQuestions = modalSnapshots.test;
            state.testFoulPenalty = modalSnapshots.testFoulPenalty;
            delete modalSnapshots.test;
            delete modalSnapshots.testFoulPenalty;
        } else if (key === 'bonus' && modalSnapshots.bonus !== undefined) {
            state.bonusQuestions = modalSnapshots.bonus;
            delete modalSnapshots.bonus;
        } else if (key === 'music' && modalSnapshots.music !== undefined) {
            state.musicQuestions = modalSnapshots.music;
            delete modalSnapshots.music;
        } else if (key === 'roster' && modalSnapshots.roster !== undefined) {
            state.roster = modalSnapshots.roster;
            delete modalSnapshots.roster;
        } else if (key === 'rules' && modalSnapshots.rules !== undefined) {
            state.gameRules = modalSnapshots.rules;
            delete modalSnapshots.rules;
        } else if (key === 'awards' && modalSnapshots.awardsV1 !== undefined) {
            state.awardsV1 = modalSnapshots.awardsV1;
            state.awardsV2 = modalSnapshots.awardsV2;
            delete modalSnapshots.awardsV1;
            delete modalSnapshots.awardsV2;
        }
    };
    const clearSnapshot = (key) => {
        if (key === 'test') { delete modalSnapshots.test; delete modalSnapshots.testFoulPenalty; }
        else if (key === 'awards') { delete modalSnapshots.awardsV1; delete modalSnapshots.awardsV2; }
        else { delete modalSnapshots[key]; }
    };

    window.openHubSubModal = (sub) => {
        saveSnapshot(sub);
        state.showEditorHubModal = false;
        if (sub === 'questions') state.showEditModal = true;
        else if (sub === 'test') state.showTestEditModal = true;
        else if (sub === 'bonus') state.showBonusEditModal = true;
        else if (sub === 'music') state.showMusicEditModal = true;
        else if (sub === 'roster') state.showRosterModal = true;
        else if (sub === 'rules') state.showRulesModal = true;
        else if (sub === 'awards') {
            state.editingAwardsVersion = state.displayVersion === 2 ? 2 : 1;
            state.showAwardsModal = true;
        }
        renderFn();
    };

    // 正規題庫編輯
    window.toggleEditModal = (show) => {
        const next = typeof show === 'boolean' ? show : !state.showEditModal;
        if (next && !state.showEditModal) saveSnapshot('questions');
        else if (!next && state.showEditModal) restoreSnapshot('questions');
        state.showEditModal = next;
        renderFn();
    };

    function collectRegularQFromDom() {
        const list = normalizeQuestions(state.questions);
        document.querySelectorAll('#edit-q-list [data-q-idx]').forEach(el => {
            const idx = parseInt(el.dataset.qIdx, 10);
            if (!list[idx]) return;
            if (el.dataset.opt) {
                list[idx].options[el.dataset.opt] = el.value;
            } else if (el.dataset.optImg) {
                if (!list[idx].optionImages) list[idx].optionImages = { A: '', B: '', C: '', D: '' };
                list[idx].optionImages[el.dataset.optImg] = el.value;
            } else if (el.dataset.optRevealImg) {
                if (!list[idx].optionRevealImages) list[idx].optionRevealImages = { A: '', B: '', C: '', D: '' };
                list[idx].optionRevealImages[el.dataset.optRevealImg] = el.value;
            } else if (el.dataset.field) {
                list[idx][el.dataset.field] = el.type === 'checkbox' ? Boolean(el.checked) : el.value;
            }
        });
        state.questions = list;
        return list;
    }

    window.setRegularQFixedOrder = (idx, val) => {
    const list = state.editingQuestions;
    if (!Array.isArray(list) || !list[idx]) return;
    const raw = String(val || '').trim();
    if (!raw) {
        list[idx].fixedOrder = null;
        return;
    }
    const num = Math.max(1, Math.min(list.length, Math.floor(Number(raw))));
    list[idx].fixedOrder = Number.isFinite(num) ? num : null;
};

window.toggleRegularQEnabled = (idx, checked) => {
        const list = collectRegularQFromDom();
        if (list[idx]) list[idx].enabled = Boolean(checked);
        renderFn();
    };

    window.setAllRegularQEnabled = (flag) => {
        const list = collectRegularQFromDom();
        list.forEach(q => { q.enabled = Boolean(flag); });
        renderFn();
    };

    window.addRegularQ = () => {
        const list = collectRegularQFromDom();
        list.push({
            id: Date.now(),
            enabled: true,
            question: "新題目內容",
            imageUrl: "",
            audioUrl: "",
            options: { A: "選項 A", B: "選項 B", C: "選項 C", D: "選項 D" },
            correctOption: "A"
        });
        state.questions = list;
        renderFn();
    };

    window.deleteRegularQ = (idx) => {
        const list = collectRegularQFromDom();
        if (list.length <= 1) { alert('至少需保留 1 題！'); return; }
        list.splice(idx, 1);
        state.questions = list;
        renderFn();
    };

    window.moveRegularQ = (idx, dir) => {
        const list = collectRegularQFromDom();
        const target = idx + dir;
        if (target < 0 || target >= list.length) return;
        [list[idx], list[target]] = [list[target], list[idx]];
        state.questions = list;
        renderFn();
    };

    window.resetDefaultRegularQ = () => {
        if (!confirm('確定要還原為預設正規題庫嗎？')) return;
        state.questions = defaultQuestions.slice();
        renderFn();
    };

    window.saveRegularQuestions = async () => {
        const list = normalizeQuestions(collectRegularQFromDom());
        clearSnapshot('questions');
        state.questions = list;
        state.activeQuestions = null;
        state.showEditModal = false;
        await syncQuestions(false);
        renderFn();
    };

    // 測試題庫編輯
    window.toggleTestEditModal = (show) => {
        const next = typeof show === 'boolean' ? show : !state.showTestEditModal;
        if (next && !state.showTestEditModal) saveSnapshot('test');
        else if (!next && state.showTestEditModal) restoreSnapshot('test');
        state.showTestEditModal = next;
        renderFn();
    };

    function collectTestQFromDom() {
        const list = normalizeQuestions(state.testQuestions, defaultTestQuestions);
        document.querySelectorAll('#edit-test-q-list [data-tq-idx]').forEach(el => {
            const idx = parseInt(el.dataset.tqIdx, 10);
            if (!list[idx]) return;
            if (el.dataset.opt) {
                list[idx].options[el.dataset.opt] = el.value;
            } else if (el.dataset.field) {
                list[idx][el.dataset.field] = el.type === 'checkbox' ? Boolean(el.checked) : el.value;
            }
        });
        const penaltyEl = document.getElementById('test-foul-penalty-input');
        if (penaltyEl) {
            state.testFoulPenalty = normalizeTestFoulPenalty(penaltyEl.value);
        }
        state.testQuestions = list;
        return list;
    }

    window.toggleTestQEnabled = (idx, checked) => {
        const list = collectTestQFromDom();
        if (list[idx]) list[idx].enabled = Boolean(checked);
        renderFn();
    };

    window.setAllTestQEnabled = (flag) => {
        const list = collectTestQFromDom();
        list.forEach(q => { q.enabled = Boolean(flag); });
        renderFn();
    };

    window.addTestQ = () => {
        const list = collectTestQFromDom();
        list.push({
            id: Date.now(),
            enabled: true,
            question: "【新測試題】請選出正確選項",
            imageUrl: "",
            audioUrl: "",
            options: { A: "選項 A", B: "選項 B", C: "選項 C", D: "選項 D" },
            correctOption: "A"
        });
        state.testQuestions = list;
        renderFn();
    };

    window.deleteTestQ = (idx) => {
        const list = collectTestQFromDom();
        if (list.length <= 1) { alert('至少需保留 1 題測試題！'); return; }
        list.splice(idx, 1);
        state.testQuestions = list;
        renderFn();
    };

    window.resetDefaultTestQ = () => {
        if (!confirm('確定要還原為預設測試題庫嗎？')) return;
        state.testQuestions = defaultTestQuestions.slice();
        renderFn();
    };

    window.saveTestQuestions = async () => {
        const list = normalizeQuestions(collectTestQFromDom(), defaultTestQuestions);
        clearSnapshot('test');
        state.testQuestions = list;
        state.showTestEditModal = false;
        await syncQuestions('TEST');
        renderFn();
    };

    // 加分題庫編輯
    window.toggleBonusEditModal = (show) => {
        const next = typeof show === 'boolean' ? show : !state.showBonusEditModal;
        if (next && !state.showBonusEditModal) saveSnapshot('bonus');
        else if (!next && state.showBonusEditModal) restoreSnapshot('bonus');
        state.showBonusEditModal = next;
        renderFn();
    };

    function collectBonusQFromDom() {
        const list = normalizeBonusQuestions(state.bonusQuestions);
        document.querySelectorAll('#edit-bonus-list [data-bq-idx]').forEach(el => {
            const idx = parseInt(el.dataset.bqIdx, 10);
            if (!list[idx]) return;
            if (el.dataset.opt) {
                list[idx].options[el.dataset.opt] = el.value;
            } else if (el.dataset.field) {
                if (el.dataset.field === 'bonusPoints') {
                    list[idx].bonusPoints = Math.max(0, parseInt(el.value, 10) || 0);
                } else {
                    list[idx][el.dataset.field] = el.type === 'checkbox' ? Boolean(el.checked) : el.value;
                }
            }
        });
        state.bonusQuestions = list;
        return list;
    }

    window.changeBonusModeInline = (idx, nextMode) => {
        const list = collectBonusQFromDom();
        if (list[idx]) {
            list[idx].mode = nextMode;
            list[idx].specificTarget = '';
        }
        renderFn();
    };

    window.changeBonusTargetModeInline = (idx, nextTargetMode) => {
        const list = collectBonusQFromDom();
        if (list[idx]) {
            list[idx].targetMode = nextTargetMode;
        }
        renderFn();
    };

    window.toggleBonusQEnabled = (idx, checked) => {
        const list = collectBonusQFromDom();
        if (list[idx]) list[idx].enabled = Boolean(checked);
        renderFn();
    };

    window.setAllBonusQEnabled = (flag) => {
        const list = collectBonusQFromDom();
        list.forEach(q => { q.enabled = Boolean(flag); });
        renderFn();
    };

    window.addBonusQ = () => {
        const list = collectBonusQFromDom();
        list.push({
            id: Date.now(),
            enabled: true,
            mode: "A",
            question: "【新加分題】請投下你神聖的一票！",
            imageUrl: "",
            audioUrl: "",
            bonusPoints: DEFAULT_BONUS_POINTS,
            options: { A: "選項 A", B: "選項 B", C: "選項 C", D: "選項 D" },
            targetMode: "MAJORITY",
            specificTarget: "",
            customGroups: ""
        });
        state.bonusQuestions = list;
        renderFn();
    };

    window.deleteBonusQ = (idx) => {
        const list = collectBonusQFromDom();
        if (list.length <= 1) { alert('至少需保留 1 題加分題！'); return; }
        list.splice(idx, 1);
        state.bonusQuestions = list;
        renderFn();
    };

    window.resetDefaultBonusQ = () => {
        if (!confirm('確定要還原為預設加分題庫嗎？')) return;
        state.bonusQuestions = defaultBonusQuestions.slice();
        renderFn();
    };

    window.saveBonusQuestions = async () => {
        const list = normalizeBonusQuestions(collectBonusQFromDom());
        clearSnapshot('bonus');
        state.bonusQuestions = list;
        state.showBonusEditModal = false;
        await syncQuestions('BONUS');
        renderFn();
    };

    // 音樂題庫編輯
    window.toggleMusicEditModal = (show) => {
        const next = typeof show === 'boolean' ? show : !state.showMusicEditModal;
        if (next && !state.showMusicEditModal) saveSnapshot('music');
        else if (!next && state.showMusicEditModal) restoreSnapshot('music');
        state.showMusicEditModal = next;
        renderFn();
    };

    function collectMusicQFromDom() {
        const list = normalizeMusicQuestions(state.musicQuestions);
        document.querySelectorAll('#edit-music-list [data-mq-idx]').forEach(el => {
            const idx = parseInt(el.dataset.mqIdx, 10);
            if (!list[idx]) return;
            if (el.dataset.opt) {
                if (!list[idx].options) list[idx].options = { A: '', B: '', C: '', D: '' };
                list[idx].options[el.dataset.opt] = el.value;
            } else if (el.dataset.field) {
                list[idx][el.dataset.field] = el.type === 'checkbox' ? Boolean(el.checked) : el.value;
            }
        });
        state.musicQuestions = list;
        return list;
    }

    window.toggleMusicQEnabled = (idx, checked) => {
        const list = collectMusicQFromDom();
        if (list[idx]) list[idx].enabled = Boolean(checked);
        renderFn();
    };

    window.setAllMusicQEnabled = (flag) => {
        const list = collectMusicQFromDom();
        list.forEach(q => { q.enabled = Boolean(flag); });
        renderFn();
    };

    window.moveMusicQ = (idx, dir) => {
        const list = collectMusicQFromDom();
        const targetIdx = idx + dir;
        if (targetIdx < 0 || targetIdx >= list.length) return;
        const temp = list[idx];
        list[idx] = list[targetIdx];
        list[targetIdx] = temp;
        state.musicQuestions = list;
        renderFn();
    };

    window.addMusicQ = () => {
        const list = collectMusicQFromDom();
        list.push({
            id: Date.now(),
            enabled: true,
            hint: "神秘歌曲",
            question: "【音樂猜歌】請聽前奏猜出這首歌！",
            audioUrl: "",
            fullAudioUrl: "",
            options: { A: "選項 A", B: "選項 B", C: "選項 C", D: "選項 D" },
            correctOption: "A"
        });
        state.musicQuestions = list;
        renderFn();
    };

    window.deleteMusicQ = (idx) => {
        const list = collectMusicQFromDom();
        if (list.length <= 1) { alert('至少需保留 1 題音樂題！'); return; }
        list.splice(idx, 1);
        state.musicQuestions = list;
        renderFn();
    };

    window.resetDefaultMusicQ = () => {
        if (!confirm('確定要還原為預設音樂題庫嗎？')) return;
        state.musicQuestions = defaultMusicQuestions.slice();
        renderFn();
    };

    window.saveMusicQuestions = async () => {
        const list = normalizeMusicQuestions(collectMusicQFromDom());
        clearSnapshot('music');
        state.musicQuestions = list;
        state.showMusicEditModal = false;
        await syncQuestions('MUSIC');
        renderFn();
    };

    // 名單編輯
    window.toggleRosterModal = (show) => {
        const next = typeof show === 'boolean' ? show : !state.showRosterModal;
        if (next && !state.showRosterModal) saveSnapshot('roster');
        else if (!next && state.showRosterModal) restoreSnapshot('roster');
        state.showRosterModal = next;
        renderFn();
    };

    function collectRosterFromDom() {
        const list = normalizeRoster(state.roster);
        document.querySelectorAll('#edit-roster-list [data-r-idx]').forEach(el => {
            const idx = parseInt(el.dataset.rIdx, 10);
            if (!list[idx]) return;
            const field = el.dataset.field;
            list[idx][field] = (el.type === 'checkbox') ? Boolean(el.checked) : el.value;
        });
        state.roster = list;
        return list;
    }

    window.importBulkRoster = (overwrite) => {
        const raw = (document.getElementById('roster-bulk-input')?.value || '').trim();
        if (!raw) { alert('請先貼上名單內容！'); return; }
        const parsed = raw.split(/\r?\n/).map((line, i) => {
            const parts = line.split(/[\t,，]+/).map(s => s.trim());
            if (parts.length === 1 && parts[0]) {
                return { id: `emp_${Date.now()}_${i}`, dept: '未填寫', name: parts[0], group: '' };
            }
            const dept = parts[0] || '未填寫';
            const name = parts[1] || '';
            const group = parts[2] || '';
            if (!name) return null;
            return { id: buildIdentityKey(name, dept), dept, name, group };
        }).filter(Boolean);

        if (parsed.length === 0) { alert('未能解析出有效姓名，請檢查格式！'); return; }
        const current = overwrite ? [] : collectRosterFromDom();
        state.roster = normalizeRoster([...current, ...parsed]);
        renderFn();
    };

    window.addRosterRow = () => {
        const list = collectRosterFromDom();
        list.push({ id: `emp_${Date.now()}`, dept: "台中總公司", name: "", group: "第 1 桌", excludeFromAwards: false });
        state.roster = list;
        renderFn();
    };

    window.deleteRosterRow = (idx) => {
        const list = collectRosterFromDom();
        list.splice(idx, 1);
        state.roster = list;
        renderFn();
    };

    window.resetDefaultRoster = () => {
        if (!confirm('確定要還原為預設範例名單嗎？')) return;
        state.roster = defaultRoster.slice();
        renderFn();
    };

    window.saveRosterList = async () => {
        const list = normalizeRoster(collectRosterFromDom());
        clearSnapshot('roster');
        state.roster = list;
        state.showRosterModal = false;
        await syncRoster();
        renderFn();
    };

    // 遊戲規則編輯
    window.toggleRulesModal = (show) => {
        const next = typeof show === 'boolean' ? show : !state.showRulesModal;
        if (next && !state.showRulesModal) saveSnapshot('rules');
        else if (!next && state.showRulesModal) restoreSnapshot('rules');
        state.showRulesModal = next;
        renderFn();
    };

    window.resetDefaultGameRules = () => {
        if (!confirm('確定要還原為預設遊戲規則嗎？')) return;
        state.gameRules = { ...defaultGameRules };
        renderFn();
    };

    window.saveGameRulesModal = async () => {
        clearSnapshot('rules');
        state.gameRules = normalizeGameRules({
            title: document.getElementById('rule-title')?.value,
            scoringRule: document.getElementById('rule-scoring')?.value,
            foulRule: document.getElementById('rule-foul')?.value,
            flowRule: document.getElementById('rule-flow')?.value,
            notes: document.getElementById('rule-notes')?.value,
            bonusTitle: document.getElementById('rule-bonus-title')?.value,
            bonusScoringRule: document.getElementById('rule-bonus-scoring')?.value,
            bonusModeRule: document.getElementById('rule-bonus-mode')?.value,
            bonusNotes: document.getElementById('rule-bonus-notes')?.value
        });
        state.showRulesModal = false;
        await syncGameRules();
        renderFn();
    };

    // 獎項名次編輯（支援 V1 / V2 分開編輯）
    window.toggleAwardsModal = (show) => {
        const nextShow = typeof show === 'boolean' ? show : !state.showAwardsModal;
        if (nextShow && !state.showAwardsModal) {
            saveSnapshot('awards');
            state.editingAwardsVersion = state.displayVersion === 2 ? 2 : 1;
        } else if (!nextShow && state.showAwardsModal) {
            restoreSnapshot('awards');
        }
        state.showAwardsModal = nextShow;
        renderFn();
    };

    function collectAwardsFromDom() {
        const ver = state.editingAwardsVersion === 2 ? 2 : 1;
        const baseList = ver === 2
            ? normalizeAwards(state.awardsV2, defaultAwardsV2)
            : normalizeAwards(state.awardsV1, defaultAwards);

        document.querySelectorAll('#edit-awards-list [data-aw-idx]').forEach(el => {
            const idx = parseInt(el.dataset.awIdx, 10);
            if (!baseList[idx]) return;
            if (el.dataset.field === 'rank') {
                baseList[idx].rank = Math.max(1, parseInt(el.value, 10) || 1);
            } else {
                baseList[idx].name = el.value;
            }
        });

        if (ver === 2) {
            state.awardsV2 = baseList;
        } else {
            state.awardsV1 = baseList;
        }
        return baseList;
    }

    window.switchAwardsEditVersion = (nextVer) => {
        collectAwardsFromDom(); // 切換分頁前先保留當前輸入內容
        state.editingAwardsVersion = nextVer === 2 ? 2 : 1;
        renderFn();
    };

    window.addAwardRow = () => {
        const list = collectAwardsFromDom();
        list.push({ rank: list.length + 1, name: "幸運獎" });
        if (state.editingAwardsVersion === 2) state.awardsV2 = list;
        else state.awardsV1 = list;
        renderFn();
    };

    window.deleteAwardRow = (idx) => {
        const list = collectAwardsFromDom();
        list.splice(idx, 1);
        if (state.editingAwardsVersion === 2) state.awardsV2 = list;
        else state.awardsV1 = list;
        renderFn();
    };

    window.resetDefaultAwards = () => {
        const ver = state.editingAwardsVersion === 2 ? 2 : 1;
        if (!confirm(`確定要還原「第 ${ver === 2 ? '二' : '一'} 版（V${ver}）」為預設獎項嗎？`)) return;
        if (ver === 2) {
            state.awardsV2 = defaultAwardsV2.slice();
        } else {
            state.awardsV1 = defaultAwards.slice();
        }
        renderFn();
    };

    window.saveAwardsModal = async () => {
        collectAwardsFromDom();
        clearSnapshot('awards');
        state.showAwardsModal = false;
        await syncAwards();
        renderFn();
    };

    function getCategoryDataForCloud(category) {
        if (category === 'bundle') {
            return {
                questions: normalizeQuestions(state.questions, defaultQuestions),
                testQuestions: normalizeQuestions(state.testQuestions, defaultTestQuestions),
                testFoulPenalty: normalizeTestFoulPenalty(state.testFoulPenalty),
                bonusQuestions: normalizeBonusQuestions(state.bonusQuestions),
                musicQuestions: normalizeMusicQuestions(state.musicQuestions),
                roster: normalizeRoster(state.roster),
                gameRules: normalizeGameRules(state.gameRules),
                awardsV1: normalizeAwards(state.awardsV1, defaultAwards),
                awardsV2: normalizeAwards(state.awardsV2, defaultAwardsV2),
                displayVersion: state.displayVersion === 2 ? 2 : 1
            };
        }
        if (category === 'questions') return normalizeQuestions(state.questions, defaultQuestions);
        if (category === 'testQuestions') return normalizeQuestions(state.testQuestions, defaultTestQuestions);
        if (category === 'bonusQuestions') return normalizeBonusQuestions(state.bonusQuestions);
        if (category === 'musicQuestions') return normalizeMusicQuestions(state.musicQuestions);
        if (category === 'roster') return normalizeRoster(state.roster);
        if (category === 'gameRules') return normalizeGameRules(state.gameRules);
        if (category === 'awards') {
            return {
                awardsV1: normalizeAwards(state.awardsV1, defaultAwards),
                awardsV2: normalizeAwards(state.awardsV2, defaultAwardsV2),
                displayVersion: state.displayVersion === 2 ? 2 : 1
            };
        }
        return null;
    }

    async function applyCategoryDataFromCloud(category, data) {
        if (!data) return;
        if (category === 'bundle') {
            if (data.questions) state.questions = normalizeQuestions(data.questions, defaultQuestions);
            if (data.testQuestions) state.testQuestions = normalizeQuestions(data.testQuestions, defaultTestQuestions);
            if (data.testFoulPenalty !== undefined) state.testFoulPenalty = normalizeTestFoulPenalty(data.testFoulPenalty);
            if (data.bonusQuestions) state.bonusQuestions = normalizeBonusQuestions(data.bonusQuestions);
            if (data.musicQuestions) state.musicQuestions = normalizeMusicQuestions(data.musicQuestions);
            if (data.roster) state.roster = normalizeRoster(data.roster);
            if (data.gameRules) state.gameRules = normalizeGameRules(data.gameRules);
            if (data.awardsV1 || data.awardsV2 || data.awards) {
                state.awardsV1 = normalizeAwards(data.awardsV1 || data.awards, defaultAwards);
                state.awardsV2 = normalizeAwards(data.awardsV2 || data.awards, defaultAwardsV2);
                state.displayVersion = data.displayVersion === 2 ? 2 : 1;
                state.awards = state.displayVersion === 2 ? state.awardsV2.slice() : state.awardsV1.slice();
            }
            state.activeQuestions = null;
            await syncQuestions(false);
            await syncQuestions('TEST');
            await syncQuestions('BONUS');
            await syncQuestions('MUSIC');
            await syncRoster();
            await syncGameRules();
            await syncAwards();
            return;
        }
        if (!data) return;
        if (category === 'questions') {
            state.questions = normalizeQuestions(data, defaultQuestions);
            await syncQuestions(false);
        } else if (category === 'testQuestions') {
            state.testQuestions = normalizeQuestions(data, defaultTestQuestions);
            await syncQuestions('TEST');
        } else if (category === 'bonusQuestions') {
            state.bonusQuestions = normalizeBonusQuestions(data);
            await syncQuestions('BONUS');
        } else if (category === 'musicQuestions') {
            state.musicQuestions = normalizeMusicQuestions(data);
            await syncQuestions('MUSIC');
        } else if (category === 'roster') {
            state.roster = normalizeRoster(data);
            await syncRoster();
        } else if (category === 'gameRules') {
            state.gameRules = normalizeGameRules(data);
            await syncGameRules();
        } else if (category === 'awards') {
            state.awardsV1 = normalizeAwards(data.awardsV1 || data, defaultAwards);
            state.awardsV2 = normalizeAwards(data.awardsV2 || data, defaultAwardsV2);
            state.displayVersion = data.displayVersion === 2 ? 2 : 1;
            state.awards = state.displayVersion === 2 ? state.awardsV2.slice() : state.awardsV1.slice();
            await syncAwards();
        }
    }

    window.cloudRefreshPresets = async (category) => {
        const statusEl = document.getElementById(`cloud-preset-status-${category}`);
        const selEl = document.getElementById(`cloud-preset-select-${category}`);
        if (!window.cloudLibrary) return;
        if (statusEl) statusEl.textContent = '讀取中...';
        try {
            const list = await window.cloudLibrary.list(category);
            window.__cloudPresetsCache = window.__cloudPresetsCache || {};
            window.__cloudPresetsCache[category] = list;
            if (selEl) {
                selEl.innerHTML = '<option value="">— 選擇已存雲端版本 —</option>' + list.map(item => {
                    const dt = item.updatedAt ? new Date(item.updatedAt).toLocaleString() : '';
                    return `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title || item.id)} (${escapeHtml(dt)})</option>`;
                }).join('');
            }
            if (statusEl) statusEl.textContent = `已載入 ${list.length} 份雲端版本。`;
        } catch (err) {
            if (statusEl) statusEl.textContent = `讀取失敗：${err.message || err}`;
        }
    };

    window.cloudSavePreset = async (category, label) => {
        const selEl = document.getElementById(`cloud-preset-select-${category}`);
        const titleEl = document.getElementById(`cloud-preset-title-${category}`);
        const statusEl = document.getElementById(`cloud-preset-status-${category}`);
        if (!window.cloudLibrary) return;
        const presetId = selEl ? selEl.value : '';
        const title = (titleEl && titleEl.value.trim()) || (selEl && selEl.selectedIndex > 0 ? selEl.options[selEl.selectedIndex].text.split(' (')[0] : '');
        const data = getCategoryDataForCloud(category);
        try {
            const res = await window.cloudLibrary.saveWithConfirm({
                category,
                label,
                presetId: presetId || undefined,
                title,
                data,
                sourceRoom: state.roomCode
            });
            if (res.saved) {
                if (statusEl) statusEl.textContent = `已存回雲端：${res.preset.title}`;
                await window.cloudRefreshPresets(category);
            } else if (statusEl) {
                statusEl.textContent = res.reason === 'CANCELLED' ? '已取消存回雲端。' : '未完成存回雲端。';
            }
        } catch (err) {
            if (statusEl) statusEl.textContent = `存回失敗：${err.message || err}`;
            alert(`存回雲端失敗：${err.message || err}`);
        }
    };

    window.cloudApplyPreset = async (category) => {
        const selEl = document.getElementById(`cloud-preset-select-${category}`);
        const statusEl = document.getElementById(`cloud-preset-status-${category}`);
        const presetId = selEl ? selEl.value : '';
        if (!presetId) {
            alert('請先從下拉選單選擇一份雲端版本！');
            return;
        }
        const cache = (window.__cloudPresetsCache && window.__cloudPresetsCache[category]) || [];
        const found = cache.find(x => x.id === presetId);
        if (!found || !found.data) {
            alert('找不到該雲端版本資料，請先按「重新載入清單」。');
            return;
        }
        if (!confirm(`確定要將雲端版本「${found.title || found.id}」套用至目前房號 ${state.roomCode} 嗎？`)) return;
        await applyCategoryDataFromCloud(category, found.data);
        if (statusEl) statusEl.textContent = `已套用「${found.title || found.id}」至房號 ${state.roomCode}。`;
        renderFn();
    };

    window.cloudDeletePreset = async (category, label) => {
        const selEl = document.getElementById(`cloud-preset-select-${category}`);
        const statusEl = document.getElementById(`cloud-preset-status-${category}`);
        const presetId = selEl ? selEl.value : '';
        if (!presetId || !window.cloudLibrary) {
            alert('請先選擇要刪除的雲端版本！');
            return;
        }
        const cache = (window.__cloudPresetsCache && window.__cloudPresetsCache[category]) || [];
        const found = cache.find(x => x.id === presetId);
        try {
            const ok = await window.cloudLibrary.deleteWithConfirm({
                category,
                label,
                presetId,
                title: found ? found.title : presetId
            });
            if (ok) {
                if (statusEl) statusEl.textContent = '已刪除雲端版本。';
                await window.cloudRefreshPresets(category);
            }
        } catch (err) {
            alert(`刪除失敗：${err.message || err}`);
        }
    };

}

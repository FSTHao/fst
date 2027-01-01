export const DEFAULT_CONSOLE_PASSWORD = "FST20270122";
export const DEFAULT_BONUS_POINTS = 1000;
export const DEFAULT_TEST_FOUL_PENALTY = 200;
export const MIN_ZOOM_SCALE = 0.7;
export const MAX_ZOOM_SCALE = 1.6;
export const ZOOM_STEP = 0.1;

export const firebaseConfig = {
    apiKey: "AIzaSyAI2-HKPrsVAF17PGLRgrX6_NwVCSRpyVs",
    authDomain: "party-buzzer-cf654.firebaseapp.com",
    databaseURL: "https://party-buzzer-cf654-default-rtdb.firebaseio.com",
    projectId: "party-buzzer-cf654",
    storageBucket: "party-buzzer-cf654.firebasestorage.app",
    messagingSenderId: "689629787810",
    appId: "1:689629787810:web:ac03102de374fdb1fc89fb",
    measurementId: "G-8RRRNJEBTB"
};

export const defaultGameRules = {
    title: "FST 惠祥貿易尾牙即時互動搶答賽・遊戲規則",
    scoringRule: "正規題答對基本分 1,000 分＋速度加權最高 500 分；加分題為「現場驗算猜哪一桌」，猜中實際獲勝桌號另加自訂分數（預設 +1,000 分）",
    foulRule: "正規題「預告準備」階段提前偷按選項判定偷跑計 0 分；加分題為現場預測投票制，截止驗算前每人限投一票",
    flowRule: "主持人按「開始正規遊戲」進行搶答 → 可由控台隨時加開「加分題遊戲（現場驗算猜哪一桌）」 →「結束遊戲」頒獎",
    notes: "請使用手機掃描 QR Code 選擇部門與姓名登入，即使中途關閉視窗，重開登入同一身分即可接續累積積分。",
    bonusTitle: "⭐ 加分題・現場驗算猜哪一桌規則說明",
    bonusScoringRule: "主持人開放投票後，大家用手機預測「哪一桌」會贏得本題！投票完畢後由各桌派代表「現場驗算」（掏現金、秀步數、翻包包等），主持人確認實際獲勝桌號後，凡是猜中的人即可獲得本題加分（預設 +1,000 分），直接累加進總積分！",
    bonusModeRule: "本階段皆為桌號預測（模式 C），支援單一勝出桌或同分並列多桌；驗算期間禁止跨桌借錢、借物或偷灌票。",
    bonusNotes: "每題每人限投一票，送出後無法更改；請待主持人講解完畢並按下「開放全場投票」後再進行投票。"
};

export const defaultAwards = [
    { rank: 1, name: "特等獎" },
    { rank: 2, name: "頭獎" },
    { rank: 3, name: "貳獎" }
];

export const defaultAwardsV2 = [
    { rank: 1, name: "加碼特等獎" },
    { rank: 2, name: "加碼頭獎" },
    { rank: 3, name: "加碼貳獎" }
];

export const defaultRoster = [
    { id: "emp_01", name: "王大明", dept: "台中總公司", group: "第 1 桌" },
    { id: "emp_02", name: "林小美", dept: "台中總公司", group: "第 1 桌" },
    { id: "emp_03", name: "陳志豪", dept: "新竹辦事處", group: "第 2 桌" },
    { id: "emp_04", name: "張雅婷", dept: "台南辦事處", group: "第 3 桌" },
    { id: "emp_05", name: "李冠宇", dept: "高雄辦事處", group: "第 4 桌" }
];

export const defaultTestQuestions = [
    {
        id: 901,
        question: "【測試題 1】請等主持人喊「開放搶答」後，按下「選項 A」測試手機連線與計分！",
        imageUrl: "",
        audioUrl: "",
        options: { A: "選項 A（測試正解）", B: "選項 B", C: "選項 C", D: "選項 D" },
        correctOption: "A"
    },
    {
        id: 902,
        question: "【測試題 2】預告準備階段偷按會倒扣測試罰分喔！請選出本題正解「選項 C」",
        imageUrl: "",
        audioUrl: "",
        options: { A: "選項 A", B: "選項 B", C: "選項 C（測試正解）", D: "選項 D" },
        correctOption: "C"
    }
];

export const defaultQuestions = [
    {
        id: 1,
        question: "請問公司今年成立幾週年？",
        imageUrl: "",
        audioUrl: "",
        options: { A: "20 週年", B: "30 週年", C: "40 週年", D: "50 週年" },
        correctOption: "A"
    },
    {
        id: 2,
        question: "下列哪一個品牌是惠祥貿易的重要合作夥伴？",
        imageUrl: "",
        audioUrl: "",
        options: { A: "Apple", B: "THK / 東方馬達", C: "Nike", D: "Starbucks" },
        correctOption: "B"
    },
    {
        id: 3,
        question: "尾牙搶答大賽的計分方式為何？",
        imageUrl: "",
        audioUrl: "",
        options: { A: "只看答對人數", B: "答對優先並依作答秒數加權計分", C: "答錯也能加分", D: "隨機給分" },
        correctOption: "B"
    }
];

export const defaultBonusQuestions = [
    {
        id: 101,
        mode: "C",
        question: "【財力怪奇】哪一桌此刻『身上現金總額』最高？（硬幣也算，假鈔/冥紙/玩具鈔不算；禁止跨桌借錢！）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 102,
        mode: "C",
        question: "【財力怪奇】哪一桌『包包或口袋裡藏最多奇葩小物』？（如指甲剪、OK繃、感冒藥、奇異筆、怪吊飾，越冷門越加分）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 103,
        mode: "C",
        question: "【財力怪奇】哪一桌此刻『手機電量平均最低』？（瀕臨關機、紅字警告算大魔王，請現場亮出螢幕！）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 104,
        mode: "C",
        question: "【財力怪奇】哪一桌『隨身攜帶的證件/卡片總數』最多？（信用卡、悠遊卡、會員卡、識別證全算，發票不算！）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 105,
        mode: "C",
        question: "【冷門數據】哪一桌今天『喝最多杯含糖飲料或咖啡』？（包含早上到現在，歡迎現場互相爆料！）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 106,
        mode: "C",
        question: "【冷門數據】哪一桌『今天走的路最多』？（以手機步數為準，尾牙會場內來回走動也算！）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 107,
        mode: "C",
        question: "【冷門數據】哪一桌『身上穿戴最多件紅色／金色／亮晶晶』的東西？（襪子、內搭、飾品、髮圈、手機殼都算！）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 108,
        mode: "C",
        question: "【冷門數據】哪一桌『今天收到最多則訊息／通知』？（LINE、Email、簡訊、社群通知全算，未讀也算！）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 109,
        mode: "C",
        question: "【默契怪癖】哪一桌『最容易在沒人 cue 的情況下，突然集體做同一件事』？（如同時看手機、嘆氣、夾同一盤菜）",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    },
    {
        id: 110,
        mode: "C",
        question: "【默契怪癖】哪一桌『如果現在立刻湊出 10 樣不同顏色的物品』，最快能湊齊？",
        imageUrl: "",
        audioUrl: "",
        bonusPoints: DEFAULT_BONUS_POINTS,
        options: { A: "", B: "", C: "", D: "" },
        targetMode: "SPECIFIC",
        specificTarget: "",
        customGroups: "第 1 桌, 第 2 桌, 第 3 桌, 第 4 桌"
    }
];


export const MUSIC_SLOTS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const defaultMusicQuestions = [
    {
        id: 201,
        slot: "A",
        hint: "神秘歌曲",
        enabled: true,
        question: "【神秘歌曲 A】請問這首歌的歌名是？",
        audioUrl: "./assets/music_01.mp3",
        fullAudioUrl: "./assets/music_01_full.mp3",
        options: { A: "愛拚才會贏", B: "家後", C: "浪子回頭", D: "舞女" },
        correctOption: "A"
    },
    {
        id: 202,
        slot: "B",
        hint: "神秘歌曲",
        enabled: true,
        question: "【神秘歌曲 B】請問這首歌的歌名是？",
        audioUrl: "./assets/music_02.mp3",
        fullAudioUrl: "./assets/music_02_full.mp3",
        options: { A: "晴天", B: "稻香", C: "十年", D: "小幸運" },
        correctOption: "B"
    },
    {
        id: 203,
        slot: "C",
        hint: "神秘歌曲",
        enabled: true,
        question: "【神秘歌曲 C】請問這首歌的歌名是？",
        audioUrl: "./assets/music_03.mp3",
        fullAudioUrl: "./assets/music_03_full.mp3",
        options: { A: "想見你想見你想見你", B: "如果可以", C: "魚仔", D: "刻在我心底的名字" },
        correctOption: "A"
    },
    {
        id: 204,
        slot: "D",
        hint: "神秘歌曲",
        enabled: true,
        question: "【神秘歌曲 D】請問這首歌的歌名是？",
        audioUrl: "./assets/music_04.mp3",
        fullAudioUrl: "./assets/music_04_full.mp3",
        options: { A: "告白氣球", B: "小幸運", C: "體面", D: "光年之外" },
        correctOption: "A"
    },
    {
        id: 205,
        slot: "E",
        hint: "神秘歌曲",
        enabled: true,
        question: "【神秘歌曲 E】請問這首歌的歌名是？",
        audioUrl: "./assets/music_05.mp3",
        fullAudioUrl: "./assets/music_05_full.mp3",
        options: { A: "月亮代表我的心", B: "海闊天空", C: "朋友", D: "吻別" },
        correctOption: "A"
    },
    {
        id: 206,
        slot: "F",
        hint: "神秘歌曲",
        enabled: true,
        question: "【神秘歌曲 F】請問這首歌的歌名是？",
        audioUrl: "./assets/music_06.mp3",
        fullAudioUrl: "./assets/music_06_full.mp3",
        options: { A: "追追追", B: "金包銀", C: "無人熟識", D: "甲你攬牢牢" },
        correctOption: "A"
    }
];

export function normalizeMusicQuestions(list) {
    if (!Array.isArray(list) || list.length === 0) return defaultMusicQuestions.slice();
    return list.map((q, idx) => {
        const fallbackSlot = MUSIC_SLOTS[idx % MUSIC_SLOTS.length] || 'A';
        const slot = MUSIC_SLOTS.includes(q.slot) ? q.slot : fallbackSlot;
        return {
            id: q.id || (200 + idx + 1),
            slot,
            hint: (typeof q.hint === 'string' && q.hint.trim()) ? q.hint.trim() : '神秘歌曲',
            enabled: q.enabled !== false,
            question: q.question || `【神秘歌曲 ${slot}】請問這首歌的歌名是？`,
            audioUrl: String(q.audioUrl || '').trim(),
            fullAudioUrl: String(q.fullAudioUrl || '').trim(),
            options: {
                A: (q.options && q.options.A) || '選項 A',
                B: (q.options && q.options.B) || '選項 B',
                C: (q.options && q.options.C) || '選項 C',
                D: (q.options && q.options.D) || '選項 D'
            },
            correctOption: ['A', 'B', 'C', 'D'].includes(q.correctOption) ? q.correctOption : (['A', 'B', 'C', 'D'].includes(q.answer) ? q.answer : 'A')
        };
    });
}

export function normalizeTestFoulPenalty(val) {
    const num = parseInt(val, 10);
    if (Number.isNaN(num)) return DEFAULT_TEST_FOUL_PENALTY;
    return Math.max(0, num);
}

export function normalizeZoomScale(val) {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return 1.0;
    const clamped = Math.min(MAX_ZOOM_SCALE, Math.max(MIN_ZOOM_SCALE, num));
    return Math.round(clamped * 100) / 100;
}

export function normalizeHiddenSections(raw) {
    const h = raw || {};
    return {
        question: Boolean(h.question),
        totalRank: Boolean(h.totalRank),
        players: Boolean(h.players),
        roundRank: Boolean(h.roundRank)
    };
}

export function buildIdentityKey(name, dept, rosterId = "") {
    if (rosterId && String(rosterId).trim()) {
        return `roster_${String(rosterId).trim()}`;
    }
    const cleanName = String(name || '').trim().toLowerCase().replace(/\s+/g, '');
    const cleanDept = String(dept || '未填寫').trim().toLowerCase().replace(/\s+/g, '');
    const raw = `${cleanName}_${cleanDept}`;
    return 'user_' + Array.from(raw).map(ch => ch.codePointAt(0).toString(16)).join('_');
}

export function normalizeRoster(list) {
    if (!Array.isArray(list)) return defaultRoster.slice();
    return list
        .filter(item => item && String(item.name || '').trim() !== '')
        .map((item) => {
            const name = String(item.name || '').trim();
            const dept = String(item.dept || '未填寫').trim();
            const group = String(item.group || '').trim();
            const id = String(item.id || buildIdentityKey(name, dept)).trim();
            const excludeFromAwards = Boolean(item.excludeFromAwards);
            return { id, name, dept, group, excludeFromAwards };
        });
}

export function normalizeGameRules(rules) {
    const r = rules || {};
    return {
        title: r.title || defaultGameRules.title,
        scoringRule: r.scoringRule || defaultGameRules.scoringRule,
        foulRule: r.foulRule || defaultGameRules.foulRule,
        flowRule: r.flowRule || defaultGameRules.flowRule,
        notes: r.notes || defaultGameRules.notes,
        bonusTitle: r.bonusTitle || defaultGameRules.bonusTitle,
        bonusScoringRule: r.bonusScoringRule || defaultGameRules.bonusScoringRule,
        bonusModeRule: r.bonusModeRule || defaultGameRules.bonusModeRule,
        bonusNotes: r.bonusNotes || defaultGameRules.bonusNotes
    };
}

export function normalizeAwards(list, fallback = defaultAwards) {
    if (!Array.isArray(list)) return fallback.slice();
    return list
        .filter(item => item && String(item.name || '').trim() !== '')
        .map((item, idx) => ({
            rank: Math.max(1, parseInt(item.rank, 10) || (idx + 1)),
            name: String(item.name || '').trim()
        }))
        .sort((a, b) => a.rank - b.rank);
}

export function normalizeQuestions(list, fallback = defaultQuestions) {
    if (!Array.isArray(list) || list.length === 0) return fallback.slice();
    return list.map((q, idx) => ({
        id: q.id || (idx + 1),
        origOrder: q.origOrder || (idx + 1),
        fixedOrder: (Number.isInteger(Number(q.fixedOrder)) && Number(q.fixedOrder) >= 1) ? Number(q.fixedOrder) : null,
        enabled: q.enabled !== false,
        question: q.question || "未命名題目",
        imageUrl: q.imageUrl || "",
        audioUrl: q.audioUrl || "",
        options: {
            A: (q.options && q.options.A) || "選項 A",
            B: (q.options && q.options.B) || "選項 B",
            C: (q.options && q.options.C) || "選項 C",
            D: (q.options && q.options.D) || "選項 D"
        },
        optionImages: {
            A: (q.optionImages && q.optionImages.A) || "",
            B: (q.optionImages && q.optionImages.B) || "",
            C: (q.optionImages && q.optionImages.C) || "",
            D: (q.optionImages && q.optionImages.D) || ""
        },
        optionRevealImages: {
            A: (q.optionRevealImages && q.optionRevealImages.A) || "",
            B: (q.optionRevealImages && q.optionRevealImages.B) || "",
            C: (q.optionRevealImages && q.optionRevealImages.C) || "",
            D: (q.optionRevealImages && q.optionRevealImages.D) || ""
        },
        correctOption: ["A", "B", "C", "D"].includes(q.correctOption) ? q.correctOption : "A"
    }));
}

export function normalizeBonusQuestions(list) {
    if (!Array.isArray(list) || list.length === 0) return defaultBonusQuestions.slice();
    return list.map((q, idx) => {
        const parsedBonus = parseInt(q.bonusPoints, 10);
        const mode = ["A", "B", "C"].includes(q.mode) ? q.mode : "A";
        const targetMode = q.targetMode === "SPECIFIC" ? "SPECIFIC" : "MAJORITY";
        return {
            id: q.id || (100 + idx + 1),
            enabled: q.enabled !== false,
            mode,
            question: q.question || "未命名加分題",
            imageUrl: q.imageUrl || "",
            audioUrl: q.audioUrl || "",
            bonusPoints: Number.isNaN(parsedBonus) ? DEFAULT_BONUS_POINTS : Math.max(0, parsedBonus),
            options: {
                A: (q.options && q.options.A) || "選項 A",
                B: (q.options && q.options.B) || "選項 B",
                C: (q.options && q.options.C) || "選項 C",
                D: (q.options && q.options.D) || "選項 D"
            },
            targetMode,
            specificTarget: String(q.specificTarget || "").trim(),
            customGroups: String(q.customGroups || "").trim()
        };
    });
}

export function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

export function buildActiveQuestions(rawList, shuffleQ, shuffleOpt) {
    const normalizedAll = normalizeQuestions(rawList).map((q, idx) => ({
        ...q,
        origOrder: q.origOrder || (idx + 1)
    }));
    const enabledOnly = normalizedAll.filter(q => q.enabled !== false);
    const normalized = enabledOnly.length > 0 ? enabledOnly : normalizedAll;
    let qList = [];
    if (shuffleQ) {
        const totalSlots = normalized.length;
        const result = new Array(totalSlots).fill(null);
        const fixedItems = [];
        const randomItems = [];
        normalized.forEach(q => {
            const pos = (Number.isInteger(Number(q.fixedOrder)) && Number(q.fixedOrder) >= 1) ? Number(q.fixedOrder) : null;
            if (pos !== null && pos <= totalSlots) {
                fixedItems.push({ q, pos });
            } else {
                randomItems.push(q);
            }
        });
        const overflowFixed = [];
        fixedItems.forEach(({ q, pos }) => {
            const targetIdx = pos - 1;
            if (result[targetIdx] === null) {
                result[targetIdx] = q;
            } else {
                overflowFixed.push(q);
            }
        });
        const pool = shuffleArray([...randomItems, ...overflowFixed]);
        let poolIdx = 0;
        for (let i = 0; i < totalSlots; i++) {
            if (result[i] === null) {
                result[i] = pool[poolIdx++];
            }
        }
        qList = result.filter(Boolean);
    } else {
        qList = normalized.slice();
    }
    return qList.map((q, idx) => {
        const origCorrectKey = ["A", "B", "C", "D"].includes(q.correctOption) ? q.correctOption : "A";
        const entries = ['A', 'B', 'C', 'D'].map(k => ({
            origKey: k,
            text: (q.options && q.options[k]) || `選項 ${k}`,
            img: (q.optionImages && q.optionImages[k]) || "",
            revealImg: (q.optionRevealImages && q.optionRevealImages[k]) || ""
        }));
        const orderedEntries = shuffleOpt ? shuffleArray(entries) : entries;
        const keys = ['A', 'B', 'C', 'D'];
        const newOptions = {};
        const newOptionImages = {};
        const newOptionRevealImages = {};
        let newCorrectOption = 'A';
        orderedEntries.forEach((item, i) => {
            const targetKey = keys[i];
            newOptions[targetKey] = item.text;
            newOptionImages[targetKey] = item.img;
            newOptionRevealImages[targetKey] = item.revealImg;
            if (item.origKey === origCorrectKey) newCorrectOption = targetKey;
        });
        return {
            id: q.id || (idx + 1),
            origOrder: q.origOrder,
            question: q.question,
            imageUrl: q.imageUrl || "",
            audioUrl: q.audioUrl || "",
            options: newOptions,
            optionImages: newOptionImages,
            optionRevealImages: newOptionRevealImages,
            correctOption: newCorrectOption
        };
    });
}

export function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

export function maskOptionText(text) {
    const len = String(text || '').trim().length;
    const dots = Math.min(Math.max(len, 4), 8);
    return '●'.repeat(dots);
}


export function normalizeOptionShuffleRounds(raw) {
    if (!raw || typeof raw !== 'object') return {};
    const out = {};
    Object.entries(raw).forEach(([k, v]) => {
        if (v === true) out[String(k)] = true;
    });
    return out;
}

export function isRoundOptionShuffleEnabled(phase, qIndex) {
    if (phase !== 'PLAYING' && phase !== 'TEST') return false;
    const key = `${phase}_${Number(qIndex) || 0}`;
    const map = normalizeOptionShuffleRounds(state.optionShuffleRounds);
    if (Object.prototype.hasOwnProperty.call(map, key)) {
        return Boolean(map[key]);
    }
    return Boolean(state.shuffleOptions);
}

export function shouldRevealOptions(status) {
    return status === 'READY' || status === 'GO';
}

export function calculateQuestionScore(isCorrect, timeSec) {
    if (!isCorrect || timeSec < 0) return 0;
    const speedBonus = Math.max(0, Math.round(500 - (timeSec * 50)));
    return 1000 + speedBonus;
}

const urlParams = new URLSearchParams(window.location.search);
export const ASSET_VERSION = '20261229_1'; // 每次更換 assets 裡的同名圖片時，改這個字串再重新部署即可強制更新快取

export function withAssetVersion(url) {
    if (!url || typeof url !== 'string') return url;
    const trimmed = url.trim();
    if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return trimmed;
    const sep = trimmed.includes('?') ? '&' : '?';
    return `${trimmed}${sep}v=${ASSET_VERSION}`;
}

function resolveInitialRoomCode() {
    const fromQuery = String(urlParams.get('room') || '').trim();
    if (fromQuery) return fromQuery;
    try {
        const hash = String(window.location.hash || '');
        const m = hash.match(/room=([A-Za-z0-9_-]+)/i);
        if (m && m[1]) return m[1].trim();
    } catch (e) {}
    try {
        const fromStorage = String(localStorage.getItem('party_room_code') || '').trim();
        if (fromStorage) return fromStorage;
    } catch (e) {}
    const generated = String(Math.floor(1000 + Math.random() * 9000));
    try {
        const url = new URL(window.location.href);
        if (!url.searchParams.get('room')) {
            url.searchParams.set('room', generated);
            window.history.replaceState({}, '', url.toString());
        }
    } catch (e) {}
    return generated;
}

const roomCode = resolveInitialRoomCode();
if (roomCode) {
    try { localStorage.setItem('party_room_code', roomCode); } catch (e) {}
}

function resolveInitialRole() {
    const qRole = String(urlParams.get('role') || '').trim().toLowerCase();
    if (['player', 'host', 'console'].includes(qRole)) return qRole;
    try {
        const hash = String(window.location.hash || '');
        const hashMatch = hash.match(/role=(player|host|console)/i);
        if (hashMatch && hashMatch[1]) return hashMatch[1].toLowerCase();
        const hashParams = new URLSearchParams(hash.replace(/^#\?/, '').replace(/^#/, ''));
        const hRole = String(hashParams.get('role') || '').trim().toLowerCase();
        if (['player', 'host', 'console'].includes(hRole)) return hRole;
    } catch (e) {}
    return 'host';
}
const initialRole = resolveInitialRole();
const roomKeySuffix = roomCode || 'none';
export const authSessionKey = `fst_console_auth_${roomKeySuffix}`;
export const savedProfileKey = `fst_player_profile_${roomKeySuffix}`;
export const PLAYER_SESSION_TTL_MS = 60 * 1000; // 1 分鐘（60 秒）

let savedProfile = null;
try {
    const rawSaved = JSON.parse(localStorage.getItem(savedProfileKey) || 'null');
    if (rawSaved && rawSaved.name && rawSaved.identityKey) {
        const lastActiveAt = Number(rawSaved.savedAt || rawSaved.loginAt || 0);
        if (initialRole === 'player') {
            if (lastActiveAt > 0 && (Date.now() - lastActiveAt) <= PLAYER_SESSION_TTL_MS) {
                savedProfile = rawSaved;
            } else {
                localStorage.removeItem(savedProfileKey);
            }
        } else {
            savedProfile = rawSaved;
        }
    }
} catch (e) {}

export const state = {
    role: initialRole,
    consolePassword: DEFAULT_CONSOLE_PASSWORD,
    isConsoleAuthenticated: sessionStorage.getItem(authSessionKey) === '1',
    consoleAuthError: '',
    showPasswordModal: false,
    passwordChangeError: '',
    gamePhase: 'LOBBY',
    gameRules: defaultGameRules,
    awards: defaultAwards.slice(),
    displayVersion: 1,
    editingAwardsVersion: 1,
    awardsV1: defaultAwards.slice(),
    awardsV2: defaultAwardsV2.slice(),
    roster: defaultRoster.slice(),
    testQuestions: defaultTestQuestions.slice(),
    testFoulPenalty: DEFAULT_TEST_FOUL_PENALTY,
    questions: defaultQuestions,
    bonusQuestions: defaultBonusQuestions.slice(),
    activeQuestions: null,
    shuffleQuestions: false,
    shuffleOptions: false,
    hiddenSections: {
        question: false,
        totalRank: false,
        players: false,
        roundRank: false
    },
    collapsedConsoleCards: {
        preview: false,
        test: false,
        flow: false,
        bonus: false,
        music: false,
        online: false,
        system: false
    },
    formZoomScale: 1.0,
    questionEnlarged: false,
    showAwardsOnHost: false,
    lastFullscreenTriggerAt: 0,
    hostFullscreenPending: false,
    isHostFullscreen: false,
    currentQIndex: 0,
    status: 'IDLE',
    startTime: 0,
    buzzes: [],
    votes: {},
    answerRevealed: false,
    pendingBonusWinners: [],
    bonusRevealedResult: null,
    players: {},
    scores: {},
    showQR: false,
    qrTargetRole: 'player',
    showEditorHubModal: false,
    showEditModal: false,
    showTestEditModal: false,
    showBonusEditModal: false,
    showMusicEditModal: false,
    showRosterModal: false,
    showRulesModal: false,
    showAwardsModal: false,
    loginSelectedDept: '',
    loginSelectedEmpId: '',
    voteSearch: '',
    voteDeptFilter: 'ALL',
    pendingVoteValue: '',
    userProfile: savedProfile || { identityKey: '', rosterId: '', name: '', dept: '', group: '' },
    isJoined: Boolean(savedProfile && savedProfile.name && savedProfile.identityKey),
    myChoice: null,
    myBuzzTime: null,
    myScoreEarned: 0,
    myPenaltyDeducted: 0,
    isFouled: false,
    soundEnabled: true,
    hotelWifi: { ssid: '', password: '' },
    musicQuestions: defaultMusicQuestions.slice(),
    musicSlotFilter: '',
    musicEraFilter: '',
    musicLangFilter: '',
    musicPlayedKeys: [],
    musicPlayedMap: {},
    musicVotes: {},
    musicMyEra: '',
    musicControl: { action: 'PAUSE', useFull: false, nonce: 0 },
    optionShuffleRounds: {},
    optionShuffleSeed: 0,
    roomCode
};

window.state = state;
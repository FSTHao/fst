import { firebaseConfig, DEFAULT_CONSOLE_PASSWORD, state } from "./config-state.js";

const DB_URL = firebaseConfig.databaseURL.replace(/\/+$/, "");
export const CLOUD_WRITE_PASSWORD = DEFAULT_CONSOLE_PASSWORD || "FST20270122";

export const CLOUD_CATEGORIES = [
    { key: "bundle", label: "完整活動套件（總覽全套）" },
    { key: "questions", label: "正規題庫" },
    { key: "testQuestions", label: "測試題庫" },
    { key: "bonusQuestions", label: "加分題" },
    { key: "musicQuestions", label: "音樂題庫" },
    { key: "roster", label: "人員名單" },
    { key: "gameRules", label: "遊戲規則" },
    { key: "awards", label: "獎項設定" }
];

function encodeId(name) {
    return encodeURIComponent(String(name || "").trim());
}

export function verifyCloudWritePassword(actionLabel = "雲端寫入") {
    const expected = String(state.consolePassword || CLOUD_WRITE_PASSWORD || "FST20270122");
    const entered = window.prompt(`【${actionLabel}安全驗證】\n請輸入雲端寫入密碼：`);
    if (entered === null) return false;
    if (entered.trim() === expected) {
        return true;
    }
    window.alert("密碼錯誤，已取消雲端寫入。");
    return false;
}

export async function listCloudPresets(category) {
    const res = await fetch(`${DB_URL}/cloudLibraries/${category}.json`);
    if (!res.ok) throw new Error(`讀取雲端清單失敗 (${res.status})`);
    const raw = await res.json();
    if (!raw || typeof raw !== "object") return [];
    return Object.entries(raw)
        .map(([id, item]) => ({ id, ...(item || {}) }))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function saveCloudPresetWithConfirm({ category, label, presetId, title, data, sourceRoom }) {
    const cleanTitle = String(title || "").trim();
    if (!cleanTitle) {
        window.alert("請先輸入雲端版本名稱！");
        return { saved: false, reason: "EMPTY_TITLE" };
    }

    if (!verifyCloudWritePassword(`存回雲端・${label}`)) {
        return { saved: false, reason: "AUTH_FAILED" };
    }

    const targetId = presetId || `preset_${Date.now()}`;
    const existingRes = await fetch(`${DB_URL}/cloudLibraries/${category}/${encodeId(targetId)}.json`);
    const existing = existingRes.ok ? await existingRes.json() : null;

    const confirmMsg = existing
        ? `即將【覆蓋】雲端「${label}」：\n名稱：${cleanTitle}\n原更新時間：${existing.updatedAt ? new Date(existing.updatedAt).toLocaleString() : "未知"}\n\n確定要存回雲端嗎？`
        : `即將【新增】至雲端「${label}」：\n名稱：${cleanTitle}\n\n確定要存回雲端嗎？`;

    if (!window.confirm(confirmMsg)) {
        return { saved: false, reason: "CANCELLED" };
    }

    const payload = {
        id: targetId,
        title: cleanTitle,
        category,
        sourceRoom: sourceRoom || "",
        updatedAt: Date.now(),
        data
    };

    const putRes = await fetch(`${DB_URL}/cloudLibraries/${category}/${encodeId(targetId)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    if (!putRes.ok) throw new Error(`存回雲端失敗 (${putRes.status})`);

    return { saved: true, preset: payload };
}

export async function deleteCloudPresetWithConfirm({ category, label, presetId, title }) {
    if (!verifyCloudWritePassword(`刪除雲端・${label}`)) {
        return false;
    }
    if (!window.confirm(`確定要刪除雲端「${label}」的「${title || presetId}」嗎？此動作無法復原。`)) {
        return false;
    }
    const res = await fetch(`${DB_URL}/cloudLibraries/${category}/${encodeId(presetId)}.json`, {
        method: "DELETE"
    });
    if (!res.ok) throw new Error(`刪除雲端資料失敗 (${res.status})`);
    return true;
}

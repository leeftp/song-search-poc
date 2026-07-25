// localStorage への保存/読込と JSON エクスポート/インポート
const STORAGE_KEY = "asset-tracker-data-v1";

// localStorage が使えない環境(プライベートモード、サンドボックス内 iframe 等)では
// メモリ上のフォールバックに切り替える。画面が壊れるより保存できないほうがましなため。
const store = (() => {
  try {
    const probe = "__asset_tracker_probe__";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return localStorage;
  } catch (e) {
    console.warn("localStorage が使えないため、保存はこのページを閉じるまで有効です", e);
    const mem = new Map();
    return {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, v),
      removeItem: (k) => mem.delete(k)
    };
  }
})();

function loadData() {
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (raw) return migrateData(JSON.parse(raw));
  } catch (e) {
    console.warn("保存データの読込に失敗したため初期データを使用します", e);
  }
  return migrateData(structuredClone(INITIAL_DATA));
}

function saveData(data) {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn("保存に失敗しました(保存容量の上限の可能性があります)", e);
  }
}

function resetData() {
  store.removeItem(STORAGE_KEY);
  return migrateData(structuredClone(INITIAL_DATA));
}

function exportJson(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `asset-tracker-${today}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importJson(file, onLoaded) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data.financialAssets || !data.accountDebits) {
        alert("このファイルは資産データのバックアップではないようです。");
        return;
      }
      onLoaded(migrateData(data));
    } catch (e) {
      alert("JSONの読み込みに失敗しました: " + e.message);
    }
  };
  reader.readAsText(file);
}

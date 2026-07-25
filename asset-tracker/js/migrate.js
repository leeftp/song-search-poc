// 旧形式(version 1: スナップショット日付 / 年単位)のデータを
// version 2(月次データ)へ変換する。記録済みの数値は失わずに引き継ぐ。

function migrateData(data) {
  if (!data || typeof data !== "object") return data;
  const version = (data.meta && data.meta.version) || 1;
  if (version >= 2) return ensureUi(data);

  const toMonth = (key) => String(key).slice(0, 7); // "2022-02-26" -> "2022-02"

  const remapValues = (values) => {
    const out = {};
    for (const [key, v] of Object.entries(values || {})) {
      if (v === null || v === undefined || v === "") continue;
      out[toMonth(key)] = v;
    }
    return out;
  };

  // 残高系: スナップショット日付 -> その月
  for (const section of data.financialAssets?.sections || []) {
    for (const row of section.rows || []) row.values = remapValues(row.values);
  }
  delete data.financialAssets?.snapshotDates;

  if (data.china) {
    for (const row of data.china.rows || []) row.values = remapValues(row.values);
    delete data.china.snapshotDates;
  }

  // 収入: 年額はそのまま annualRecorded に保持し、月次は空から開始する
  if (data.annualIncome) {
    data.annualIncome.persons = (data.annualIncome.persons || []).map((p) => ({
      name: p.name || "",
      monthly: {},
      annualRecorded: Object.fromEntries(
        Object.entries(p.values || {}).filter(([, v]) => typeof v === "number")
      )
    }));
    delete data.annualIncome.years;
  }

  // 支出: 年額は annualRecorded、月額は「一括入力」の既定値として残す
  if (data.accountDebits) {
    const year = (String(data.accountDebits.year || "").match(/\d{4}/) || [])[0] ||
      String(new Date().getFullYear());

    for (const cat of data.accountDebits.categories || []) {
      cat.items = (cat.items || []).map((it) => {
        const notes = [];
        if (it.note) notes.push(it.note);
        // 数値でない月額メモ("50000*2" など)は備考に退避して原文を残す
        if (typeof it.monthly === "string" && it.monthly.trim() !== "") {
          notes.push(`月額メモ: ${it.monthly}`);
        }
        const fallbackMonthly =
          typeof it.monthly === "number" ? it.monthly :
          typeof it.amount === "number" ? it.amount : null;

        return {
          name: it.name || "",
          monthly: {},
          annualRecorded: typeof it.annual === "number" ? { [year]: it.annual } : {},
          defaultMonthly: fallbackMonthly,
          note: notes.join(" / ")
        };
      });
    }
    delete data.accountDebits.columns;
    delete data.accountDebits.year;
    delete data.accountDebits.recordedGrandTotal;
  }

  data.meta = Object.assign({}, data.meta, { version: 2 });
  return ensureUi(data);
}

function ensureUi(data) {
  if (!data.ui || typeof data.ui.year !== "number") {
    data.ui = { year: latestDataYear(data) || new Date().getFullYear() };
  }
  return data;
}

// データ中に現れる最も新しい年を返す(なければ null)
function latestDataYear(data) {
  const years = new Set();
  const scanMonthKeys = (obj) => {
    for (const k of Object.keys(obj || {})) {
      const m = /^(\d{4})-\d{2}$/.exec(k);
      if (m) years.add(Number(m[1]));
    }
  };
  const scanYearKeys = (obj) => {
    for (const k of Object.keys(obj || {})) {
      if (/^\d{4}$/.test(k)) years.add(Number(k));
    }
  };

  for (const s of data.financialAssets?.sections || []) {
    for (const r of s.rows || []) scanMonthKeys(r.values);
  }
  for (const r of data.china?.rows || []) scanMonthKeys(r.values);
  for (const p of data.annualIncome?.persons || []) {
    scanMonthKeys(p.monthly);
    scanYearKeys(p.annualRecorded);
  }
  for (const c of data.accountDebits?.categories || []) {
    for (const it of c.items || []) {
      scanMonthKeys(it.monthly);
      scanYearKeys(it.annualRecorded);
    }
  }
  return years.size ? Math.max(...years) : null;
}

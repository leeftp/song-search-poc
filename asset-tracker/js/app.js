// 資産確認アプリ 画面ロジック(月次入力対応)
let state = loadData();
let currentTab = "summary";

const MONTH_LABELS = ["1月", "2月", "3月", "4月", "5月", "6月",
                      "7月", "8月", "9月", "10月", "11月", "12月"];

// ---------- ユーティリティ ----------

function fmt(v) {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") return v.toLocaleString("ja-JP");
  return String(v);
}

// 入力文字列を数値に変換。数値でなければ文字列のまま保持("20万" など)
function parseCell(s) {
  const t = String(s).replace(/,/g, "").trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : s.trim();
}

function sumValues(list) {
  return list.reduce((acc, v) => acc + (typeof v === "number" ? v : 0), 0);
}

function monthsOfYear(year) {
  return MONTH_LABELS.map((_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
}

function selectedYear() {
  return state.ui.year;
}

// 月次データに値が入っている月のうち、指定年以前で最も新しいものを返す
function latestMonthUpTo(valuesList, year) {
  const limit = `${year}-12`;
  let best = null;
  for (const values of valuesList) {
    for (const [m, v] of Object.entries(values || {})) {
      if (typeof v !== "number") continue;
      if (m > limit) continue;
      if (best === null || m > best) best = m;
    }
  }
  return best;
}

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c.nodeType ? c : document.createTextNode(c));
  }
  return e;
}

function numInput(value, onChange, extraClass = "") {
  return el("input", {
    class: `cell num ${extraClass}`,
    type: "text",
    inputmode: "numeric",
    value: fmt(value),
    onchange: (ev) => { onChange(parseCell(ev.target.value)); update(); }
  });
}

function textInput(value, onChange, extraClass = "") {
  return el("input", {
    class: `cell ${extraClass}`,
    type: "text",
    value: value ?? "",
    onchange: (ev) => { onChange(ev.target.value.trim()); update(); }
  });
}

// 月次セル: 空文字を入れたらキーごと削除する(未入力と 0 を区別するため)
function monthInput(bag, monthKey) {
  return numInput(bag[monthKey], (v) => {
    if (v === null) delete bag[monthKey];
    else bag[monthKey] = v;
  }, "month");
}

function delButton(onClick) {
  return el("button", { class: "btn-del", title: "行を削除", onclick: () => {
    if (confirm("この行を削除しますか?")) { onClick(); update(); }
  }}, "×");
}

// 選択中の年の12ヶ月へ同じ金額をまとめて入力する
function bulkFillButton(bag, defaultValue) {
  return el("button", { class: "btn-mini", title: "選択中の年の12ヶ月に同じ金額を入力", onclick: () => {
    const input = prompt(`${selectedYear()}年の1月〜12月にまとめて入力する金額`,
      defaultValue != null ? String(defaultValue) : "");
    if (input === null) return;
    const v = parseCell(input);
    for (const m of monthsOfYear(selectedYear())) {
      if (v === null) delete bag[m];
      else bag[m] = v;
    }
    update();
  }}, "一括");
}

function update() {
  saveData(state);
  render();
}

// ---------- 集計 ----------

function sectionSubtotal(section, month) {
  return sumValues(section.rows.map((r) => r.values[month]));
}

function assetTotalsAt(month) {
  const get = (id) => {
    const s = state.financialAssets.sections.find((x) => x.id === id);
    return s ? sectionSubtotal(s, month) : 0;
  };
  const deposits = get("deposits");
  const investments = get("investments");
  const liabilities = get("liabilities");
  return { deposits, investments, liabilities, net: deposits + investments - liabilities };
}

// 年間合計: 月次に入力があればその合計、無ければ記録済みの年額を使う
function yearTotal(entry, year) {
  const months = monthsOfYear(year);
  const entered = months.filter((m) => typeof entry.monthly?.[m] === "number");
  if (entered.length > 0) return sumValues(entered.map((m) => entry.monthly[m]));
  const rec = entry.annualRecorded?.[String(year)];
  return typeof rec === "number" ? rec : 0;
}

function yearTotalIsFromMonthly(entry, year) {
  return monthsOfYear(year).some((m) => typeof entry.monthly?.[m] === "number");
}

function incomeYearTotal(year) {
  return sumValues(state.annualIncome.persons.map((p) => yearTotal(p, year)));
}

function debitsYearTotal(year) {
  return sumValues(state.accountDebits.categories.flatMap((c) =>
    c.items.map((it) => yearTotal(it, year))));
}

function debitsMonthTotal(month) {
  return sumValues(state.accountDebits.categories.flatMap((c) =>
    c.items.map((it) => it.monthly?.[month])));
}

function chinaTotalAt(month) {
  return sumValues(state.china.rows.map((r) => r.values[month]));
}

// ---------- 共通パーツ ----------

function monthHeaderCells() {
  return MONTH_LABELS.map((label) => el("th", { class: "num month" }, label));
}

function yearBar() {
  const y = selectedYear();
  const years = new Set(dataYears());
  years.add(y);
  years.add(new Date().getFullYear());
  const options = [...years].sort((a, b) => a - b);

  const select = el("select", { class: "year-select", onchange: (ev) => {
    state.ui.year = Number(ev.target.value);
    update();
  }});
  for (const opt of options) {
    const o = el("option", { value: String(opt) }, `${opt}年`);
    if (opt === y) o.selected = true;
    select.append(o);
  }

  return el("div", { class: "year-bar" },
    el("button", { class: "btn btn-year", title: "前の年", onclick: () => { state.ui.year = y - 1; update(); }}, "◀"),
    select,
    el("button", { class: "btn btn-year", title: "次の年", onclick: () => { state.ui.year = y + 1; update(); }}, "▶"),
    el("span", { class: "hint" }, "各表は選択中の年の1月〜12月を入力できます")
  );
}

function dataYears() {
  const years = new Set();
  const scanMonths = (obj) => {
    for (const k of Object.keys(obj || {})) {
      const m = /^(\d{4})-\d{2}$/.exec(k);
      if (m) years.add(Number(m[1]));
    }
  };
  const scanYears = (obj) => {
    for (const k of Object.keys(obj || {})) if (/^\d{4}$/.test(k)) years.add(Number(k));
  };
  state.financialAssets.sections.forEach((s) => s.rows.forEach((r) => scanMonths(r.values)));
  state.china.rows.forEach((r) => scanMonths(r.values));
  state.annualIncome.persons.forEach((p) => { scanMonths(p.monthly); scanYears(p.annualRecorded); });
  state.accountDebits.categories.forEach((c) => c.items.forEach((it) => {
    scanMonths(it.monthly); scanYears(it.annualRecorded);
  }));
  return [...years].sort((a, b) => a - b);
}

// ---------- タブ: サマリー ----------

function renderSummary(root) {
  const year = selectedYear();
  const assetMonth = latestMonthUpTo(
    state.financialAssets.sections.flatMap((s) => s.rows.map((r) => r.values)), year);
  const t = assetMonth ? assetTotalsAt(assetMonth) : { deposits: 0, investments: 0, liabilities: 0, net: 0 };
  const cnMonth = latestMonthUpTo(state.china.rows.map((r) => r.values), year);

  const income = incomeYearTotal(year);
  const spend = debitsYearTotal(year);
  const at = (m) => (m ? `${m.replace("-", "年")}月 時点` : "データなし");

  root.append(el("div", { class: "cards" },
    card("金融資産合計(純資産)", `${fmt(t.net)} 円`, `預貯金 + 投資商品 − 負債(${at(assetMonth)})`),
    card("預貯金", `${fmt(t.deposits)} 円`, at(assetMonth)),
    card("投資商品", `${fmt(t.investments)} 円`, at(assetMonth)),
    card("負債", `${fmt(t.liabilities)} 円`, t.liabilities === 0 ? "金額未記入" : at(assetMonth)),
    card("人民元資産", `${fmt(cnMonth ? chinaTotalAt(cnMonth) : 0)} 元`, at(cnMonth)),
    card(`${year}年 年間収入(手取り)`, `${fmt(income)} 万円`, income === 0 ? "未入力" : "月次入力または年額記録より"),
    card(`${year}年 年間支出(引き落とし)`, `${fmt(spend)} 円`, spend === 0 ? "未入力" : "月次入力または年額記録より")
  ));

  const hasAnyData = state.financialAssets.sections.some((s) => s.rows.length > 0) ||
    state.china.rows.length > 0 ||
    state.accountDebits.categories.some((c) => c.items.length > 0) ||
    state.annualIncome.persons.length > 0;

  if (!hasAnyData) {
    root.append(el("p", { class: "hint" },
      "データがまだありません。画面右上の「インポート」からバックアップJSONを読み込むか、各タブで「＋ 行を追加」して入力してください。"));
    return;
  }

  root.append(el("section", { class: "block" },
    el("h2", {}, `${year}年 月次サマリー`),
    el("div", { class: "table-wrap" }, monthlySummaryTable(year))
  ));

  const src = state.meta.source && state.meta.source !== "(未設定)"
    ? `データ出典: ${state.meta.source}` +
      (state.meta.importedAt ? `(取り込み日 ${state.meta.importedAt})。` : "。")
    : "";
  root.append(el("p", { class: "hint" },
    `${src}各タブで毎月の金額を入力できます。編集内容はこのブラウザに自動保存されます。`));
}

function monthlySummaryTable(year) {
  const months = monthsOfYear(year);
  const assetRows = state.financialAssets.sections.flatMap((s) => s.rows.map((r) => r.values));

  const table = el("table", { class: "monthly" });
  table.append(el("thead", {}, el("tr", {},
    el("th", { class: "sticky" }, "項目"),
    ...monthHeaderCells(),
    el("th", { class: "num total" }, "年合計")
  )));

  const netRow = months.map((m) => (assetRows.some((v) => typeof v[m] === "number")
    ? assetTotalsAt(m).net : null));
  const incomeRow = months.map((m) =>
    sumValues(state.annualIncome.persons.map((p) => p.monthly?.[m])) || null);
  const spendRow = months.map((m) => debitsMonthTotal(m) || null);

  const tbody = el("tbody");
  tbody.append(el("tr", {},
    el("td", { class: "sticky" }, "純資産(残高)"),
    ...netRow.map((v) => el("td", { class: "num" }, fmt(v))),
    el("td", { class: "num total" }, "")
  ));
  tbody.append(el("tr", {},
    el("td", { class: "sticky" }, "収入(万円)"),
    ...incomeRow.map((v) => el("td", { class: "num" }, fmt(v))),
    el("td", { class: "num total" }, fmt(incomeYearTotal(year)))
  ));
  tbody.append(el("tr", {},
    el("td", { class: "sticky" }, "支出(円)"),
    ...spendRow.map((v) => el("td", { class: "num" }, fmt(v))),
    el("td", { class: "num total" }, fmt(debitsYearTotal(year)))
  ));
  table.append(tbody);
  return table;
}

function card(title, value, sub) {
  return el("div", { class: "card" },
    el("div", { class: "card-title" }, title),
    el("div", { class: "card-value" }, value),
    el("div", { class: "card-sub" }, sub || "")
  );
}

// ---------- タブ: 金融資産 / 中国(残高系) ----------

function renderBalanceTable(root, opts) {
  const { rows, fieldDefs, title, onAddRow, showSubtotal } = opts;
  const year = selectedYear();
  const months = monthsOfYear(year);

  const table = el("table", { class: "monthly" });
  table.append(el("thead", {}, el("tr", {},
    el("th", { class: "col-no sticky" }, "No"),
    ...fieldDefs.map((f) => el("th", {}, f.label)),
    ...monthHeaderCells(),
    el("th", {}, "備考"),
    el("th", { class: "col-del" }, "")
  )));

  const tbody = el("tbody");
  rows.forEach((row, ri) => {
    tbody.append(el("tr", {},
      el("td", { class: "col-no sticky" }, String(ri + 1)),
      ...fieldDefs.map((f) =>
        el("td", {}, textInput(row.fields[f.key], (v) => { row.fields[f.key] = v; }))),
      ...months.map((m) => el("td", { class: "num month" }, monthInput(row.values, m))),
      el("td", {}, textInput(row.note, (v) => { row.note = v; }, "note")),
      el("td", { class: "col-del" }, delButton(() => rows.splice(ri, 1)))
    ));
  });

  if (showSubtotal && rows.length > 0) {
    tbody.append(el("tr", { class: "subtotal" },
      el("td", { class: "sticky" }, ""),
      el("td", { colspan: String(fieldDefs.length) }, "小計"),
      ...months.map((m) => el("td", { class: "num month" },
        rows.some((r) => typeof r.values[m] === "number")
          ? fmt(sumValues(rows.map((r) => r.values[m]))) : "")),
      el("td", {}, ""), el("td", {}, "")
    ));
  }
  table.append(tbody);

  root.append(el("section", { class: "block" },
    title ? el("h2", {}, title) : null,
    el("div", { class: "table-wrap" }, table),
    el("div", { class: "row-actions" },
      el("button", { class: "btn btn-add", onclick: onAddRow }, "＋ 行を追加"),
      rows.length > 0 ? el("button", { class: "btn btn-add", title: "空欄の月を、その前の月の残高で埋めます", onclick: () => {
        if (!confirm(`${year}年の空欄の月を、前の月の残高で埋めますか?`)) return;
        for (const row of rows) {
          let prev = null;
          const before = latestMonthUpTo([row.values], year - 1);
          if (before) prev = row.values[before];
          for (const m of months) {
            if (typeof row.values[m] === "number") prev = row.values[m];
            else if (typeof prev === "number") row.values[m] = prev;
          }
        }
        update();
      }}, "空欄を前月の残高で埋める") : null
    )
  ));
}

function renderFinancialAssets(root) {
  const fa = state.financialAssets;
  const year = selectedYear();

  for (const section of fa.sections) {
    renderBalanceTable(root, {
      rows: section.rows,
      fieldDefs: section.fieldDefs,
      title: section.name,
      showSubtotal: section.sign !== 0 || section.rows.length > 0,
      onAddRow: () => {
        const fields = {};
        section.fieldDefs.forEach((f) => (fields[f.key] = ""));
        section.rows.push({ fields, values: {}, note: "" });
        update();
      }
    });
  }

  const months = monthsOfYear(year);
  const assetRows = fa.sections.flatMap((s) => s.rows.map((r) => r.values));
  const table = el("table", { class: "monthly" });
  table.append(el("thead", {}, el("tr", {},
    el("th", { class: "sticky" }, "全体合計(預貯金＋投資商品−負債)"),
    ...monthHeaderCells()
  )));
  table.append(el("tbody", {}, el("tr", { class: "grandtotal" },
    el("td", { class: "sticky" }, "純資産"),
    ...months.map((m) => el("td", { class: "num month" },
      assetRows.some((v) => typeof v[m] === "number") ? fmt(assetTotalsAt(m).net) : ""))
  )));
  root.append(el("section", { class: "block" }, el("div", { class: "table-wrap" }, table)));
}

function renderChina(root) {
  const cn = state.china;
  root.append(el("div", { class: "toolbar" }, el("span", { class: "hint" }, `通貨: ${cn.currency}`)));

  renderBalanceTable(root, {
    rows: cn.rows,
    fieldDefs: cn.fieldDefs,
    title: "人民元口座",
    showSubtotal: true,
    onAddRow: () => {
      const fields = {};
      cn.fieldDefs.forEach((f) => (fields[f.key] = ""));
      cn.rows.push({ fields, values: {}, note: "" });
      update();
    }
  });

  root.append(el("section", { class: "block" },
    el("h2", {}, "メモ"),
    textInput(cn.memo, (v) => { cn.memo = v; }, "wide")
  ));
}

// ---------- タブ: 年間収入(フロー) ----------

function renderIncome(root) {
  const inc = state.annualIncome;
  const year = selectedYear();
  const months = monthsOfYear(year);

  root.append(el("div", { class: "toolbar" }, el("span", { class: "hint" }, inc.unitNote)));

  const table = el("table", { class: "monthly" });
  table.append(el("thead", {}, el("tr", {},
    el("th", { class: "sticky" }, "名義"),
    ...monthHeaderCells(),
    el("th", { class: "num total" }, "年合計"),
    el("th", { class: "col-mini" }, ""),
    el("th", { class: "col-del" }, "")
  )));

  const tbody = el("tbody");
  inc.persons.forEach((p, pi) => {
    p.monthly = p.monthly || {};
    p.annualRecorded = p.annualRecorded || {};
    const fromMonthly = yearTotalIsFromMonthly(p, year);
    tbody.append(el("tr", {},
      el("td", { class: "sticky" }, textInput(p.name, (v) => { p.name = v; })),
      ...months.map((m) => el("td", { class: "num month" }, monthInput(p.monthly, m))),
      el("td", { class: "num total" },
        fromMonthly
          ? el("span", { title: "月次入力の合計" }, fmt(yearTotal(p, year)))
          : numInput(p.annualRecorded[String(year)], (v) => {
              if (v === null) delete p.annualRecorded[String(year)];
              else p.annualRecorded[String(year)] = v;
            }, "recorded")),
      el("td", { class: "col-mini" }, bulkFillButton(p.monthly, null)),
      el("td", { class: "col-del" }, delButton(() => inc.persons.splice(pi, 1)))
    ));
  });

  tbody.append(el("tr", { class: "subtotal" },
    el("td", { class: "sticky" }, "合計"),
    ...months.map((m) => el("td", { class: "num month" },
      fmt(sumValues(inc.persons.map((p) => p.monthly?.[m])) || null))),
    el("td", { class: "num total" }, fmt(incomeYearTotal(year))),
    el("td", {}, ""), el("td", {}, "")
  ));
  table.append(tbody);

  root.append(el("section", { class: "block" },
    el("h2", {}, `${year}年 収入(手取り)`),
    el("div", { class: "table-wrap" }, table),
    el("p", { class: "hint" },
      "月次に1件でも入力すると年合計は月次の合計になります。月次が空の年は年合計を直接入力できます。"),
    el("button", { class: "btn btn-add", onclick: () => {
      inc.persons.push({ name: "", monthly: {}, annualRecorded: {} });
      update();
    }}, "＋ 名義を追加")
  ));

  root.append(el("section", { class: "block" },
    el("h2", {}, "年間推移"),
    incomeChart()
  ));
}

function incomeChart() {
  const years = dataYears();
  if (years.length === 0) return el("p", { class: "hint" }, "データがありません。");
  const totals = years.map((y) => incomeYearTotal(y));
  const max = Math.max(...totals, 1);
  const w = 60, gap = 18, h = 220, pad = 30;
  const width = years.length * (w + gap) + gap;

  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${h + pad * 2}`);
  svg.setAttribute("class", "chart");

  years.forEach((y, i) => {
    const v = totals[i];
    const bh = Math.round((v / max) * h);
    const x = gap + i * (w + gap);
    const rect = document.createElementNS(ns, "rect");
    rect.setAttribute("x", x); rect.setAttribute("y", pad + h - bh);
    rect.setAttribute("width", w); rect.setAttribute("height", bh);
    rect.setAttribute("class", y === selectedYear() ? "bar bar-current" : "bar");
    svg.append(rect);

    const label = document.createElementNS(ns, "text");
    label.setAttribute("x", x + w / 2); label.setAttribute("y", h + pad + 18);
    label.setAttribute("text-anchor", "middle"); label.setAttribute("class", "axis");
    label.textContent = y;
    svg.append(label);

    if (v > 0) {
      const val = document.createElementNS(ns, "text");
      val.setAttribute("x", x + w / 2); val.setAttribute("y", pad + h - bh - 6);
      val.setAttribute("text-anchor", "middle"); val.setAttribute("class", "val");
      val.textContent = fmt(v);
      svg.append(val);
    }
  });
  return svg;
}

// ---------- タブ: 口座引き落とし額(フロー) ----------

function renderDebits(root) {
  const deb = state.accountDebits;
  const year = selectedYear();
  const months = monthsOfYear(year);

  for (const cat of deb.categories) {
    const table = el("table", { class: "monthly" });
    table.append(el("thead", {}, el("tr", {},
      el("th", { class: "sticky" }, "項目"),
      ...monthHeaderCells(),
      el("th", { class: "num total" }, "年合計"),
      el("th", { class: "col-mini" }, ""),
      el("th", {}, "備考"),
      el("th", { class: "col-del" }, "")
    )));

    const tbody = el("tbody");
    cat.items.forEach((item, ii) => {
      item.monthly = item.monthly || {};
      item.annualRecorded = item.annualRecorded || {};
      const fromMonthly = yearTotalIsFromMonthly(item, year);
      tbody.append(el("tr", {},
        el("td", { class: "sticky" }, textInput(item.name, (v) => { item.name = v; })),
        ...months.map((m) => el("td", { class: "num month" }, monthInput(item.monthly, m))),
        el("td", { class: "num total" },
          fromMonthly
            ? el("span", { title: "月次入力の合計" }, fmt(yearTotal(item, year)))
            : numInput(item.annualRecorded[String(year)], (v) => {
                if (v === null) delete item.annualRecorded[String(year)];
                else item.annualRecorded[String(year)] = v;
              }, "recorded")),
        el("td", { class: "col-mini" }, bulkFillButton(item.monthly, item.defaultMonthly)),
        el("td", {}, textInput(item.note, (v) => { item.note = v; }, "note")),
        el("td", { class: "col-del" }, delButton(() => cat.items.splice(ii, 1)))
      ));
    });

    tbody.append(el("tr", { class: "subtotal" },
      el("td", { class: "sticky" }, "合計"),
      ...months.map((m) => el("td", { class: "num month" },
        fmt(sumValues(cat.items.map((it) => it.monthly?.[m])) || null))),
      el("td", { class: "num total" },
        fmt(sumValues(cat.items.map((it) => yearTotal(it, year))))),
      el("td", {}, ""), el("td", {}, ""), el("td", {}, "")
    ));
    table.append(tbody);

    root.append(el("section", { class: "block" },
      el("h2", {}, cat.name),
      el("div", { class: "table-wrap" }, table),
      el("button", { class: "btn btn-add", onclick: () => {
        cat.items.push({ name: "", monthly: {}, annualRecorded: {}, defaultMonthly: null, note: "" });
        update();
      }}, "＋ 行を追加")
    ));
  }

  root.append(el("section", { class: "block grandtotal-box" },
    el("h2", {}, `${year}年 年間総合計`),
    el("p", { class: "big-number" }, `${fmt(debitsYearTotal(year))} 円`),
    el("p", { class: "hint" },
      "「一括」ボタンで、その項目の12ヶ月へ同じ金額をまとめて入力できます。")
  ));

  root.append(el("button", { class: "btn btn-add", onclick: () => {
    const name = prompt("追加するカテゴリ名");
    if (!name) return;
    deb.categories.push({ name, items: [] });
    update();
  }}, "＋ カテゴリを追加"));
}

// ---------- 全体描画 ----------

const TABS = [
  { id: "summary", label: "サマリー", render: renderSummary },
  { id: "assets", label: "金融資産", render: renderFinancialAssets },
  { id: "income", label: "年間収入", render: renderIncome },
  { id: "debits", label: "口座引き落とし額", render: renderDebits },
  { id: "china", label: "中国(人民元)", render: renderChina }
];

function render() {
  const nav = document.getElementById("tabs");
  nav.replaceChildren(...TABS.map((t) =>
    el("button", {
      class: "tab" + (t.id === currentTab ? " active" : ""),
      onclick: () => { currentTab = t.id; render(); }
    }, t.label)
  ));

  const root = document.getElementById("content");
  root.replaceChildren();
  root.append(yearBar());
  TABS.find((t) => t.id === currentTab).render(root);
}

// ヘッダーボタン
document.getElementById("btn-export").addEventListener("click", () => exportJson(state));
document.getElementById("file-import").addEventListener("change", (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  importJson(file, (data) => { state = data; update(); });
  ev.target.value = "";
});
document.getElementById("btn-reset").addEventListener("click", () => {
  if (confirm("編集内容をすべて破棄して、初期データに戻しますか?")) {
    state = resetData();
    update();
  }
});

render();

// 資産確認アプリ 画面ロジック
let state = loadData();
let currentTab = "summary";

// ---------- ユーティリティ ----------

function fmt(v) {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") return v.toLocaleString("ja-JP");
  return String(v);
}

// 入力文字列を数値に変換。数値でなければ文字列のまま保持("20万" "50000*2" 等)
function parseCell(s) {
  const t = String(s).replace(/,/g, "").trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : s.trim();
}

function sumValues(list) {
  return list.reduce((acc, v) => acc + (typeof v === "number" ? v : 0), 0);
}

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of children) {
    if (c === null || c === undefined) continue;
    e.append(c.nodeType ? c : document.createTextNode(c));
  }
  return e;
}

function numInput(value, onChange, extraClass = "") {
  const input = el("input", {
    class: `cell num ${extraClass}`,
    type: "text",
    value: fmt(value),
    onchange: (ev) => {
      onChange(parseCell(ev.target.value));
      update();
    }
  });
  return input;
}

function textInput(value, onChange, extraClass = "") {
  return el("input", {
    class: `cell ${extraClass}`,
    type: "text",
    value: value ?? "",
    onchange: (ev) => {
      onChange(ev.target.value.trim());
      update();
    }
  });
}

function delButton(onClick) {
  return el("button", { class: "btn-del", title: "行を削除", onclick: () => {
    if (confirm("この行を削除しますか?")) { onClick(); update(); }
  }}, "×");
}

function update() {
  saveData(state);
  render();
}

// ---------- 集計 ----------

function sectionSubtotal(section, date) {
  return sumValues(section.rows.map((r) => r.values[date]));
}

function assetTotals(date) {
  const fa = state.financialAssets;
  const get = (id) => {
    const s = fa.sections.find((x) => x.id === id);
    return s ? sectionSubtotal(s, date) : 0;
  };
  const deposits = get("deposits");
  const investments = get("investments");
  const liabilities = get("liabilities");
  return { deposits, investments, liabilities, net: deposits + investments - liabilities };
}

function debitsCategoryTotal(cat, key) {
  return sumValues(cat.items.map((i) => i[key]));
}

function debitsGrandTotal(key) {
  return sumValues(state.accountDebits.categories.map((c) => debitsCategoryTotal(c, key)));
}

function chinaTotal(date) {
  return sumValues(state.china.rows.map((r) => r.values[date]));
}

// ---------- タブ: サマリー ----------

function renderSummary(root) {
  const fa = state.financialAssets;
  const latest = fa.snapshotDates[fa.snapshotDates.length - 1];
  const t = assetTotals(latest);
  const cnLatest = state.china.snapshotDates[state.china.snapshotDates.length - 1];

  const incomeRows = state.annualIncome.persons.flatMap((p) =>
    state.annualIncome.years
      .filter((y) => typeof p.values[y] === "number")
      .map((y) => ({ y, v: p.values[y] }))
  );
  const latestIncome = incomeRows.sort((a, b) => a.y - b.y).at(-1);

  const cards = el("div", { class: "cards" },
    card("金融資産合計(純資産)", `${fmt(t.net)} 円`, `預貯金 + 投資商品 − 負債(${latest} 時点)`),
    card("預貯金", `${fmt(t.deposits)} 円`, `${latest} 時点`),
    card("投資商品", `${fmt(t.investments)} 円`, `${latest} 時点`),
    card("負債", `${fmt(t.liabilities)} 円`, t.liabilities === 0 ? "金額未記入" : `${latest} 時点`),
    card("人民元資産", `${fmt(chinaTotal(cnLatest))} 元`, `${cnLatest} 時点`),
    card("年間収入(手取り)", latestIncome ? `${fmt(latestIncome.v)} 万円` : "-", latestIncome ? `${latestIncome.y}年` : ""),
    card("年間口座引き落とし", `${fmt(debitsGrandTotal("annual"))} 円`, state.accountDebits.year)
  );
  root.append(cards);

  const hasAnyData = fa.sections.some((s) => s.rows.length > 0) ||
    state.china.rows.length > 0 ||
    state.accountDebits.categories.some((c) => c.items.length > 0);

  if (!hasAnyData) {
    root.append(el("p", { class: "hint" },
      "データがまだありません。画面右上の「インポート」からバックアップJSONを読み込むか、各タブで「＋ 行を追加」して入力してください。"));
  } else {
    const src = state.meta.source && state.meta.source !== "(未設定)"
      ? `データ出典: ${state.meta.source}` +
        (state.meta.importedAt ? `(取り込み日 ${state.meta.importedAt})。` : "。")
      : "";
    root.append(el("p", { class: "hint" },
      `${src}各タブで数値の確認・編集ができます。編集内容はこのブラウザに自動保存されます。`));
  }
}

function card(title, value, sub) {
  return el("div", { class: "card" },
    el("div", { class: "card-title" }, title),
    el("div", { class: "card-value" }, value),
    el("div", { class: "card-sub" }, sub || "")
  );
}

// ---------- タブ: 金融資産 ----------

function renderFinancialAssets(root) {
  const fa = state.financialAssets;

  const bar = el("div", { class: "toolbar" },
    el("button", { class: "btn", onclick: () => {
      const d = prompt("追加するスナップショット日付 (YYYY-MM-DD)", new Date().toISOString().slice(0, 10));
      if (!d) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { alert("YYYY-MM-DD 形式で入力してください"); return; }
      if (fa.snapshotDates.includes(d)) { alert("その日付は既に存在します"); return; }
      fa.snapshotDates.push(d);
      fa.snapshotDates.sort();
      update();
    }}, "＋ 日付列を追加")
  );
  root.append(bar);

  for (const section of fa.sections) {
    const table = el("table");
    const head = el("tr",{},
      el("th", { class: "col-no" }, "No"),
      ...section.fieldDefs.map((f) => el("th", {}, f.label)),
      ...fa.snapshotDates.map((d) => el("th", { class: "num" }, d)),
      el("th", {}, "備考"),
      el("th", { class: "col-del" }, "")
    );
    table.append(el("thead", {}, head));

    const tbody = el("tbody");
    section.rows.forEach((row, ri) => {
      tbody.append(el("tr", {},
        el("td", { class: "col-no" }, String(ri + 1)),
        ...section.fieldDefs.map((f) =>
          el("td", {}, textInput(row.fields[f.key], (v) => { row.fields[f.key] = v; }))),
        ...fa.snapshotDates.map((d) =>
          el("td", { class: "num" }, numInput(row.values[d], (v) => { row.values[d] = v; }))),
        el("td", {}, textInput(row.note, (v) => { row.note = v; }, "note")),
        el("td", { class: "col-del" }, delButton(() => section.rows.splice(ri, 1)))
      ));
    });

    if (section.sign !== 0 || section.rows.length > 0) {
      tbody.append(el("tr", { class: "subtotal" },
        el("td", {}, ""),
        el("td", { colspan: String(section.fieldDefs.length) }, "小計"),
        ...fa.snapshotDates.map((d) =>
          el("td", { class: "num" }, fmt(sectionSubtotal(section, d)) || "0")),
        el("td", {}, ""), el("td", {}, "")
      ));
    }
    table.append(tbody);

    root.append(el("section", { class: "block" },
      el("h2", {}, section.name),
      el("div", { class: "table-wrap" }, table),
      el("button", { class: "btn btn-add", onclick: () => {
        const fields = {};
        section.fieldDefs.forEach((f) => (fields[f.key] = ""));
        const values = {};
        fa.snapshotDates.forEach((d) => (values[d] = null));
        section.rows.push({ fields, values, note: "" });
        update();
      }}, "＋ 行を追加")
    ));
  }

  // 全体合計(預貯金 + 投資 − 負債)
  const totalTable = el("table");
  totalTable.append(el("thead", {}, el("tr", {},
    el("th", {}, "全体合計(預貯金＋投資商品−負債)"),
    ...fa.snapshotDates.map((d) => el("th", { class: "num" }, d))
  )));
  totalTable.append(el("tbody", {}, el("tr", { class: "grandtotal" },
    el("td", {}, "合計"),
    ...fa.snapshotDates.map((d) => el("td", { class: "num" }, fmt(assetTotals(d).net)))
  )));
  root.append(el("section", { class: "block" }, el("div", { class: "table-wrap" }, totalTable)));
}

// ---------- タブ: 年間収入 ----------

function renderIncome(root) {
  const inc = state.annualIncome;

  const bar = el("div", { class: "toolbar" },
    el("button", { class: "btn", onclick: () => {
      const last = inc.years[inc.years.length - 1];
      inc.years.push(last + 1);
      update();
    }}, "＋ 年を追加"),
    el("span", { class: "hint" }, inc.unitNote)
  );
  root.append(bar);

  const table = el("table");
  table.append(el("thead", {}, el("tr", {},
    el("th", {}, "名義"),
    ...inc.years.map((y) => el("th", { class: "num" }, String(y))),
    el("th", { class: "col-del" }, "")
  )));
  const tbody = el("tbody");
  inc.persons.forEach((p, pi) => {
    tbody.append(el("tr", {},
      el("td", {}, textInput(p.name, (v) => { p.name = v; })),
      ...inc.years.map((y) =>
        el("td", { class: "num" }, numInput(p.values[y], (v) => { p.values[y] = v; }))),
      el("td", { class: "col-del" }, delButton(() => inc.persons.splice(pi, 1)))
    ));
  });
  tbody.append(el("tr", { class: "subtotal" },
    el("td", {}, "合計"),
    ...inc.years.map((y) =>
      el("td", { class: "num" }, fmt(sumValues(inc.persons.map((p) => p.values[y]))) || "")),
    el("td", {}, "")
  ));
  table.append(tbody);

  root.append(el("section", { class: "block" },
    el("h2", {}, `年間収入(手取り)`),
    el("div", { class: "table-wrap" }, table),
    el("button", { class: "btn btn-add", onclick: () => {
      inc.persons.push({ name: "", values: {} });
      update();
    }}, "＋ 名義を追加")
  ));

  root.append(el("section", { class: "block" },
    el("h2", {}, "推移グラフ"),
    incomeChart(inc)
  ));
}

function incomeChart(inc) {
  const totals = inc.years.map((y) => sumValues(inc.persons.map((p) => p.values[y])));
  const max = Math.max(...totals, 1);
  const w = 60, gap = 18, h = 220, pad = 30;
  const width = inc.years.length * (w + gap) + gap;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${h + pad * 2}`);
  svg.setAttribute("class", "chart");
  inc.years.forEach((y, i) => {
    const v = totals[i];
    const bh = Math.round((v / max) * h);
    const x = gap + i * (w + gap);
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", x); rect.setAttribute("y", pad + h - bh);
    rect.setAttribute("width", w); rect.setAttribute("height", bh);
    rect.setAttribute("class", "bar");
    svg.append(rect);
    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", x + w / 2); label.setAttribute("y", h + pad + 18);
    label.setAttribute("text-anchor", "middle"); label.setAttribute("class", "axis");
    label.textContent = y;
    svg.append(label);
    if (v > 0) {
      const val = document.createElementNS("http://www.w3.org/2000/svg", "text");
      val.setAttribute("x", x + w / 2); val.setAttribute("y", pad + h - bh - 6);
      val.setAttribute("text-anchor", "middle"); val.setAttribute("class", "val");
      val.textContent = fmt(v);
      svg.append(val);
    }
  });
  return svg;
}

// ---------- タブ: 口座引き落とし額 ----------

function renderDebits(root) {
  const deb = state.accountDebits;

  root.append(el("div", { class: "toolbar" },
    el("span", {}, "対象年: "),
    textInput(deb.year, (v) => { deb.year = v; }, "inline")
  ));

  for (const cat of deb.categories) {
    const table = el("table");
    table.append(el("thead", {}, el("tr", {},
      el("th", {}, "項目"),
      ...deb.columns.map((c) => el("th", { class: "num" }, c.label)),
      el("th", {}, "備考"),
      el("th", { class: "col-del" }, "")
    )));
    const tbody = el("tbody");
    cat.items.forEach((item, ii) => {
      tbody.append(el("tr", {},
        el("td", {}, textInput(item.name, (v) => { item.name = v; })),
        ...deb.columns.map((c) =>
          el("td", { class: "num" }, numInput(item[c.key], (v) => { item[c.key] = v; }))),
        el("td", {}, textInput(item.note, (v) => { item.note = v; }, "note")),
        el("td", { class: "col-del" }, delButton(() => cat.items.splice(ii, 1)))
      ));
    });
    tbody.append(el("tr", { class: "subtotal" },
      el("td", {}, "合計"),
      ...deb.columns.map((c) => el("td", { class: "num" }, fmt(debitsCategoryTotal(cat, c.key)))),
      el("td", {}, ""), el("td", {}, "")
    ));
    table.append(tbody);

    root.append(el("section", { class: "block" },
      el("h2", {}, cat.name),
      el("div", { class: "table-wrap" }, table),
      el("button", { class: "btn btn-add", onclick: () => {
        cat.items.push({ name: "", amount: null, monthly: null, annual: null, note: "" });
        update();
      }}, "＋ 行を追加")
    ));
  }

  const annual = debitsGrandTotal("annual");
  const totalBlock = el("section", { class: "block grandtotal-box" },
    el("h2", {}, "年間総合計"),
    el("p", { class: "big-number" }, `${fmt(annual)} 円`),
    typeof deb.recordedGrandTotal === "number"
      ? el("p", { class: "hint" },
          `取り込み元の記載値: ${fmt(deb.recordedGrandTotal)} 円 ` +
          (annual === deb.recordedGrandTotal ? "(一致)" : "(現在の合計と差異あり)"))
      : null
  );
  root.append(totalBlock);

  root.append(el("button", { class: "btn btn-add", onclick: () => {
    const name = prompt("追加するカテゴリ名");
    if (!name) return;
    deb.categories.push({ name, items: [] });
    update();
  }}, "＋ カテゴリを追加"));
}

// ---------- タブ: 中国(人民元) ----------

function renderChina(root) {
  const cn = state.china;

  root.append(el("div", { class: "toolbar" },
    el("button", { class: "btn", onclick: () => {
      const d = prompt("追加するスナップショット日付 (YYYY-MM-DD)", new Date().toISOString().slice(0, 10));
      if (!d) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { alert("YYYY-MM-DD 形式で入力してください"); return; }
      if (cn.snapshotDates.includes(d)) { alert("その日付は既に存在します"); return; }
      cn.snapshotDates.push(d);
      cn.snapshotDates.sort();
      update();
    }}, "＋ 日付列を追加"),
    el("span", { class: "hint" }, `通貨: ${cn.currency}`)
  ));

  const table = el("table");
  table.append(el("thead", {}, el("tr", {},
    el("th", { class: "col-no" }, "No"),
    ...cn.fieldDefs.map((f) => el("th", {}, f.label)),
    ...cn.snapshotDates.map((d) => el("th", { class: "num" }, d)),
    el("th", {}, "備考"),
    el("th", { class: "col-del" }, "")
  )));
  const tbody = el("tbody");
  cn.rows.forEach((row, ri) => {
    tbody.append(el("tr", {},
      el("td", { class: "col-no" }, String(ri + 1)),
      ...cn.fieldDefs.map((f) =>
        el("td", {}, textInput(row.fields[f.key], (v) => { row.fields[f.key] = v; }))),
      ...cn.snapshotDates.map((d) =>
        el("td", { class: "num" }, numInput(row.values[d], (v) => { row.values[d] = v; }))),
      el("td", {}, textInput(row.note, (v) => { row.note = v; }, "note")),
      el("td", { class: "col-del" }, delButton(() => cn.rows.splice(ri, 1)))
    ));
  });
  tbody.append(el("tr", { class: "subtotal" },
    el("td", {}, ""), el("td", { colspan: String(cn.fieldDefs.length) }, "合計"),
    ...cn.snapshotDates.map((d) => el("td", { class: "num" }, fmt(chinaTotal(d)))),
    el("td", {}, ""), el("td", {}, "")
  ));
  table.append(tbody);

  root.append(el("section", { class: "block" },
    el("h2", {}, "人民元口座"),
    el("div", { class: "table-wrap" }, table),
    el("button", { class: "btn btn-add", onclick: () => {
      const fields = {};
      cn.fieldDefs.forEach((f) => (fields[f.key] = ""));
      const values = {};
      cn.snapshotDates.forEach((d) => (values[d] = null));
      cn.rows.push({ fields, values, note: "" });
      update();
    }}, "＋ 行を追加")
  ));

  root.append(el("section", { class: "block" },
    el("h2", {}, "メモ"),
    textInput(cn.memo, (v) => { cn.memo = v; }, "wide")
  ));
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
  if (confirm("編集内容をすべて破棄して、Excel取り込み時の初期データに戻しますか?")) {
    state = resetData();
    update();
  }
});

render();

// 初期データ(空のテンプレート)
//
// このファイルには個人の金融データを含めないでください。
// 実際の資産データは手元の JSON ファイルで管理し、画面右上の「インポート」から
// 読み込んでください(読み込んだ内容はブラウザの localStorage に保存されます)。
// 手元データを埋め込んだ単一HTMLを作る場合は build_standalone.py を使用してください。
const INITIAL_DATA = {
  meta: {
    source: "(未設定)",
    importedAt: "",
    version: 1
  },

  financialAssets: {
    snapshotDates: ["2026-07-25"],
    sections: [
      {
        id: "deposits",
        name: "預貯金",
        sign: 1,
        fieldDefs: [
          { key: "type", label: "預金種類" },
          { key: "owner", label: "名義" },
          { key: "bank", label: "金融機関" },
          { key: "branch", label: "支店" }
        ],
        rows: []
      },
      {
        id: "investments",
        name: "投資商品",
        sign: 1,
        fieldDefs: [
          { key: "type", label: "商品の種類" },
          { key: "owner", label: "名義" },
          { key: "bank", label: "金融機関" },
          { key: "branch", label: "支店" },
          { key: "pl", label: "損益" }
        ],
        rows: []
      },
      {
        id: "liabilities",
        name: "負債",
        sign: -1,
        fieldDefs: [
          { key: "type", label: "種類" },
          { key: "owner", label: "名義" },
          { key: "bank", label: "借入先" },
          { key: "branch", label: "支店" },
          { key: "due", label: "完済予定" }
        ],
        rows: []
      },
      {
        id: "insurance",
        name: "保険",
        sign: 0,
        fieldDefs: [
          { key: "type", label: "種類" },
          { key: "insured", label: "被保険者" },
          { key: "company", label: "保険会社" },
          { key: "period", label: "保険料振込期間" },
          { key: "payout", label: "受領額" }
        ],
        rows: []
      },
      {
        id: "nonlife",
        name: "損害保険",
        sign: 0,
        fieldDefs: [
          { key: "type", label: "種類" },
          { key: "holder", label: "契約者" },
          { key: "company", label: "保険会社" },
          { key: "period", label: "保険期間" }
        ],
        rows: []
      }
    ]
  },

  annualIncome: {
    years: [2022, 2023, 2024, 2025, 2026],
    unitNote: "単位: 万円",
    persons: []
  },

  accountDebits: {
    year: "",
    columns: [
      { key: "amount", label: "金額" },
      { key: "monthly", label: "月" },
      { key: "annual", label: "年合計" }
    ],
    categories: [
      { name: "水道光熱費", items: [] },
      { name: "住宅費", items: [] },
      { name: "通信費", items: [] },
      { name: "教育費", items: [] },
      { name: "保険料", items: [] },
      { name: "その他", items: [] }
    ],
    recordedGrandTotal: null
  },

  china: {
    currency: "人民元",
    snapshotDates: ["2026-07-25"],
    fieldDefs: [
      { key: "type", label: "預金種類" },
      { key: "owner", label: "名義" },
      { key: "bank", label: "金融機関" },
      { key: "branch", label: "支店" },
      { key: "balance", label: "残高" }
    ],
    rows: [],
    memo: ""
  }
};

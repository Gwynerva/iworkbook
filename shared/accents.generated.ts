// Сгенерировано scripts/build-accents.mjs (npm run accents). Не редактировать вручную.
export const ACCENTS = [
  {
    "id": "indigo",
    "label": "Индиго",
    "swatch": "#4f46e5",
    "bootLight": "#fcf8ff",
    "bootDark": "#13121b",
    "bootPrimaryLight": "#3525cd",
    "bootPrimaryDark": "#c3c0ff"
  },
  {
    "id": "blue",
    "label": "Синий",
    "swatch": "#2563eb",
    "bootLight": "#faf8ff",
    "bootDark": "#11131b",
    "bootPrimaryLight": "#004ac6",
    "bootPrimaryDark": "#b4c5ff"
  },
  {
    "id": "sky",
    "label": "Голубой",
    "swatch": "#0284c7",
    "bootLight": "#f7f9ff",
    "bootDark": "#101418",
    "bootPrimaryLight": "#006194",
    "bootPrimaryDark": "#93ccff"
  },
  {
    "id": "cyan",
    "label": "Бирюзовый",
    "swatch": "#0891b2",
    "bootLight": "#f6fafd",
    "bootDark": "#0f1416",
    "bootPrimaryLight": "#00647c",
    "bootPrimaryDark": "#6cd3f7"
  },
  {
    "id": "teal",
    "label": "Морская волна",
    "swatch": "#3f7a80",
    "bootLight": "#f8faf9",
    "bootDark": "#111414",
    "bootPrimaryLight": "#236167",
    "bootPrimaryDark": "#95d0d7"
  },
  {
    "id": "sage",
    "label": "Шалфей",
    "swatch": "#5b7f6e",
    "bootLight": "#faf9f7",
    "bootDark": "#121412",
    "bootPrimaryLight": "#406353",
    "bootPrimaryDark": "#a9cfbb"
  },
  {
    "id": "olive",
    "label": "Оливковый",
    "swatch": "#6b7a2a",
    "bootLight": "#fbfaef",
    "bootDark": "#13140e",
    "bootPrimaryLight": "#536112",
    "bootPrimaryDark": "#becf74"
  },
  {
    "id": "brown",
    "label": "Кофейный",
    "swatch": "#6b4a35",
    "bootLight": "#fff8f5",
    "bootDark": "#161311",
    "bootPrimaryLight": "#513420",
    "bootPrimaryDark": "#ebbda2"
  },
  {
    "id": "terracotta",
    "label": "Терракота",
    "swatch": "#b5653e",
    "bootLight": "#fff8f6",
    "bootDark": "#19120f",
    "bootPrimaryLight": "#904823",
    "bootPrimaryDark": "#ffb695"
  },
  {
    "id": "slate",
    "label": "Графитовый",
    "swatch": "#475569",
    "bootLight": "#fbf9fa",
    "bootDark": "#131315",
    "bootPrimaryLight": "#303e51",
    "bootPrimaryDark": "#b9c7df"
  },
  {
    "id": "mauve",
    "label": "Лиловый",
    "swatch": "#8e5a7a",
    "bootLight": "#fff8f9",
    "bootDark": "#171214",
    "bootPrimaryLight": "#734261",
    "bootPrimaryDark": "#f3b4d8"
  },
  {
    "id": "pink",
    "label": "Розовый",
    "swatch": "#d946a8",
    "bootLight": "#fff8f8",
    "bootDark": "#1b1016",
    "bootPrimaryLight": "#a91880",
    "bootPrimaryDark": "#ffaeda"
  },
  {
    "id": "fuchsia",
    "label": "Фуксия",
    "swatch": "#c026d3",
    "bootLight": "#fff7fa",
    "bootDark": "#1a1019",
    "bootPrimaryLight": "#9e00b1",
    "bootPrimaryDark": "#fda9ff"
  },
  {
    "id": "purple",
    "label": "Пурпурный",
    "swatch": "#9333ea",
    "bootLight": "#fff7fe",
    "bootDark": "#17111b",
    "bootPrimaryLight": "#7800ce",
    "bootPrimaryDark": "#ddb8ff"
  },
  {
    "id": "violet",
    "label": "Фиолетовый",
    "swatch": "#7c3aed",
    "bootLight": "#fef7ff",
    "bootDark": "#15121b",
    "bootPrimaryLight": "#630ed4",
    "bootPrimaryDark": "#d2bbff"
  }
] as const
export type AccentId = (typeof ACCENTS)[number]['id']
export const ACCENT_IDS: readonly string[] = ACCENTS.map((a) => a.id)

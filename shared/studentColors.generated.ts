// Сгенерировано scripts/build-accents.mjs (npm run accents). Не редактировать вручную.
// Цвета учеников: light — имя и рамка в светлой теме, dark — в тёмной, swatch — образец в меню выбора.
export const STUDENT_COLORS = [
  {
    "id": "red",
    "label": "Красный",
    "hue": 20,
    "light": "#ab3237",
    "dark": "#ffb3b0",
    "swatch": "#dd5759"
  },
  {
    "id": "coral",
    "label": "Коралловый",
    "hue": 42,
    "light": "#a33e00",
    "dark": "#ffb596",
    "swatch": "#d85f20"
  },
  {
    "id": "orange",
    "label": "Оранжевый",
    "hue": 62,
    "light": "#8d4f00",
    "dark": "#ffb875",
    "swatch": "#c26f00"
  },
  {
    "id": "amber",
    "label": "Янтарный",
    "hue": 80,
    "light": "#7d5700",
    "dark": "#ffba30",
    "swatch": "#ae7a00"
  },
  {
    "id": "mustard",
    "label": "Горчичный",
    "hue": 100,
    "light": "#6d5e00",
    "dark": "#e3c600",
    "swatch": "#978300"
  },
  {
    "id": "olive",
    "label": "Оливковый",
    "hue": 122,
    "light": "#536500",
    "dark": "#b4d339",
    "swatch": "#758d00"
  },
  {
    "id": "green",
    "label": "Зелёный",
    "hue": 142,
    "light": "#096e02",
    "dark": "#7fdc6a",
    "swatch": "#3c962d"
  },
  {
    "id": "emerald",
    "label": "Изумрудный",
    "hue": 162,
    "light": "#006c45",
    "dark": "#2de198",
    "swatch": "#009762"
  },
  {
    "id": "teal",
    "label": "Бирюзовый",
    "hue": 185,
    "light": "#006a60",
    "dark": "#00dec9",
    "swatch": "#009486"
  },
  {
    "id": "cyan",
    "label": "Голубой",
    "hue": 210,
    "light": "#006874",
    "dark": "#00daf2",
    "swatch": "#0091a1"
  },
  {
    "id": "sky",
    "label": "Небесный",
    "hue": 235,
    "light": "#00668a",
    "dark": "#7cd0ff",
    "swatch": "#008dbf"
  },
  {
    "id": "blue",
    "label": "Синий",
    "hue": 260,
    "light": "#005fb1",
    "dark": "#a6c8ff",
    "swatch": "#0c84f1"
  },
  {
    "id": "indigo",
    "label": "Индиго",
    "hue": 280,
    "light": "#3e50cd",
    "dark": "#bcc3ff",
    "swatch": "#6678f6"
  },
  {
    "id": "violet",
    "label": "Фиолетовый",
    "hue": 300,
    "light": "#6c44c4",
    "dark": "#d0bcff",
    "swatch": "#926ced"
  },
  {
    "id": "magenta",
    "label": "Пурпурный",
    "hue": 325,
    "light": "#8f37a5",
    "dark": "#f4aeff",
    "swatch": "#b95fce"
  },
  {
    "id": "pink",
    "label": "Розовый",
    "hue": 350,
    "light": "#a33076",
    "dark": "#ffafd6",
    "swatch": "#d2579e"
  }
] as const
export type StudentColorId = (typeof STUDENT_COLORS)[number]['id']
export const STUDENT_COLOR_IDS: readonly string[] = STUDENT_COLORS.map((c) => c.id)

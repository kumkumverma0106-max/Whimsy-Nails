export type NailShape = 'Almond' | 'Coffin' | 'Square' | 'Stiletto' | 'Round';
export type NailLength = 'Extra Short' | 'Short' | 'Medium' | 'Long';
export type StandardSize = 'XS' | 'S' | 'M' | 'L';
export type SizingMode = 'STANDARD' | 'CUSTOM';

export interface HandMeasurements {
  thumb: number;
  index: number;
  middle: number;
  ring: number;
  pinky: number;
}

export interface ShapeOption {
  id: NailShape;
  label: string;
  tagline: string;
  surchargeInr: number;
  beginnerNote: string;
}

export interface LengthOption {
  id: NailLength;
  label: string;
  mmRange: string;
  surchargeInr: number;
  beginnerNote: string;
}

export interface StandardSizeSpec {
  code: StandardSize;
  label: string;
  summary: string;
  measurements: HandMeasurements;
}

export const NAIL_SHAPES: ShapeOption[] = [
  {
    id: 'Almond',
    label: 'Almond',
    tagline: 'Soft tapered oval',
    surchargeInr: 0,
    beginnerNote: 'Most flattering everyday silhouette that elongates fingers naturally.',
  },
  {
    id: 'Round',
    label: 'Round',
    tagline: 'Natural clean curve',
    surchargeInr: 0,
    beginnerNote: 'Closest to a natural nail bed; ultra-durable for typing and daily wear.',
  },
  {
    id: 'Square',
    label: 'Square',
    tagline: 'Crisp straight edge',
    surchargeInr: 50,
    beginnerNote: 'Classic salon silhouette with clean corners and bold graphic presence.',
  },
  {
    id: 'Coffin',
    label: 'Coffin',
    tagline: 'Tapered flat tip',
    surchargeInr: 100,
    beginnerNote: 'Editorial ballerina taper that pairs effortlessly with medium to long lengths.',
  },
  {
    id: 'Stiletto',
    label: 'Stiletto',
    tagline: 'Sculpted point',
    surchargeInr: 150,
    beginnerNote: 'High-drama pointed tip hand-filed for evening statements and chrome finishes.',
  },
];

export const NAIL_LENGTHS: LengthOption[] = [
  {
    id: 'Extra Short',
    label: 'Extra Short',
    mmRange: '13–14 mm',
    surchargeInr: 0,
    beginnerNote: 'Barely past the fingertip—ideal for first-time wearers and musicians.',
  },
  {
    id: 'Short',
    label: 'Short',
    mmRange: '16–17 mm',
    surchargeInr: 0,
    beginnerNote: 'Our bestseller length: polished look with zero interference at the keyboard.',
  },
  {
    id: 'Medium',
    label: 'Medium',
    mmRange: '20–22 mm',
    surchargeInr: 100,
    beginnerNote: 'Balanced salon proportion with room for hand-painted botanicals and bows.',
  },
  {
    id: 'Long',
    label: 'Long',
    mmRange: '24–26 mm',
    surchargeInr: 200,
    beginnerNote: 'Statement runway extension reinforced with double builder-gel apex.',
  },
];

export const STANDARD_SIZES: Record<StandardSize, StandardSizeSpec> = {
  XS: {
    code: 'XS',
    label: 'Petite (XS)',
    summary: 'Narrower nail beds (14 / 11 / 12 / 11 / 8.5 mm)',
    measurements: { thumb: 14, index: 11, middle: 12, ring: 11, pinky: 8.5 },
  },
  S: {
    code: 'S',
    label: 'Small (S)',
    summary: 'Slender standard (15 / 11.5 / 12.5 / 11.5 / 9 mm)',
    measurements: { thumb: 15, index: 11.5, middle: 12.5, ring: 11.5, pinky: 9 },
  },
  M: {
    code: 'M',
    label: 'Medium (M)',
    summary: 'Most common fit (16 / 12.5 / 13.5 / 12.5 / 9.5 mm)',
    measurements: { thumb: 16, index: 12.5, middle: 13.5, ring: 12.5, pinky: 9.5 },
  },
  L: {
    code: 'L',
    label: 'Wide (L)',
    summary: 'Broader nail beds (17.5 / 13.5 / 14.5 / 13.5 / 10.5 mm)',
    measurements: { thumb: 17.5, index: 13.5, middle: 14.5, ring: 13.5, pinky: 10.5 },
  },
};

export const CUSTOM_SIZING_FEE_INR = 150;
export const FREE_SHIPPING_THRESHOLD_INR = 1499;
export const STANDARD_SHIPPING_INR = 99;

export const ORDER_STATUS_STEPS = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'CRAFTING',
  'QUALITY_CHECK',
  'SHIPPED',
  'DELIVERED',
] as const;

export type OrderStatus = (typeof ORDER_STATUS_STEPS)[number] | 'CANCELLED';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Awaiting Payment',
  CONFIRMED: 'Order Confirmed',
  CRAFTING: 'Hand-Painting in Studio',
  QUALITY_CHECK: 'Apex & Fit Inspection',
  SHIPPED: 'Dispatched with Courier',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const FINGER_KEYS: Array<{ key: keyof HandMeasurements; label: string }> = [
  { key: 'thumb', label: 'Thumb' },
  { key: 'index', label: 'Index' },
  { key: 'middle', label: 'Middle' },
  { key: 'ring', label: 'Ring' },
  { key: 'pinky', label: 'Pinky' },
];

import { EventCategory } from '../types';

export interface ColorSwatch {
  id: string;
  label: string;
  hex: string;
  softBg: string;
  border: string;
  text: string;
}

/**
 * Her ders için ayırt edici, modern ve yüksek kontrastlı 12 renk paleti.
 */
export const COURSE_PALETTE: ColorSwatch[] = [
  { id: 'indigo', label: 'İndigo', hex: '#4f46e5', softBg: 'rgba(79, 70, 229, 0.13)', border: '#6366f1', text: '#4338ca' },
  { id: 'rose', label: 'Gül', hex: '#e11d48', softBg: 'rgba(225, 29, 72, 0.12)', border: '#f43f5e', text: '#be123c' },
  { id: 'emerald', label: 'Zümrüt', hex: '#059669', softBg: 'rgba(5, 150, 105, 0.13)', border: '#10b981', text: '#047857' },
  { id: 'amber', label: 'Kehribar', hex: '#d97706', softBg: 'rgba(217, 119, 6, 0.14)', border: '#f59e0b', text: '#b45309' },
  { id: 'sky', label: 'Gök Mavisi', hex: '#0284c7', softBg: 'rgba(2, 132, 199, 0.13)', border: '#0ea5e9', text: '#0369a1' },
  { id: 'violet', label: 'Menekşe', hex: '#7c3aed', softBg: 'rgba(124, 58, 237, 0.13)', border: '#8b5cf6', text: '#6d28d9' },
  { id: 'teal', label: 'Turkuaz', hex: '#0d9488', softBg: 'rgba(13, 148, 136, 0.13)', border: '#14b8a6', text: '#0f766e' },
  { id: 'orange', label: 'Turuncu', hex: '#ea580c', softBg: 'rgba(234, 88, 12, 0.13)', border: '#f97316', text: '#c2410c' },
  { id: 'fuchsia', label: 'Fuşya', hex: '#c026d3', softBg: 'rgba(192, 38, 211, 0.12)', border: '#d946ef', text: '#a21caf' },
  { id: 'cyan', label: 'Camgöbeği', hex: '#0891b2', softBg: 'rgba(8, 145, 178, 0.13)', border: '#06b6d4', text: '#0e7490' },
  { id: 'lime', label: 'Fıstık Yeşili', hex: '#65a30d', softBg: 'rgba(101, 163, 13, 0.14)', border: '#84cc16', text: '#4d7c0f' },
  { id: 'slate', label: 'Arduvaz', hex: '#475569', softBg: 'rgba(71, 85, 105, 0.14)', border: '#64748b', text: '#334155' },
];

export interface CategoryMeta {
  id: EventCategory;
  label: string;
  shortLabel: string;
  hex: string;
  badgeBg: string;
  badgeText: string;
}

/**
 * Genel başlık/tür renk kategorizasyonu (ders renginden bağımsız olarak etiketlerde görünür).
 */
export const CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  vize: {
    id: 'vize',
    label: 'Vize',
    shortLabel: 'Vize',
    hex: '#e11d48',
    badgeBg: 'rgba(225, 29, 72, 0.14)',
    badgeText: '#e11d48',
  },
  final: {
    id: 'final',
    label: 'Final',
    shortLabel: 'Final',
    hex: '#9333ea',
    badgeBg: 'rgba(147, 51, 234, 0.15)',
    badgeText: '#9333ea',
  },
  proje: {
    id: 'proje',
    label: 'Proje',
    shortLabel: 'Proje',
    hex: '#0284c7',
    badgeBg: 'rgba(2, 132, 199, 0.14)',
    badgeText: '#0284c7',
  },
  odev: {
    id: 'odev',
    label: 'Ödev / Rapor',
    shortLabel: 'Ödev',
    hex: '#d97706',
    badgeBg: 'rgba(217, 119, 6, 0.15)',
    badgeText: '#d97706',
  },
  ders: {
    id: 'ders',
    label: 'Ders',
    shortLabel: 'Ders',
    hex: '#059669',
    badgeBg: 'rgba(5, 150, 105, 0.14)',
    badgeText: '#059669',
  },
  is: {
    id: 'is',
    label: 'İş / Teknopark',
    shortLabel: 'İş',
    hex: '#475569',
    badgeBg: 'rgba(71, 85, 105, 0.15)',
    badgeText: '#475569',
  },
  kisisel: {
    id: 'kisisel',
    label: 'Kişisel',
    shortLabel: 'Kişisel',
    hex: '#0d9488',
    badgeBg: 'rgba(13, 148, 136, 0.14)',
    badgeText: '#0d9488',
  },
};

export const CATEGORY_LIST: CategoryMeta[] = Object.values(CATEGORY_META);

export function getCourseColor(colorId?: string): ColorSwatch {
  return COURSE_PALETTE.find((c) => c.id === colorId) ?? COURSE_PALETTE[0];
}

export function pickNextCourseColorId(usedColorIds: string[]): string {
  const unused = COURSE_PALETTE.find((c) => !usedColorIds.includes(c.id));
  if (unused) return unused.id;
  return COURSE_PALETTE[usedColorIds.length % COURSE_PALETTE.length].id;
}

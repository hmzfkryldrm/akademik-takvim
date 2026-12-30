export const TR_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

export const TR_DAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

/**
 * Etkinliğe kaç gün kaldığını tam gün cinsinden hesaplar.
 * 0 = bugün, 1 = yarın, -1 = dün
 */
export function getDaysUntil(dateKey: string, baseDateKey = getTodayKey()): number {
  const target = parseDateKey(dateKey);
  const base = parseDateKey(baseDateKey);
  const diffMs = target.getTime() - base.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export interface MiniCountdown {
  label: string;
  urgency: 'past' | 'today' | 'tomorrow' | 'soon' | 'normal';
  daysLeft: number;
}

/**
 * Etiket içinde gösterilecek minik geri sayım rozeti üretir.
 */
export function getMiniCountdown(dateKey: string): MiniCountdown {
  const days = getDaysUntil(dateKey);
  if (days < 0) {
    return { label: `${Math.abs(days)}g önce`, urgency: 'past', daysLeft: days };
  }
  if (days === 0) {
    return { label: 'Bugün', urgency: 'today', daysLeft: 0 };
  }
  if (days === 1) {
    return { label: 'Yarın!', urgency: 'tomorrow', daysLeft: 1 };
  }
  if (days <= 4) {
    return { label: `${days}g`, urgency: 'soon', daysLeft: days };
  }
  if (days < 14) {
    return { label: `${days}g`, urgency: 'normal', daysLeft: days };
  }
  const weeks = Math.round(days / 7);
  return { label: `${weeks}hf`, urgency: 'normal', daysLeft: days };
}

export function formatReadableDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = d.getDate();
  const month = TR_MONTHS[d.getMonth()];
  const weekdayIdx = (d.getDay() + 6) % 7;
  return `${day} ${month} ${TR_DAYS_SHORT[weekdayIdx]}`;
}

/**
 * Aylık takvim ızgarası (Pazartesi başlangıçlı, 35 veya 42 hücre).
 */
export function buildMonthGrid(year: number, monthIndex: number): { dateKey: string; inCurrentMonth: boolean }[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Pazartesi = 0
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startOffset + daysInMonth <= 35 ? 35 : 42;

  const cells: { dateKey: string; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
    cells.push({
      dateKey: toDateKey(cellDate),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

/**
 * Verilen tarihin bulunduğu haftanın Pazartesi-Pazar günlerini döndürür.
 */
export function buildWeekGrid(anchorDateKey: string): string[] {
  const anchor = parseDateKey(anchorDateKey);
  const offset = (anchor.getDay() + 6) % 7;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - offset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return toDateKey(d);
  });
}

import { AcademicTerm, AppDataSnapshot, AppSettings, CalendarEvent, CourseProfile } from '../types';

export const DEFAULT_TERM_ID = 'term-2026-2027-guz';

const DATA_KEY = 'akademik_takvim_data_v2';
const SETTINGS_KEY = 'akademik_takvim_settings_v1';
const NOTIFIED_KEY = 'akademik_takvim_notified_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'notion',
  defaultView: 'month',
  notificationsEnabled: false,
  notifyOneDayBefore: true,
  supabase: {
    url: '',
    anonKey: '',
    syncKey: '',
    enabled: false,
  },
};

export function createSeedData(): AppDataSnapshot {
  const nowIso = new Date().toISOString();

  const terms: AcademicTerm[] = [
    { id: DEFAULT_TERM_ID, name: '2026-2027 Güz' },
  ];

  // 2026-2027 Güz — Gazi Üniversitesi Makine Mühendisliği Gerçek Ders Profili
  const courses: CourseProfile[] = [
    {
      id: 'c-mm419',
      termId: DEFAULT_TERM_ID,
      code: 'MM419',
      name: 'Ölçme ve Veri Değerlendirme',
      colorId: 'indigo',
      instructorInitials: 'Ülkü Ece Ayli',
      section: 'Şube 2',
    },
    {
      id: 'c-mm487',
      termId: DEFAULT_TERM_ID,
      code: 'MM487',
      name: 'Plazma Teknolojileri',
      colorId: 'violet',
      instructorInitials: 'Hüseyin Topal',
      section: 'Şube 1',
    },
    {
      id: 'c-mm303',
      termId: DEFAULT_TERM_ID,
      code: 'MM303',
      name: 'Makina Elemanları I',
      colorId: 'emerald',
      instructorInitials: 'Hacı Bekir Özerkan',
      section: 'Şube 1',
    },
    {
      id: 'c-me426',
      termId: DEFAULT_TERM_ID,
      code: 'ME426',
      name: 'System Dynamics',
      colorId: 'sky',
      instructorInitials: 'Metin Uymaz Salamcı',
      section: 'Şube 1',
    },
    {
      id: 'c-math201',
      termId: DEFAULT_TERM_ID,
      code: 'MATH201',
      name: 'Differential Equations',
      colorId: 'amber',
      instructorInitials: 'Bilge Zehra Sergi Yılmaz',
      section: 'Şube 1',
    },
    {
      id: 'c-me309',
      termId: DEFAULT_TERM_ID,
      code: 'ME309',
      name: 'Heat Transfer',
      colorId: 'rose',
      instructorInitials: 'Ülkü Ece Ayli',
      section: 'Şube 3',
    },
    {
      id: 'c-mm406',
      termId: DEFAULT_TERM_ID,
      code: 'MM406',
      name: 'Hidrolik Makinalar',
      colorId: 'teal',
      instructorInitials: 'Recep Ekiciler',
      section: 'Şube 1',
    },
  ];

  // 2026-2027 Güz Dönemi Kesinleşmiş Final Takvimi
  const events: CalendarEvent[] = [
    {
      id: 'ev-final-mm419',
      title: 'Ölçme ve Veri Değerlendirme — Final',
      date: '2027-01-04',
      startTime: '17:30',
      category: 'final',
      courseId: 'c-mm419',
      courseCode: 'MM419',
      instructor: 'Ülkü Ece Ayli',
      section: 'Şube 2',
      location: 'Derslik 201',
      tags: ['Derslik 201', 'Şube 2'],
      notes: 'Hoca: Ülkü Ece Ayli · Derslik: 201',
      source: 'import',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ev-final-mm487',
      title: 'Plazma Teknolojileri — Final',
      date: '2027-01-05',
      startTime: '13:30',
      category: 'final',
      courseId: 'c-mm487',
      courseCode: 'MM487',
      instructor: 'Hüseyin Topal',
      section: 'Şube 1',
      location: 'Derslik 214',
      tags: ['Derslik 214', 'Şube 1'],
      notes: 'Hoca: Hüseyin Topal · Derslik: 214 (Aynı gün 17:30 MM303 finali var)',
      source: 'import',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ev-final-mm303',
      title: 'Makina Elemanları I — Final',
      date: '2027-01-05',
      startTime: '17:30',
      category: 'final',
      courseId: 'c-mm303',
      courseCode: 'MM303',
      instructor: 'Hacı Bekir Özerkan',
      section: 'Şube 1',
      location: 'Derslik 201',
      tags: ['Derslik 201', 'Şube 1'],
      notes: 'Hoca: Hacı Bekir Özerkan · Derslik: 201',
      source: 'import',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ev-final-me426',
      title: 'System Dynamics — Final',
      date: '2027-01-06',
      startTime: '17:30',
      category: 'final',
      courseId: 'c-me426',
      courseCode: 'ME426',
      instructor: 'Metin Uymaz Salamcı',
      section: 'Şube 1',
      location: 'Derslik 201',
      tags: ['Derslik 201', 'Şube 1'],
      notes: 'Hoca: Metin Uymaz Salamcı · Derslik: 201',
      source: 'import',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ev-final-math201',
      title: 'Differential Equations — Final',
      date: '2027-01-07',
      startTime: '17:30',
      category: 'final',
      courseId: 'c-math201',
      courseCode: 'MATH201',
      instructor: 'Bilge Zehra Sergi Yılmaz',
      section: 'Şube 1',
      location: 'Derslik 201, 203, 214',
      tags: ['201/203/214', 'Şube 1'],
      notes: 'Hoca: Bilge Zehra Sergi Yılmaz · Derslikler: 201, 203, 214',
      source: 'import',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ev-final-me309',
      title: 'Heat Transfer — Final',
      date: '2027-01-11',
      startTime: '15:30',
      category: 'final',
      courseId: 'c-me309',
      courseCode: 'ME309',
      instructor: 'Ülkü Ece Ayli',
      section: 'Şube 3',
      location: 'Derslik 203',
      tags: ['Derslik 203', 'Şube 3'],
      notes: 'Hoca: Ülkü Ece Ayli · Derslik: 203 (Hemen ardından 17:30 MM406 finali var!)',
      source: 'import',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ev-final-mm406',
      title: 'Hidrolik Makinalar — Final',
      date: '2027-01-11',
      startTime: '17:30',
      category: 'final',
      courseId: 'c-mm406',
      courseCode: 'MM406',
      instructor: 'Recep Ekiciler',
      section: 'Şube 1',
      location: 'Derslik 212',
      tags: ['Derslik 212', 'Şube 1'],
      notes: 'Hoca: Recep Ekiciler · Derslik: 212',
      source: 'import',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return {
    version: 3,
    updatedAt: nowIso,
    terms,
    activeTermId: DEFAULT_TERM_ID,
    courses,
    events,
  };
}

export function normalizeSnapshot(raw: Partial<AppDataSnapshot>): AppDataSnapshot {
  const terms: AcademicTerm[] =
    Array.isArray(raw.terms) && raw.terms.length > 0
      ? raw.terms
      : [{ id: DEFAULT_TERM_ID, name: '2026-2027 Güz' }];

  const activeTermId =
    raw.activeTermId && terms.some((t) => t.id === raw.activeTermId)
      ? raw.activeTermId
      : terms[0].id;

  const courses: CourseProfile[] = Array.isArray(raw.courses)
    ? raw.courses.map((c) => ({
        ...c,
        termId: c.termId || activeTermId,
      }))
    : [];

  const rawEvents: CalendarEvent[] = Array.isArray(raw.events) ? raw.events : [];
  // Birebir aynı ders+kategori+tarih+saat kopyalarını otomatik temizle
  const seenKeys = new Set<string>();
  const events: CalendarEvent[] = rawEvents.filter((ev) => {
    const key = `${(ev.courseCode || ev.title).toLowerCase()}|${ev.category}|${ev.date}|${ev.startTime || ''}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  return {
    version: 3,
    updatedAt: raw.updatedAt || new Date().toISOString(),
    terms,
    activeTermId,
    courses,
    events,
  };
}

export function loadLocalData(): AppDataSnapshot {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) {
      const seeded = createSeedData();
      saveLocalData(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataSnapshot>;
    if (!Array.isArray(parsed.events) || !Array.isArray(parsed.courses)) {
      return createSeedData();
    }
    return normalizeSnapshot(parsed);
  } catch {
    return createSeedData();
  }
}

export function saveLocalData(data: AppDataSnapshot): void {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch {
    // Depolama kotası aşılırsa sessizce geç
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      supabase: {
        ...DEFAULT_SETTINGS.supabase,
        ...(parsed.supabase ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function getNotifiedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function markEventNotified(eventId: string, dateKey: string): void {
  try {
    const map = getNotifiedMap();
    map[eventId] = dateKey;
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

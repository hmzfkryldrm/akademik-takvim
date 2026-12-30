export type ThemeMode = 'light' | 'dark' | 'notion';

export type CalendarView = 'month' | 'week' | 'list';

export type EventCategory =
  | 'vize'
  | 'final'
  | 'proje'
  | 'odev'
  | 'ders'
  | 'is'
  | 'kisisel';

export interface AcademicTerm {
  id: string;
  name: string; // Örn: 2026-2027 Güz, 2026-2027 Bahar
}

export interface CourseProfile {
  id: string;
  termId: string; // Bağlı olduğu akademik dönem
  code: string; // Örn: MM301, FIZ102
  name: string; // Örn: Akışkanlar Mekaniği
  colorId: string; // Ders rengi palet ID'si
  instructorInitials?: string; // Örn: A.K., M.Y.
  section?: string; // Örn: Şube 1, Gr. B
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  category: EventCategory;
  courseId?: string; // Ders profiline bağlıysa ders rengini taşır
  courseCode?: string;
  instructor?: string; // Hoca baş harfleri veya adı
  section?: string;
  location?: string; // Amfi / Derslik
  tags: string[]; // Tekil veya çoklu kullanıcı etiketleri
  notes: string;
  completed?: boolean;
  source?: 'manual' | 'import';
  createdAt: string;
  updatedAt: string;
}

export interface ParsedScheduleRow {
  id: string;
  rawText: string;
  courseCode: string;
  courseName: string;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  category: EventCategory;
  instructor?: string; // Örn: A.K.
  section?: string; // Örn: Şube 1
  location?: string;
}

export interface AmbiguousCourseGroup {
  courseKey: string; // Normalize edilmiş ders kodu/adı
  courseLabel: string;
  options: ParsedScheduleRow[];
  selectedOptionIds: string[]; // Kullanıcının seçtiği hoca/şube satırları
  resolved: boolean;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  syncKey: string; // Kullanıcının cihazlar arası ortak senkronizasyon anahtarı (kişisel alan ID)
  enabled: boolean;
  lastSyncedAt?: string;
}

export interface AppSettings {
  theme: ThemeMode;
  defaultView: CalendarView;
  notificationsEnabled: boolean;
  notifyOneDayBefore: boolean;
  supabase: SupabaseConfig;
}

export interface AppDataSnapshot {
  version: number;
  updatedAt: string;
  terms: AcademicTerm[];
  activeTermId: string;
  courses: CourseProfile[];
  events: CalendarEvent[];
}

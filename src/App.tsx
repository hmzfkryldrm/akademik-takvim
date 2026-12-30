import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppDataSnapshot,
  AppSettings,
  CalendarEvent,
  CalendarView,
  CourseProfile,
  EventCategory,
  ThemeMode,
} from './types';
import {
  loadLocalData,
  loadSettings,
  normalizeSnapshot,
  saveLocalData,
  saveSettings,
} from './lib/storage';
import { mergeImportedEvents } from './lib/importer';
import {
  addDays,
  buildMonthGrid,
  buildWeekGrid,
  formatReadableDate,
  getTodayKey,
  parseDateKey,
  TR_DAYS_SHORT,
  TR_MONTHS,
} from './lib/dateUtils';
import { CATEGORY_LIST, getCourseColor } from './lib/colors';
import { checkAndSendOneDayNotifications, getTomorrowEvents } from './lib/notifications';
import { pullSnapshotFromSupabase, pushSnapshotToSupabase } from './lib/supabaseSync';
import { EventCard } from './components/EventCard';
import { EventModal } from './components/EventModal';
import { DayDetailModal } from './components/DayDetailModal';
import { ImportModal } from './components/ImportModal';
import { CoursesModal } from './components/CoursesModal';
import { SettingsModal } from './components/SettingsModal';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Upload,
  BookOpen,
  Settings,
  Search,
  AlertCircle,
  Cloud,
  Sun,
  Moon,
  FileText,
  Smartphone,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [data, setData] = useState<AppDataSnapshot>(() => loadLocalData());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [view, setView] = useState<CalendarView>(() => loadSettings().defaultView || 'month');

  // Takvim gezinti tarihi (yaklaşan ilk sınav ayına odaklanır)
  const [anchorDate, setAnchorDate] = useState<string>(() => {
    const today = getTodayKey();
    const initial = loadLocalData();
    const upcoming = [...initial.events]
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
    return upcoming[0]?.date || today;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<EventCategory | 'all'>('all');
  const [filterCourseId, setFilterCourseId] = useState<string>('all');

  // Modallar
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [modalInitialDate, setModalInitialDate] = useState<string>(() => getTodayKey());
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [coursesModalOpen, setCoursesModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  // Sürükle-bırak durumu
  const [draggedEventId, setDraggedEventId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  // İçe aktarım / bildirim kısa bilgi şeridi
  const [importToast, setImportToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setImportToast(msg);
    window.setTimeout(() => setImportToast(null), 5000);
  };
  // Bulut senkronizasyon durumu
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const pushTimerRef = useRef<number | null>(null);

  // PWA gerçek uygulama kurulum istemi (Android Chrome / Desktop)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  // Tema sınıfını <body> üzerine uygula
  useEffect(() => {
    document.body.classList.remove('theme-notion', 'theme-light', 'theme-dark');
    document.body.classList.add(`theme-${settings.theme}`);
    saveSettings(settings);
  }, [settings]);

  // Veri değiştiğinde yerel kaydet + Supabase aktifse debounce ile buluta yaz
  useEffect(() => {
    saveLocalData(data);

    if (settings.supabase.enabled && settings.supabase.url && settings.supabase.syncKey) {
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = window.setTimeout(async () => {
        const res = await pushSnapshotToSupabase(settings.supabase, data);
        if (res.ok) {
          setSyncStatus(`Bulutla eşitlendi (${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })})`);
        } else {
          setSyncStatus(`Bulut hatası: ${res.error}`);
        }
      }, 1200);
    }
  }, [data, settings.supabase]);

  // Uygulama açılışında 1 gün öncesi bildirim kontrolü
  useEffect(() => {
    checkAndSendOneDayNotifications(data.events, settings.notificationsEnabled);
  }, [data.events, settings.notificationsEnabled]);

  // Supabase etkinse açılışta buluttaki daha yeni veriyi çek
  useEffect(() => {
    if (!settings.supabase.enabled || !settings.supabase.url || !settings.supabase.syncKey) return;
    let active = true;
    pullSnapshotFromSupabase(settings.supabase).then((res) => {
      if (!active) return;
      if (res.ok && res.snapshot) {
        if (new Date(res.snapshot.updatedAt).getTime() > new Date(data.updatedAt).getTime()) {
          setData(normalizeSnapshot(res.snapshot));
          setSyncStatus('Buluttan güncel takvim çekildi ✓');
        }
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeTerm = useMemo(
    () => data.terms.find((t) => t.id === data.activeTermId) ?? data.terms[0],
    [data.terms, data.activeTermId]
  );

  const activeTermCourses = useMemo(
    () => data.courses.filter((c) => c.termId === data.activeTermId),
    [data.courses, data.activeTermId]
  );

  const courseMap = useMemo(() => {
    const map = new Map<string, CourseProfile>();
    data.courses.forEach((c) => map.set(c.id, c));
    return map;
  }, [data.courses]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return data.events.filter((ev) => {
      if (filterCategory !== 'all' && ev.category !== filterCategory) return false;
      if (filterCourseId !== 'all' && ev.courseId !== filterCourseId) return false;
      if (q) {
        const haystack = `${ev.title} ${ev.courseCode || ''} ${ev.instructor || ''} ${ev.location || ''} ${ev.notes} ${ev.tags.join(' ')}`.toLocaleLowerCase('tr-TR');
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data.events, filterCategory, filterCourseId, searchQuery]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
    }
    return map;
  }, [filteredEvents]);

  const tomorrowEvents = useMemo(() => getTomorrowEvents(data.events), [data.events]);

  const anchorObj = parseDateKey(anchorDate);
  const monthCells = useMemo(
    () => buildMonthGrid(anchorObj.getFullYear(), anchorObj.getMonth()),
    [anchorObj]
  );
  const weekDays = useMemo(() => buildWeekGrid(anchorDate), [anchorDate]);
  const todayKey = getTodayKey();

  const updateData = (updater: (prev: AppDataSnapshot) => AppDataSnapshot) => {
    setData((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSaveEvent = (saved: CalendarEvent) => {
    updateData((prev) => {
      const exists = prev.events.some((e) => e.id === saved.id);
      return {
        ...prev,
        events: exists
          ? prev.events.map((e) => (e.id === saved.id ? saved : e))
          : [...prev.events, saved],
      };
    });
  };

  const handleDeleteEvent = (id: string) => {
    updateData((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
  };

  const handleToggleComplete = (id: string) => {
    updateData((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === id ? { ...e, completed: !e.completed, updatedAt: new Date().toISOString() } : e
      ),
    }));
  };

  const handleDropOnDate = (targetDate: string) => {
    setDragOverDate(null);
    if (!draggedEventId) return;
    updateData((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === draggedEventId
          ? { ...ev, date: targetDate, updatedAt: new Date().toISOString() }
          : ev
      ),
    }));
    setDraggedEventId(null);
  };

  const handleNavigate = (dir: -1 | 1) => {
    if (view === 'month') {
      const next = new Date(anchorObj.getFullYear(), anchorObj.getMonth() + dir, 1);
      const y = next.getFullYear();
      const m = String(next.getMonth() + 1).padStart(2, '0');
      setAnchorDate(`${y}-${m}-01`);
    } else {
      setAnchorDate(addDays(anchorDate, dir * 7));
    }
  };

  const openNewEventForDate = (dateKey: string) => {
    setEditingEvent(null);
    setModalInitialDate(dateKey);
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setModalInitialDate(ev.date);
    setEventModalOpen(true);
  };

  const setThemeMode = (theme: ThemeMode) => {
    setSettings((prev) => ({ ...prev, theme }));
  };

  const handleManualPush = async () => {
    setSyncStatus('Buluta gönderiliyor...');
    const res = await pushSnapshotToSupabase(settings.supabase, data);
    setSyncStatus(res.ok ? 'Buluta gönderildi ✓' : `Hata: ${res.error}`);
  };

  const handleManualPull = async () => {
    setSyncStatus('Buluttan çekiliyor...');
    const res = await pullSnapshotFromSupabase(settings.supabase);
    if (res.ok && res.snapshot) {
      setData(normalizeSnapshot(res.snapshot));
      setSyncStatus('Buluttan başarıyla yüklendi ✓');
    } else if (res.ok) {
      setSyncStatus('Bulutta henüz kayıt yok; önce "Buluta Gönder" yapın.');
    } else {
      setSyncStatus(`Hata: ${res.error}`);
    }
  };

  const sortedListEvents = useMemo(
    () =>
      [...filteredEvents].sort((a, b) =>
        `${a.date} ${a.startTime || '99:99'}`.localeCompare(`${b.date} ${b.startTime || '99:99'}`)
      ),
    [filteredEvents]
  );

  return (
    <div className="min-h-screen pb-10">
      {/* Üst Başlık Çubuğu */}
      <header className="sticky top-0 z-30 backdrop-blur-md border-b" style={{ backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, transparent)', borderColor: 'var(--border-main)' }}>
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Sol: Logo & Başlık */}
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-sm"
              style={{ backgroundColor: 'var(--accent-main)' }}
            >
              <CalendarIcon className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold leading-tight tracking-tight">
                Akademik Takvim
              </h1>
              <p className="text-[11px] hidden sm:block" style={{ color: 'var(--text-muted)' }}>
                Ders · Vize/Final · Proje · Teknopark
              </p>
            </div>
          </div>

          {/* Sağ: Aksiyonlar */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* 3 Tema Modu */}
            <div className="subtle rounded-xl p-0.5 flex items-center text-[11px] font-medium">
              <button
                onClick={() => setThemeMode('notion')}
                title="Sıcak Notion / Kâğıt Modu"
                className="px-2 py-1 rounded-lg inline-flex items-center gap-1 transition"
                style={settings.theme === 'notion' ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' } : { color: 'var(--text-muted)' }}
              >
                <FileText className="w-3 h-3" />
                <span className="hidden md:inline">Notion</span>
              </button>
              <button
                onClick={() => setThemeMode('light')}
                title="Açık Mod"
                className="px-2 py-1 rounded-lg inline-flex items-center gap-1 transition"
                style={settings.theme === 'light' ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' } : { color: 'var(--text-muted)' }}
              >
                <Sun className="w-3 h-3" />
                <span className="hidden md:inline">Açık</span>
              </button>
              <button
                onClick={() => setThemeMode('dark')}
                title="Koyu Mod"
                className="px-2 py-1 rounded-lg inline-flex items-center gap-1 transition"
                style={settings.theme === 'dark' ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' } : { color: 'var(--text-muted)' }}
              >
                <Moon className="w-3 h-3" />
                <span className="hidden md:inline">Koyu</span>
              </button>
            </div>

            {installPrompt && (
              <button
                onClick={handleInstallApp}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 shadow-sm hover:opacity-95"
                style={{ backgroundColor: '#059669' }}
                title="Telefonunuza veya bilgisayarınıza uygulama olarak kurun"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Kur</span>
              </button>
            )}

            <button
              onClick={() => setImportModalOpen(true)}
              className="px-2.5 py-1.5 rounded-xl subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
            >
              <Upload className="w-3.5 h-3.5" style={{ color: 'var(--accent-main)' }} />
              <span>İçe Aktar</span>
            </button>

            <button
              onClick={() => setCoursesModalOpen(true)}
              className="px-2.5 py-1.5 rounded-xl subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
              title="Dönem bazlı derslerimi yönet"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Derslerim</span>
            </button>

            <button
              onClick={() => openNewEventForDate(todayKey)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1 shadow-sm hover:opacity-95"
              style={{ backgroundColor: 'var(--accent-main)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ekle</span>
            </button>

            <button
              onClick={() => setSettingsModalOpen(true)}
              title="Ayarlar, Supabase Eşitleme & Mobil Kurulum"
              className="p-1.5 rounded-xl subtle hover:opacity-85 relative"
            >
              <Settings className="w-4 h-4" />
              {settings.supabase.enabled && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-4 space-y-3.5">
        {importToast && (
          <section
            className="rounded-2xl px-4 py-2.5 text-xs font-semibold border flex items-center justify-between"
            style={{
              backgroundColor: 'rgba(5, 150, 105, 0.11)',
              borderColor: 'rgba(5, 150, 105, 0.30)',
              color: '#059669',
            }}
          >
            <span>{importToast}</span>
            <button onClick={() => setImportToast(null)} className="opacity-70 hover:opacity-100 ml-3">
              ×
            </button>
          </section>
        )}

        {/* 1 Gün Öncesi "Yarın bu var, dikkat et!" Uyarı Şeridi */}
        {tomorrowEvents.length > 0 && (
          <section
            className="rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs border"
            style={{
              backgroundColor: 'rgba(225, 29, 72, 0.09)',
              borderColor: 'rgba(225, 29, 72, 0.28)',
            }}
          >
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <span className="font-bold text-rose-600">Yarın bu var, dikkat et: </span>
                {tomorrowEvents.map((ev, i) => (
                  <button
                    key={ev.id}
                    onClick={() => openEditEvent(ev)}
                    className="underline font-semibold hover:opacity-80 mr-2"
                  >
                    {ev.title}
                    {ev.startTime ? ` (${ev.startTime})` : ''}
                    {i < tomorrowEvents.length - 1 ? ',' : ''}
                  </button>
                ))}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-600">
              1 Gün Kaldı
            </span>
          </section>
        )}

        {/* Gezinti, Görünüm Seçici ve Arama/Filtre Çubuğu */}
        <section className="surface rounded-2xl p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Ay / Hafta Gezinti */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleNavigate(-1)}
                className="p-1.5 rounded-lg subtle hover:opacity-80"
                aria-label="Önceki"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setAnchorDate(todayKey)}
                className="px-2.5 py-1 rounded-lg subtle text-xs font-semibold hover:opacity-80"
              >
                Bugün
              </button>
              <button
                onClick={() => handleNavigate(1)}
                className="p-1.5 rounded-lg subtle hover:opacity-80"
                aria-label="Sonraki"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <h2 className="text-sm sm:text-base font-bold ml-1.5">
                {TR_MONTHS[anchorObj.getMonth()]} {anchorObj.getFullYear()}
              </h2>
            </div>

            {/* Görünüm Sekmeleri (Varsayılan: Aylık Çok Haftalı Plan) */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ders, hoca, not ara..."
                  className="pl-8 pr-3 py-1.5 rounded-xl subtle text-xs outline-none w-full sm:w-48"
                  style={{ color: 'var(--text-main)' }}
                />
              </div>

              <div className="subtle rounded-xl p-0.5 flex items-center text-xs font-semibold shrink-0">
                {(
                  [
                    ['month', 'Aylık'],
                    ['week', 'Haftalık'],
                    ['list', 'Liste'],
                  ] as [CalendarView, string][]
                ).map(([v, label]) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    className="px-2.5 py-1 rounded-lg transition"
                    style={
                      view === v
                        ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Ders Renkleri + Kategori Filtre Çipleri (Mobilde yatay kaydırılabilir) */}
          <div className="flex items-center gap-1.5 pt-2 border-t text-[11px] overflow-x-auto flex-nowrap sm:flex-wrap no-scrollbar" style={{ borderColor: 'var(--border-main)' }}>
            <button
              onClick={() => {
                setFilterCategory('all');
                setFilterCourseId('all');
              }}
              className="shrink-0 px-2 py-0.5 rounded-full font-semibold transition"
              style={
                filterCategory === 'all' && filterCourseId === 'all'
                  ? { backgroundColor: 'var(--accent-main)', color: '#fff' }
                  : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }
              }
            >
              Tümü ({data.events.length})
            </button>

            {CATEGORY_LIST.map((cat) => {
              const active = filterCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setFilterCategory(active ? 'all' : cat.id)}
                  className="shrink-0 px-2 py-0.5 rounded-full font-semibold transition"
                  style={{
                    backgroundColor: active ? cat.hex : cat.badgeBg,
                    color: active ? '#fff' : cat.badgeText,
                  }}
                >
                  {cat.shortLabel}
                </button>
              );
            })}

            <span className="mx-1 opacity-30 hidden sm:inline">|</span>

            {activeTermCourses.map((c) => {
              const sw = getCourseColor(c.colorId);
              const active = filterCourseId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setFilterCourseId(active ? 'all' : c.id)}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold transition"
                  style={{
                    backgroundColor: active ? sw.hex : sw.softBg,
                    color: active ? '#fff' : sw.hex,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: active ? '#fff' : sw.hex }}
                  />
                  {c.code || c.name}
                </button>
              );
            })}

            {syncStatus && (
              <span className="ml-auto inline-flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                <Cloud className="w-3 h-3" /> {syncStatus}
              </span>
            )}
          </div>
        </section>

        {/* GÖRÜNÜM 1: AYLIK (ÇOK HAFTALI PLAN — VARSAYILAN) */}
        {view === 'month' && (
          <section className="surface rounded-2xl overflow-hidden">
            {/* Hafta Gün Başlıkları */}
            <div
              className="grid grid-cols-7 border-b text-center text-[11px] sm:text-xs font-semibold py-2"
              style={{ borderColor: 'var(--border-main)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
            >
              {TR_DAYS_SHORT.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            {/* Gün Hücreleri (5-6 hafta aynı anda görünür) */}
            <div className="grid grid-cols-7">
              {monthCells.map((cell) => {
                const dayEvents = eventsByDate.get(cell.dateKey) ?? [];
                const isToday = cell.dateKey === todayKey;
                const isDropOver = dragOverDate === cell.dateKey;
                const dayNum = parseDateKey(cell.dateKey).getDate();

                return (
                  <div
                    key={cell.dateKey}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverDate !== cell.dateKey) setDragOverDate(cell.dateKey);
                    }}
                    onDragLeave={() => {
                      if (dragOverDate === cell.dateKey) setDragOverDate(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnDate(cell.dateKey);
                    }}
                    onClick={() => setSelectedDayKey(cell.dateKey)}
                    className={`min-h-[78px] sm:min-h-[126px] p-1 sm:p-1.5 border-b border-r flex flex-col gap-1 transition cursor-pointer overflow-hidden ${
                      isDropOver ? 'drop-target-active' : ''
                    }`}
                    style={{
                      borderColor: 'var(--border-main)',
                      opacity: cell.inCurrentMonth ? 1 : 0.45,
                      backgroundColor:
                        selectedDayKey === cell.dateKey
                          ? 'var(--accent-soft)'
                          : isToday
                          ? 'var(--accent-soft)'
                          : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between px-0.5">
                      <span
                        className={`text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center ${
                          isToday ? 'w-5 h-5 sm:w-6 sm:h-6 rounded-full text-white' : ''
                        }`}
                        style={isToday ? { backgroundColor: 'var(--accent-main)' } : undefined}
                      >
                        {dayNum}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="sm:hidden text-[9px] font-bold opacity-60">
                          {dayEvents.length}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDayKey(cell.dateKey);
                        }}
                        className="opacity-0 hover:opacity-100 focus:opacity-100 p-0.5 rounded text-[10px] hidden sm:inline-flex"
                        title="Bu günü aç"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex flex-col gap-0.5 sm:gap-1 flex-1 min-w-0">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <EventCard
                          key={ev.id}
                          event={ev}
                          course={ev.courseId ? courseMap.get(ev.courseId) : undefined}
                          compact
                          onClick={() => setSelectedDayKey(cell.dateKey)}
                          onDragStart={(_, id) => setDraggedEventId(id)}
                        />
                      ))}
                      {dayEvents.length > 3 && (
                        <span className="text-[9px] sm:text-[10px] font-semibold px-1" style={{ color: 'var(--accent-main)' }}>
                          +{dayEvents.length - 3} daha
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* GÖRÜNÜM 2: HAFTALIK DETAYLI SÜRÜKLE-BIRAK */}
        {view === 'week' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            {weekDays.map((dateKey) => {
              const dayEvents = eventsByDate.get(dateKey) ?? [];
              const isToday = dateKey === todayKey;
              const isDropOver = dragOverDate === dateKey;

              return (
                <div
                  key={dateKey}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverDate !== dateKey) setDragOverDate(dateKey);
                  }}
                  onDragLeave={() => {
                    if (dragOverDate === dateKey) setDragOverDate(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnDate(dateKey);
                  }}
                  className={`surface rounded-2xl p-2.5 flex flex-col gap-2 min-h-[220px] transition ${
                    isDropOver ? 'drop-target-active' : ''
                  }`}
                >
                  <div
                    onClick={() => setSelectedDayKey(dateKey)}
                    className="flex items-center justify-between pb-2 border-b text-xs cursor-pointer"
                    style={{ borderColor: 'var(--border-main)' }}
                  >
                    <span
                      className="font-bold"
                      style={isToday ? { color: 'var(--accent-main)' } : undefined}
                    >
                      {formatReadableDate(dateKey)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDayKey(dateKey);
                      }}
                      className="p-1 rounded-lg subtle hover:opacity-80"
                      title="Günü aç / Ekle"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {dayEvents.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-[11px] opacity-40 py-6">
                      Buraya sürükle
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {dayEvents.map((ev) => (
                        <EventCard
                          key={ev.id}
                          event={ev}
                          course={ev.courseId ? courseMap.get(ev.courseId) : undefined}
                          onClick={openEditEvent}
                          onDragStart={(_, id) => setDraggedEventId(id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {/* GÖRÜNÜM 3: LİSTE (YAKLAŞANLAR) */}
        {view === 'list' && (
          <section className="surface rounded-2xl p-4 space-y-2.5">
            {sortedListEvents.length === 0 ? (
              <div className="text-center py-10 text-xs" style={{ color: 'var(--text-muted)' }}>
                Seçili filtrelere uyan etkinlik yok. Sağ üstten <strong>+ Ekle</strong> veya <strong>İçe Aktar</strong> kullanabilirsiniz.
              </div>
            ) : (
              sortedListEvents.map((ev) => (
                <div key={ev.id} className="grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-2 items-start">
                  <div className="text-xs font-semibold pt-2" style={{ color: 'var(--text-muted)' }}>
                    {formatReadableDate(ev.date)}
                  </div>
                  <EventCard
                    event={ev}
                    course={ev.courseId ? courseMap.get(ev.courseId) : undefined}
                    onClick={openEditEvent}
                    onDragStart={(_, id) => setDraggedEventId(id)}
                  />
                </div>
              ))
            )}
          </section>
        )}
      </main>

      {/* Modallar */}
      <DayDetailModal
        dateKey={selectedDayKey}
        events={selectedDayKey ? eventsByDate.get(selectedDayKey) ?? [] : []}
        courses={activeTermCourses}
        onClose={() => setSelectedDayKey(null)}
        onQuickAdd={handleSaveEvent}
        onEditEvent={(ev) => {
          setSelectedDayKey(null);
          openEditEvent(ev);
        }}
        onDeleteEvent={handleDeleteEvent}
        onToggleComplete={handleToggleComplete}
        onOpenFullModal={(dk) => {
          setSelectedDayKey(null);
          openNewEventForDate(dk);
        }}
      />

      <EventModal
        open={eventModalOpen}
        initialDate={modalInitialDate}
        event={editingEvent}
        courses={activeTermCourses}
        onClose={() => setEventModalOpen(false)}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEvent}
      />

      <ImportModal
        open={importModalOpen}
        activeTermId={data.activeTermId}
        activeTermName={activeTerm?.name || 'Aktif Dönem'}
        courses={data.courses}
        existingEvents={data.events}
        onClose={() => setImportModalOpen(false)}
        onImportComplete={(newEvents, updatedCourses) => {
          const { mergedEvents, addedCount, updatedCount, skippedCount } = mergeImportedEvents(
            data.events,
            newEvents
          );
          updateData((prev) => ({
            ...prev,
            courses: updatedCourses,
            events: mergedEvents,
          }));
          const parts = [
            addedCount > 0 ? `${addedCount} yeni eklendi` : null,
            updatedCount > 0 ? `${updatedCount} güncellendi` : null,
            skippedCount > 0 ? `${skippedCount} zaten güncel (çift kayıt engellendi)` : null,
          ].filter(Boolean);
          if (parts.length > 0) showToast(`İçe aktarım tamamlandı: ${parts.join(' · ')}`);
        }}
      />

      <CoursesModal
        open={coursesModalOpen}
        terms={data.terms}
        activeTermId={data.activeTermId}
        courses={data.courses}
        onClose={() => setCoursesModalOpen(false)}
        onSelectActiveTerm={(termId) => {
          setFilterCourseId('all');
          updateData((prev) => ({ ...prev, activeTermId: termId }));
        }}
        onAddTerm={(termName) => {
          const id = `term-${Date.now()}`;
          setFilterCourseId('all');
          updateData((prev) => ({
            ...prev,
            terms: [...prev.terms, { id, name: termName }],
            activeTermId: id,
          }));
        }}
        onDeleteTerm={(termId) => {
          updateData((prev) => {
            if (prev.terms.length <= 1) return prev;
            const remainingTerms = prev.terms.filter((t) => t.id !== termId);
            const nextActive =
              prev.activeTermId === termId ? remainingTerms[0].id : prev.activeTermId;
            return {
              ...prev,
              terms: remainingTerms,
              activeTermId: nextActive,
              courses: prev.courses.filter((c) => c.termId !== termId),
            };
          });
        }}
        onUpdateCourses={(updatedCourses) => {
          updateData((prev) => ({ ...prev, courses: updatedCourses }));
        }}
      />

      <SettingsModal
        open={settingsModalOpen}
        settings={settings}
        snapshot={data}
        syncStatus={syncStatus}
        onClose={() => setSettingsModalOpen(false)}
        onUpdateSettings={setSettings}
        onPushCloud={handleManualPush}
        onPullCloud={handleManualPull}
        onRestoreJson={(restored) => {
          setData(normalizeSnapshot({ ...restored, updatedAt: new Date().toISOString() }));
          setSyncStatus('JSON yedeği geri yüklendi ✓');
        }}
      />
    </div>
  );
}

export default App;

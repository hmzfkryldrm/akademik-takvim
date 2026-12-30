import React, { useEffect, useState } from 'react';
import { CalendarEvent, CourseProfile, EventCategory } from '../types';
import { CATEGORY_LIST, CATEGORY_META, getCourseColor } from '../lib/colors';
import { formatReadableDate, getMiniCountdown } from '../lib/dateUtils';
import { formatEventDisplayTitle } from '../lib/importer';
import {
  X,
  Plus,
  Clock,
  MapPin,
  Pencil,
  Trash2,
  CheckCircle2,
  Circle,
  SlidersHorizontal,
} from 'lucide-react';

interface DayDetailModalProps {
  dateKey: string | null;
  events: CalendarEvent[];
  courses: CourseProfile[];
  onClose: () => void;
  onQuickAdd: (event: CalendarEvent) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onOpenFullModal: (dateKey: string) => void;
}

export const DayDetailModal: React.FC<DayDetailModalProps> = ({
  dateKey,
  events,
  courses,
  onClose,
  onQuickAdd,
  onEditEvent,
  onDeleteEvent,
  onToggleComplete,
  onOpenFullModal,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EventCategory>('vize');
  const [courseId, setCourseId] = useState('');
  const [startTime, setStartTime] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!dateKey) return;
    setTitle('');
    setStartTime('');
    setNote('');
    setCourseId('');
  }, [dateKey]);

  if (!dateKey) return null;

  const countdown = getMiniCountdown(dateKey);
  const courseMap = new Map(courses.map((c) => [c.id, c]));

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedCourse = courses.find((c) => c.id === courseId);
    const rawTitle = title.trim() || selectedCourse?.name || '';
    if (!rawTitle) return;

    const now = new Date().toISOString();
    onQuickAdd({
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: formatEventDisplayTitle(rawTitle, category),
      date: dateKey,
      startTime: startTime.trim() || undefined,
      category,
      courseId: selectedCourse?.id,
      courseCode: selectedCourse?.code,
      instructor: selectedCourse?.instructorInitials,
      section: selectedCourse?.section,
      tags: [],
      notes: note.trim(),
      completed: false,
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    });

    setTitle('');
    setStartTime('');
    setNote('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="surface w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobilde alt çekmece tutamacı */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="w-10 h-1 rounded-full opacity-30" style={{ backgroundColor: 'var(--text-muted)' }} />
        </div>

        {/* Başlık */}
        <div
          className="px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-main)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base font-bold truncate">{formatReadableDate(dateKey)}</h2>
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0"
              style={
                countdown.urgency === 'tomorrow'
                  ? { backgroundColor: 'rgba(225,29,72,0.16)', color: '#e11d48' }
                  : countdown.urgency === 'today'
                  ? { backgroundColor: 'rgba(2,132,199,0.16)', color: '#0284c7' }
                  : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }
              }
            >
              {countdown.label}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl subtle hover:opacity-80"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ÜST BÖLÜM: O Günün Etkinlik Listesi */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>
              Bu Günün Planı ({events.length})
            </span>
          </div>

          {events.length === 0 ? (
            <div
              className="rounded-2xl p-5 text-center text-xs subtle"
              style={{ color: 'var(--text-muted)' }}
            >
              Bu gün için planlı etkinlik yok. Aşağıdaki ekleme panosundan hemen ekleyebilirsiniz.
            </div>
          ) : (
            <div className="space-y-2">
              {events.map((ev) => {
                const course = ev.courseId ? courseMap.get(ev.courseId) : undefined;
                const sw = course ? getCourseColor(course.colorId) : null;
                const cat = CATEGORY_META[ev.category];
                const accent = sw ? sw.hex : cat.hex;

                return (
                  <div
                    key={ev.id}
                    className="rounded-2xl p-3 subtle border space-y-1.5 transition"
                    style={{
                      borderLeft: `4px solid ${accent}`,
                      opacity: ev.completed ? 0.6 : 1,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleComplete(ev.id)}
                        className="flex items-start gap-2 text-left min-w-0 flex-1"
                      >
                        {ev.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-4 h-4 opacity-40 shrink-0 mt-0.5" />
                        )}
                        <span
                          className={`text-sm font-semibold leading-snug ${
                            ev.completed ? 'line-through' : ''
                          }`}
                        >
                          {ev.title}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditEvent(ev)}
                          className="p-1.5 rounded-lg surface hover:opacity-80"
                          title="Düzenle"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(ev.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Ders + Kategori + Etiketler */}
                    <div className="flex flex-wrap items-center gap-1.5 pl-6">
                      {course && (
                        <span
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold"
                          style={{ backgroundColor: sw!.softBg, color: sw!.hex }}
                        >
                          {course.code || course.name}
                          {ev.instructor ? ` · ${ev.instructor}` : ''}
                        </span>
                      )}
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-semibold"
                        style={{ backgroundColor: cat.badgeBg, color: cat.badgeText }}
                      >
                        {cat.label}
                      </span>
                      {ev.tags.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded text-[11px] surface"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          #{t}
                        </span>
                      ))}
                    </div>

                    {/* Saat & Konum */}
                    {(ev.startTime || ev.location) && (
                      <div
                        className="flex flex-wrap items-center gap-3 pl-6 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {ev.startTime && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {ev.startTime}
                            {ev.endTime ? `–${ev.endTime}` : ''}
                          </span>
                        )}
                        {ev.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {ev.location}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Notlar */}
                    {ev.notes && (
                      <p
                        className="pl-6 text-xs leading-relaxed pt-0.5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {ev.notes}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ALT BÖLÜM: Sabit Hızlı Ekleme Panosu */}
        <form
          onSubmit={handleQuickSubmit}
          className="border-t p-4 sm:px-5 space-y-2.5 text-xs"
          style={{
            borderColor: 'var(--border-main)',
            backgroundColor: 'var(--bg-subtle)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent-main)' }} />
              Bu Güne Hızlı Ekle
            </span>
            <button
              type="button"
              onClick={() => onOpenFullModal(dateKey)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline"
              style={{ color: 'var(--accent-main)' }}
            >
              <SlidersHorizontal className="w-3 h-3" />
              Detaylı Form
            </button>
          </div>

          {/* Başlık + Saat */}
          <div className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Termodinamik Final veya Proje Teslimi..."
              className="flex-1 min-w-0 rounded-xl px-3 py-2 surface outline-none text-xs"
              style={{ color: 'var(--text-main)' }}
            />
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-24 shrink-0 rounded-xl px-2 py-2 surface outline-none text-xs"
              style={{ color: 'var(--text-main)' }}
            />
          </div>

          {/* Kategori Seçici (yatay kaydırılabilir, mobil dostu) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORY_LIST.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className="shrink-0 px-2.5 py-1 rounded-lg font-semibold transition"
                  style={{
                    backgroundColor: active ? c.hex : c.badgeBg,
                    color: active ? '#fff' : c.badgeText,
                  }}
                >
                  {c.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Ders Seçimi + Kısa Not + Ekle Butonu */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
            <select
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                const c = courses.find((x) => x.id === e.target.value);
                if (c && !title.trim()) setTitle(c.name);
              }}
              className="rounded-xl px-2.5 py-2 surface outline-none text-xs"
              style={{ color: 'var(--text-main)' }}
            >
              <option value="">Ders seç (opsiyonel)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code ? `${c.code} — ` : ''}{c.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Kısa not (opsiyonel)"
              className="rounded-xl px-3 py-2 surface outline-none text-xs"
              style={{ color: 'var(--text-main)' }}
            />

            <button
              type="submit"
              disabled={!title.trim() && !courseId}
              className="px-4 py-2 rounded-xl text-white font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-40 transition"
              style={{ backgroundColor: 'var(--accent-main)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Ekle
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

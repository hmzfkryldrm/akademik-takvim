import React, { useEffect, useState } from 'react';
import { CalendarEvent, CourseProfile, EventCategory } from '../types';
import { CATEGORY_LIST, getCourseColor } from '../lib/colors';
import { formatEventDisplayTitle } from '../lib/importer';
import { X, Trash2, Tag, Plus, CheckCircle2 } from 'lucide-react';

interface EventModalProps {
  open: boolean;
  initialDate: string;
  event?: CalendarEvent | null;
  courses: CourseProfile[];
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
  onDelete?: (id: string) => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  open,
  initialDate,
  event,
  courses,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('');
  const [category, setCategory] = useState<EventCategory>('final');
  const [courseId, setCourseId] = useState<string>('');
  const [instructor, setInstructor] = useState('');
  const [section, setSection] = useState('');
  const [location, setLocation] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [notes, setNotes] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (event) {
      setTitle(event.title);
      setDate(event.date);
      setStartTime(event.startTime || '');
      setEndTime(event.endTime || '');
      setCategory(event.category);
      setCourseId(event.courseId || '');
      setInstructor(event.instructor || '');
      setSection(event.section || '');
      setLocation(event.location || '');
      setTags(event.tags || []);
      setNotes(event.notes || '');
      setCompleted(Boolean(event.completed));
    } else {
      setTitle('');
      setDate(initialDate);
      setStartTime('10:00');
      setEndTime('');
      setCategory('vize');
      setCourseId('');
      setInstructor('');
      setSection('');
      setLocation('');
      setTags([]);
      setNotes('');
      setCompleted(false);
    }
    setTagInput('');
  }, [open, event, initialDate]);

  if (!open) return null;

  const handleCourseChange = (newCourseId: string) => {
    setCourseId(newCourseId);
    const c = courses.find((x) => x.id === newCourseId);
    if (c) {
      if (!title.trim()) {
        setTitle(formatEventDisplayTitle(c.name, category));
      }
      if (!instructor && c.instructorInitials) setInstructor(c.instructorInitials);
      if (!section && c.section) setSection(c.section);
    }
  };

  const handleAddTag = () => {
    const clean = tagInput.trim().replace(/^#/, '');
    if (clean && !tags.includes(clean)) {
      setTags([...tags, clean]);
    }
    setTagInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawTitle = title.trim();
    if (!rawTitle || !date) return;

    const selectedCourse = courses.find((c) => c.id === courseId);
    const finalTitle = formatEventDisplayTitle(rawTitle, category);
    const now = new Date().toISOString();

    onSave({
      id: event?.id || `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: finalTitle,
      date,
      startTime: startTime.trim() || undefined,
      endTime: endTime.trim() || undefined,
      category,
      courseId: selectedCourse?.id,
      courseCode: selectedCourse?.code,
      instructor: instructor.trim() || undefined,
      section: section.trim() || undefined,
      location: location.trim() || undefined,
      tags,
      notes: notes.trim(),
      completed,
      source: event?.source || 'manual',
      createdAt: event?.createdAt || now,
      updatedAt: now,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="surface w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-main)' }}>
          <h2 className="text-base font-semibold">
            {event ? 'Etkinliği Düzenle' : 'Yeni Etkinlik / Sınav Ekle'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg subtle hover:opacity-80"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          {/* Başlık */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
              Başlık (tür bilgisi mobilde de görünmesi için başlığa eklenir)
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Akışkanlar Mekaniği — Final"
              className="w-full rounded-xl px-3 py-2 subtle outline-none"
              style={{ color: 'var(--text-main)' }}
            />
          </div>

          {/* Tür / Kategori */}
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
              Genel Başlık Kategorisi
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_LIST.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold transition border"
                    style={{
                      backgroundColor: active ? cat.hex : cat.badgeBg,
                      color: active ? '#ffffff' : cat.badgeText,
                      borderColor: active ? cat.hex : 'transparent',
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ders Seçimi (Ders Rengi için) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
                Bağlı Ders (Ders Rengi)
              </label>
              <select
                value={courseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full rounded-xl px-3 py-2 subtle outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              >
                <option value="">Ders bağımsız (Genel)</option>
                {courses.map((c) => {
                  const swatch = getCourseColor(c.colorId);
                  return (
                    <option key={c.id} value={c.id}>
                      ● {c.code ? `${c.code} — ` : ''}{c.name} ({swatch.label})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
                Tarih
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl px-3 py-2 subtle outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
            </div>
          </div>

          {/* Saat & Yer */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>Başlangıç</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl px-2.5 py-2 subtle outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>Bitiş</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl px-2.5 py-2 subtle outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>Derslik / Yer</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Amfi B-204"
                className="w-full rounded-xl px-2.5 py-2 subtle outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
            </div>
          </div>

          {/* Hoca & Şube */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>Hoca Baş Harfleri</label>
              <input
                type="text"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                placeholder="Örn: A.K."
                className="w-full rounded-xl px-3 py-2 subtle outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>Şube / Grup</label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="Örn: Şube 1"
                className="w-full rounded-xl px-3 py-2 subtle outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
            </div>
          </div>

          {/* Etiketler */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
              Etiketler (#tag)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Etiket yazıp Enter'a basın (örn: Hesap Makinesi)"
                className="flex-1 rounded-xl px-3 py-1.5 subtle outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="px-3 py-1.5 rounded-xl subtle text-xs font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Ekle
              </button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs subtle"
                  >
                    <Tag className="w-3 h-3 opacity-60" />
                    {t}
                    <button
                      type="button"
                      onClick={() => setTags(tags.filter((x) => x !== t))}
                      className="ml-0.5 opacity-60 hover:opacity-100"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Notlar */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
              Notlar
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Çalışılacak konular, teslim kuralları, hatırlatmalar..."
              className="w-full rounded-xl px-3 py-2 subtle outline-none text-xs"
              style={{ color: 'var(--text-main)' }}
            />
          </div>

          {event && (
            <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={completed}
                onChange={(e) => setCompleted(e.target.checked)}
                className="rounded"
              />
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Tamamlandı olarak işaretle (bildirimleri kapatır)</span>
            </label>
          )}

          {/* Alt Butonlar */}
          <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border-main)' }}>
            {event && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(event.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-500/10 transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Sil
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium subtle"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition"
                style={{ backgroundColor: 'var(--accent-main)' }}
              >
                {event ? 'Değişiklikleri Kaydet' : 'Takvime Ekle'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

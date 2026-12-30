import React, { useState } from 'react';
import { CourseProfile } from '../types';
import { COURSE_PALETTE, getCourseColor, pickNextCourseColorId } from '../lib/colors';
import { X, Plus, Trash2, BookOpen } from 'lucide-react';

interface CoursesModalProps {
  open: boolean;
  courses: CourseProfile[];
  onClose: () => void;
  onUpdateCourses: (courses: CourseProfile[]) => void;
}

export const CoursesModal: React.FC<CoursesModalProps> = ({
  open,
  courses,
  onClose,
  onUpdateCourses,
}) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [section, setSection] = useState('');
  const [colorId, setColorId] = useState(() => pickNextCourseColorId(courses.map((c) => c.colorId)));

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const next: CourseProfile = {
      id: `c-${Date.now()}`,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      colorId,
      instructorInitials: instructor.trim() || undefined,
      section: section.trim() || undefined,
    };
    const updated = [...courses, next];
    onUpdateCourses(updated);
    setCode('');
    setName('');
    setInstructor('');
    setSection('');
    setColorId(pickNextCourseColorId(updated.map((c) => c.colorId)));
  };

  const handleColorChange = (id: string, newColorId: string) => {
    onUpdateCourses(courses.map((c) => (c.id === id ? { ...c, colorId: newColorId } : c)));
  };

  const handleDelete = (id: string) => {
    onUpdateCourses(courses.filter((c) => c.id !== id));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="surface w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-main)' }}>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-main)' }} />
            Derslerim, Renkler &amp; Hoca Profili
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg subtle">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Yeni Ders Ekle */}
        <form onSubmit={handleAdd} className="rounded-xl p-3.5 subtle space-y-3 text-xs">
          <div className="font-semibold">Yeni Ders Ekle</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ders Kodu (Örn: MM301)"
              className="rounded-lg px-2.5 py-1.5 surface outline-none"
              style={{ color: 'var(--text-main)' }}
            />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ders Adı (Örn: Termodinamik)"
              className="rounded-lg px-2.5 py-1.5 surface outline-none"
              style={{ color: 'var(--text-main)' }}
            />
            <input
              type="text"
              value={instructor}
              onChange={(e) => setInstructor(e.target.value)}
              placeholder="Hoca Baş Harfleri (Örn: A.K.)"
              className="rounded-lg px-2.5 py-1.5 surface outline-none"
              style={{ color: 'var(--text-main)' }}
            />
            <input
              type="text"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              placeholder="Şube (Örn: Şube 1)"
              className="rounded-lg px-2.5 py-1.5 surface outline-none"
              style={{ color: 'var(--text-main)' }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {COURSE_PALETTE.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  title={sw.label}
                  onClick={() => setColorId(sw.id)}
                  className="w-5 h-5 rounded-full transition transform"
                  style={{
                    backgroundColor: sw.hex,
                    outline: colorId === sw.id ? '2px solid var(--text-main)' : 'none',
                    outlineOffset: '2px',
                  }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-white font-semibold"
              style={{ backgroundColor: 'var(--accent-main)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Dersi Ekle
            </button>
          </div>
        </form>

        {/* Mevcut Dersler */}
        <div className="space-y-2 text-xs">
          {courses.length === 0 ? (
            <p className="text-center py-4" style={{ color: 'var(--text-muted)' }}>
              Henüz kayıtlı ders yok. Yukarıdan ekleyin veya içe aktarım sırasında otomatik oluşsun.
            </p>
          ) : (
            courses.map((c) => {
              const sw = getCourseColor(c.colorId);
              return (
                <div
                  key={c.id}
                  className="rounded-xl p-3 subtle flex flex-wrap items-center justify-between gap-2"
                  style={{ borderLeft: `4px solid ${sw.hex}` }}
                >
                  <div>
                    <div className="font-semibold text-sm">
                      {c.code ? `${c.code} — ` : ''}{c.name}
                    </div>
                    <div style={{ color: 'var(--text-muted)' }}>
                      {c.instructorInitials ? `Hoca: ${c.instructorInitials}` : 'Hoca belirtilmedi'}
                      {c.section ? ` · ${c.section}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={c.colorId}
                      onChange={(e) => handleColorChange(c.id, e.target.value)}
                      className="rounded-lg px-2 py-1 surface text-xs outline-none"
                      style={{ color: sw.hex, fontWeight: 600 }}
                    >
                      {COURSE_PALETTE.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10"
                      title="Dersi sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

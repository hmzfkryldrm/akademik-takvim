import React, { useState } from 'react';
import { AcademicTerm, CourseProfile } from '../types';
import { COURSE_PALETTE, getCourseColor, pickNextCourseColorId } from '../lib/colors';
import { X, Plus, Trash2, BookOpen, CalendarRange, Check } from 'lucide-react';

interface CoursesModalProps {
  open: boolean;
  terms: AcademicTerm[];
  activeTermId: string;
  courses: CourseProfile[];
  onClose: () => void;
  onSelectActiveTerm: (termId: string) => void;
  onAddTerm: (name: string) => void;
  onDeleteTerm: (termId: string) => void;
  onUpdateCourses: (courses: CourseProfile[]) => void;
}

export const CoursesModal: React.FC<CoursesModalProps> = ({
  open,
  terms,
  activeTermId,
  courses,
  onClose,
  onSelectActiveTerm,
  onAddTerm,
  onDeleteTerm,
  onUpdateCourses,
}) => {
  const [newTermName, setNewTermName] = useState('');
  const [showNewTermInput, setShowNewTermInput] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [section, setSection] = useState('');

  const termCourses = courses.filter((c) => c.termId === activeTermId);
  const [colorId, setColorId] = useState(() =>
    pickNextCourseColorId(termCourses.map((c) => c.colorId))
  );

  if (!open) return null;

  const activeTerm = terms.find((t) => t.id === activeTermId) ?? terms[0];

  const handleCreateTerm = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTermName.trim();
    if (!clean) return;
    onAddTerm(clean);
    setNewTermName('');
    setShowNewTermInput(false);
  };

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const next: CourseProfile = {
      id: `c-${Date.now()}`,
      termId: activeTermId,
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
    const updatedTermCourses = updated.filter((c) => c.termId === activeTermId);
    setColorId(pickNextCourseColorId(updatedTermCourses.map((c) => c.colorId)));
  };

  const handleColorChange = (id: string, newColorId: string) => {
    onUpdateCourses(courses.map((c) => (c.id === id ? { ...c, colorId: newColorId } : c)));
  };

  const handleDeleteCourse = (id: string) => {
    onUpdateCourses(courses.filter((c) => c.id !== id));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="surface w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b pb-3"
          style={{ borderColor: 'var(--border-main)' }}
        >
          <h2 className="text-base font-semibold flex items-center gap-2">
            <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-main)' }} />
            Derslerim — Dönem Bazlı Yönetim
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg subtle">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dönem Seçici & Yeni Dönem Ekleme */}
        <div className="rounded-xl p-3.5 subtle space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold flex items-center gap-1.5">
              <CalendarRange className="w-3.5 h-3.5" style={{ color: 'var(--accent-main)' }} />
              Akademik Dönemler
            </span>
            <button
              type="button"
              onClick={() => setShowNewTermInput((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold surface hover:opacity-85"
              style={{ color: 'var(--accent-main)' }}
            >
              <Plus className="w-3 h-3" /> Yeni Dönem
            </button>
          </div>

          {/* Dönem Sekmeleri */}
          <div className="flex flex-wrap items-center gap-1.5">
            {terms.map((t) => {
              const active = t.id === activeTermId;
              const count = courses.filter((c) => c.termId === t.id).length;
              return (
                <div
                  key={t.id}
                  className="inline-flex items-center rounded-xl border overflow-hidden"
                  style={{
                    backgroundColor: active ? 'var(--accent-main)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent-main)' : 'var(--border-main)',
                    color: active ? '#fff' : 'var(--text-main)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectActiveTerm(t.id)}
                    className="px-3 py-1.5 font-semibold inline-flex items-center gap-1.5"
                  >
                    {active && <Check className="w-3 h-3" />}
                    <span>{t.name}</span>
                    <span className="opacity-75 text-[10px]">({count})</span>
                  </button>
                  {terms.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteTerm(t.id)}
                      title="Dönemi sil"
                      className="px-1.5 py-1.5 hover:bg-black/15"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {showNewTermInput && (
            <form onSubmit={handleCreateTerm} className="flex gap-2 pt-1">
              <input
                type="text"
                autoFocus
                value={newTermName}
                onChange={(e) => setNewTermName(e.target.value)}
                placeholder="Örn: 2026-2027 Bahar veya 2027 Yaz"
                className="flex-1 rounded-lg px-3 py-1.5 surface outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-white font-semibold"
                style={{ backgroundColor: 'var(--accent-main)' }}
              >
                Oluştur
              </button>
            </form>
          )}
        </div>

        {/* Aktif Döneme Yeni Ders Ekle */}
        <form onSubmit={handleAddCourse} className="rounded-xl p-3.5 subtle space-y-3 text-xs">
          <div className="font-semibold">
            <span style={{ color: 'var(--accent-main)' }}>{activeTerm?.name}</span> Dönemine Ders Ekle
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ders Kodu (Örn: MM304)"
              className="rounded-lg px-2.5 py-1.5 surface outline-none"
              style={{ color: 'var(--text-main)' }}
            />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ders Adı (Örn: Makina Elemanları II)"
              className="rounded-lg px-2.5 py-1.5 surface outline-none"
              style={{ color: 'var(--text-main)' }}
            />
            <input
              type="text"
              value={instructor}
              onChange={(e) => setInstructor(e.target.value)}
              placeholder="Hoca Adı veya Baş Harfleri"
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

        {/* Seçili Dönemin Dersleri */}
        <div className="space-y-2 text-xs">
          <div className="font-semibold" style={{ color: 'var(--text-muted)' }}>
            {activeTerm?.name} Dersleri ({termCourses.length})
          </div>
          {termCourses.length === 0 ? (
            <p className="text-center py-5 rounded-xl subtle" style={{ color: 'var(--text-muted)' }}>
              Bu dönem için henüz ders eklenmedi. Yukarıdan ekleyebilir veya İçe Aktar ile ekran görüntüsünden çekebilirsiniz.
            </p>
          ) : (
            termCourses.map((c) => {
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
                      onClick={() => handleDeleteCourse(c.id)}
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

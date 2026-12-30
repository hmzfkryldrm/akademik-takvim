import React, { useState } from 'react';
import {
  AmbiguousCourseGroup,
  CalendarEvent,
  CourseProfile,
  EventCategory,
  ParsedScheduleRow,
} from '../types';
import {
  buildDemoGeneralExamText,
  ExtractedUserCourse,
  extractUserCoursesFromText,
  formatEventDisplayTitle,
  matchScheduleWithUserCourses,
  normalizeCode,
  normalizeText,
  parseExcelOrCsvFile,
  parseLinesToScheduleRows,
  parsePdfFile,
  runLocalOcr,
} from '../lib/importer';
import { CATEGORY_LIST, pickNextCourseColorId } from '../lib/colors';
import { formatReadableDate } from '../lib/dateUtils';
import {
  Upload,
  FileSpreadsheet,
  Image as ImageIcon,
  X,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Loader2,
} from 'lucide-react';

interface ImportModalProps {
  open: boolean;
  activeTermId: string;
  activeTermName: string;
  courses: CourseProfile[];
  existingEvents: CalendarEvent[];
  onClose: () => void;
  onImportComplete: (newEvents: CalendarEvent[], updatedCourses: CourseProfile[]) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  activeTermId,
  activeTermName,
  courses,
  existingEvents,
  onClose,
  onImportComplete,
}) => {
  const [defaultCategory, setDefaultCategory] = useState<EventCategory>('final');
  const [scheduleText, setScheduleText] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedScheduleRow[]>([]);
  const [userCourseText, setUserCourseText] = useState('');
  const [useSavedCourses, setUseSavedCourses] = useState(true);

  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Eşleştirme sonucu & Hoca/Şube sorucu
  const [step, setStep] = useState<'upload' | 'resolve'>('upload');
  const [autoMatched, setAutoMatched] = useState<ParsedScheduleRow[]>([]);
  const [ambiguousGroups, setAmbiguousGroups] = useState<AmbiguousCourseGroup[]>([]);
  const [selectedAutoIds, setSelectedAutoIds] = useState<Set<string>>(new Set());

  if (!open) return null;

  const resetAll = () => {
    setStep('upload');
    setScheduleText('');
    setParsedRows([]);
    setUserCourseText('');
    setAutoMatched([]);
    setAmbiguousGroups([]);
    setSelectedAutoIds(new Set());
    setErrorMsg(null);
    setBusyMessage(null);
    setOcrProgress(0);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

  const handleScheduleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg('Dosya boyutu 15 MB sınırını aşıyor. Daha küçük bir dosya seçin.');
      e.target.value = '';
      return;
    }
    setErrorMsg(null);
    const ext = file.name.toLowerCase().split('.').pop() || '';

    try {
      if (['xlsx', 'xls', 'csv'].includes(ext)) {
        setBusyMessage('Excel / CSV takvimi tarayıcıda okunuyor...');
        const rows = await parseExcelOrCsvFile(file, defaultCategory);
        setParsedRows(rows);
        setScheduleText(rows.map((r) => r.rawText).join('\n'));
      } else if (ext === 'pdf') {
        setBusyMessage('PDF takvimi 2D tablo geometrisiyle ayrıştırılıyor...');
        const rows = await parsePdfFile(file, defaultCategory);
        setParsedRows(rows);
        setScheduleText(
          rows
            .map((r) =>
              [r.courseCode, r.date, r.startTime, r.instructor, r.location].filter(Boolean).join(' | ')
            )
            .join('\n')
        );
      } else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
        setBusyMessage('Takvim görseli yerel OCR ile okunuyor...');
        setOcrProgress(5);
        const text = await runLocalOcr(file, (p) => setOcrProgress(p));
        setScheduleText(text);
        const rows = parseLinesToScheduleRows(text.split(/\r?\n/), defaultCategory);
        setParsedRows(rows);
      } else {
        const text = await file.text();
        setScheduleText(text);
        const rows = parseLinesToScheduleRows(text.split(/\r?\n/), defaultCategory);
        setParsedRows(rows);
      }
    } catch (err) {
      setErrorMsg(
        `Dosya okunamadı: ${err instanceof Error ? err.message : 'Bilinmeyen hata'}. Metni aşağıya doğrudan yapıştırabilirsiniz.`
      );
    } finally {
      setBusyMessage(null);
      setOcrProgress(0);
      e.target.value = '';
    }
  };

  const handleCourseScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      setBusyMessage('Ders ekran görüntüsü yerel OCR ile taranıyor (ilk açılışta dil paketi inebilir)...');
      setOcrProgress(5);
      const text = await runLocalOcr(file, (p) => setOcrProgress(p));
      setUserCourseText((prev) => (prev.trim() ? `${prev}\n${text}` : text));
    } catch (err) {
      setErrorMsg(
        `OCR başarısız oldu: ${err instanceof Error ? err.message : 'Bilinmeyen hata'}`
      );
    } finally {
      setBusyMessage(null);
      setOcrProgress(0);
      e.target.value = '';
    }
  };

  const handleRunDemo = () => {
    const demoText = buildDemoGeneralExamText();
    setScheduleText(demoText);
    setParsedRows(parseLinesToScheduleRows(demoText.split('\n'), 'final'));
    setUserCourseText('MM301 Akışkanlar Mekaniği\nMM320 Sayısal Analiz\nMM305 Isı Transferi');
    setUseSavedCourses(false);
    setErrorMsg(null);
  };

  const handleAnalyzeAndMatch = () => {
    setErrorMsg(null);
    const rows =
      parsedRows.length > 0
        ? parsedRows
        : parseLinesToScheduleRows(scheduleText.split(/\r?\n/), defaultCategory);

    if (rows.length === 0) {
      setErrorMsg(
        'Tarih içeren geçerli bir takvim satırı bulunamadı. Satırlarda 14.01.2027 veya 14 Ocak gibi bir tarih olduğundan emin olun.'
      );
      return;
    }

    const extractedFromInput: ExtractedUserCourse[] = userCourseText.trim()
      ? extractUserCoursesFromText(userCourseText)
      : [];

    const activeTermCourses = courses.filter((c) => c.termId === activeTermId);
    const savedAsExtracted: ExtractedUserCourse[] = useSavedCourses
      ? activeTermCourses.map((c) => ({
          code: c.code,
          name: c.name,
          instructor: c.instructorInitials,
          section: c.section,
        }))
      : [];

    const combinedFilter = [...extractedFromInput, ...savedAsExtracted];
    const { autoMatched: auto, ambiguousGroups: amb } = matchScheduleWithUserCourses(
      rows,
      combinedFilter,
      activeTermCourses
    );

    if (auto.length === 0 && amb.length === 0) {
      setErrorMsg(
        'Aldığınız derslerle eşleşen satır bulunamadı. Ders filtresini boş bırakırsanız tüm takvimi görebilirsiniz.'
      );
      return;
    }

    setAutoMatched(auto);
    setSelectedAutoIds(new Set(auto.map((r) => r.id)));
    setAmbiguousGroups(amb);
    setStep('resolve');
  };

  const toggleAmbiguousOption = (courseKey: string, optionId: string) => {
    setAmbiguousGroups((prev) =>
      prev.map((g) => {
        if (g.courseKey !== courseKey) return g;
        const exists = g.selectedOptionIds.includes(optionId);
        const nextIds = exists
          ? g.selectedOptionIds.filter((id) => id !== optionId)
          : [optionId]; // Varsayılan tek hoca seçimi
        return {
          ...g,
          selectedOptionIds: nextIds,
          resolved: nextIds.length > 0,
        };
      })
    );
  };

  const handleConfirmImport = () => {
    const finalRows: ParsedScheduleRow[] = [
      ...autoMatched.filter((r) => selectedAutoIds.has(r.id)),
      ...ambiguousGroups.flatMap((g) =>
        g.options.filter((o) => g.selectedOptionIds.includes(o.id))
      ),
    ];

    if (finalRows.length === 0) {
      setErrorMsg('Aktarılacak en az bir satır seçin.');
      return;
    }

    const updatedCourses = [...courses];
    const now = new Date().toISOString();

    const newEvents: CalendarEvent[] = finalRows.map((row) => {
      // Aktif dönemdeki dersi bul veya aktif döneme yeni ders profili oluştur + seçilen hocayı kaydet!
      let course = updatedCourses.find(
        (c) =>
          c.termId === activeTermId &&
          ((row.courseCode && normalizeCode(c.code) === normalizeCode(row.courseCode)) ||
            normalizeText(c.name) === normalizeText(row.courseName))
      );

      if (!course && (row.courseCode || row.courseName)) {
        const termUsedColors = updatedCourses
          .filter((c) => c.termId === activeTermId)
          .map((c) => c.colorId);
        const nextColor = pickNextCourseColorId(termUsedColors);
        course = {
          id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          termId: activeTermId,
          code: row.courseCode,
          name: row.courseName,
          colorId: nextColor,
          instructorInitials: row.instructor,
          section: row.section,
        };
        updatedCourses.push(course);
      } else if (course && (row.instructor || row.section)) {
        // Seçilen hocayı ders profiline kaydet ki bir sonraki aktarımda otomatik tanısın
        course = {
          ...course,
          instructorInitials: row.instructor || course.instructorInitials,
          section: row.section || course.section,
        };
        const idx = updatedCourses.findIndex((c) => c.id === course!.id);
        if (idx >= 0) updatedCourses[idx] = course;
      }

      const displayTitle = formatEventDisplayTitle(
        course?.name || row.courseName,
        row.category
      );

      return {
        id: `ev-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: displayTitle,
        date: row.date,
        startTime: row.startTime,
        endTime: row.endTime,
        category: row.category,
        courseId: course?.id,
        courseCode: course?.code || row.courseCode || undefined,
        instructor: row.instructor,
        section: row.section,
        location: row.location,
        tags: [row.location, row.section].filter((x): x is string => Boolean(x)),
        notes: row.instructor ? `Hoca: ${row.instructor} (Otomatik içe aktarıldı)` : 'Otomatik içe aktarıldı',
        source: 'import',
        createdAt: now,
        updatedAt: now,
      };
    });

    onImportComplete(newEvents, updatedCourses);
    handleClose();
  };

  const unresolvedCount = ambiguousGroups.filter((g) => !g.resolved).length;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="surface w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto p-5 space-y-4">
        {/* Başlık */}
        <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-main)' }}>
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Upload className="w-4 h-4" style={{ color: 'var(--accent-main)' }} />
              Akıllı Takvim İçe Aktarım (API Anahtarsız · Yerel)
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              PDF, Excel/CSV ve ders ekran görüntüsü tamamen cihazınızda işlenir.
            </p>
          </div>
          <button onClick={handleClose} className="p-1.5 rounded-lg subtle">
            <X className="w-4 h-4" />
          </button>
        </div>

        {busyMessage && (
          <div className="rounded-xl p-3 subtle flex items-center gap-3 text-xs">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: 'var(--accent-main)' }} />
            <div className="flex-1">
              <div className="font-medium">{busyMessage}</div>
              {ocrProgress > 0 && (
                <div className="w-full h-1.5 rounded-full mt-1.5 overflow-hidden bg-black/10">
                  <div
                    className="h-full transition-all"
                    style={{ width: `${ocrProgress}%`, backgroundColor: 'var(--accent-main)' }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl p-3 text-xs border border-rose-500/30 bg-rose-500/10 text-rose-600 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {step === 'upload' ? (
          <div className="space-y-4 text-xs">
            {/* Varsayılan Tür & Demo Butonu */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium" style={{ color: 'var(--text-muted)' }}>Varsayılan tür:</span>
                {CATEGORY_LIST.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDefaultCategory(c.id)}
                    className="px-2.5 py-1 rounded-lg font-semibold transition"
                    style={{
                      backgroundColor: defaultCategory === c.id ? c.hex : c.badgeBg,
                      color: defaultCategory === c.id ? '#fff' : c.badgeText,
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleRunDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold subtle hover:opacity-80"
                style={{ color: 'var(--accent-main)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Örnek Takvimle Dene
              </button>
            </div>

            {/* 1. Kutu: Genel Sınav / Proje Takvimi */}
            <div className="rounded-xl p-3.5 subtle space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm">1. Okulun Genel Takvimi (PDF / Excel / CSV / Görsel)</span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white font-semibold" style={{ backgroundColor: 'var(--accent-main)' }}>
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Dosya Seç
                  <input
                    type="file"
                    accept=".pdf,.xlsx,.xls,.csv,.txt,.png,.jpg,.jpeg,.webp"
                    onChange={handleScheduleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                rows={4}
                value={scheduleText}
                onChange={(e) => {
                  setScheduleText(e.target.value);
                  setParsedRows([]);
                }}
                placeholder="Dosya seçtiğinizde satırlar buraya düşer. İsterseniz doğrudan tablo satırlarını da yapıştırabilirsiniz (Örn: MM301 Akışkanlar Mekaniği Final | 14.01.2027 | 10:00 | A.K. | Şube 1)"
                className="w-full rounded-xl p-2.5 surface outline-none font-mono text-[11px]"
                style={{ color: 'var(--text-main)' }}
              />
            </div>

            {/* 2. Kutu: Aldığım Dersler (Ekran Görüntüsü OCR) */}
            <div className="rounded-xl p-3.5 subtle space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm">2. Aldığınız Dersler (Ekran Görüntüsü veya Liste)</span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold surface hover:opacity-80">
                  <ImageIcon className="w-3.5 h-3.5" />
                  Ekran Görüntüsü (OCR)
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    onChange={handleCourseScreenshotUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useSavedCourses}
                  onChange={(e) => setUseSavedCourses(e.target.checked)}
                />
                <span>
                  <strong>{activeTermName}</strong> dönemindeki kayıtlı derslerimi (
                  {courses.filter((c) => c.termId === activeTermId).length} ders) otomatik filtrele
                </span>
              </label>
              <textarea
                rows={3}
                value={userCourseText}
                onChange={(e) => setUserCourseText(e.target.value)}
                placeholder="Ders ekran görüntüsü yükleyin veya ders kodlarını/adlarını alt alta yazın (Boş bırakılırsa tüm takvim satırları gösterilir)."
                className="w-full rounded-xl p-2.5 surface outline-none text-xs"
                style={{ color: 'var(--text-main)' }}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={handleClose} className="px-4 py-2 rounded-xl subtle font-medium">
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleAnalyzeAndMatch}
                disabled={Boolean(busyMessage)}
                className="px-4 py-2 rounded-xl text-white font-semibold disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent-main)' }}
              >
                Eşleştir ve Önizle →
              </button>
            </div>
          </div>
        ) : (
          /* ADIM 2: Hoca / Şube Sorucu ve Önizleme */
          <div className="space-y-4 text-xs">
            {/* Belirsiz Hoca/Şube Grupları */}
            {ambiguousGroups.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold flex items-center gap-1.5 text-amber-600">
                    <AlertTriangle className="w-4 h-4" />
                    Hoca / Şube Netleştirme ({ambiguousGroups.length} ders)
                  </h3>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Seçiminiz ders profilinize kaydedilir
                  </span>
                </div>

                {ambiguousGroups.map((group) => (
                  <div
                    key={group.courseKey}
                    className="rounded-xl p-3.5 border space-y-2.5"
                    style={{
                      borderColor: group.resolved ? 'rgba(5,150,105,0.4)' : 'rgba(217,119,6,0.45)',
                      backgroundColor: group.resolved ? 'rgba(5,150,105,0.06)' : 'rgba(217,119,6,0.07)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{group.courseLabel}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold">
                        {group.resolved ? '✓ Seçildi' : 'Hangisi sizin hocanız/şubeniz?'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {group.options.map((opt) => {
                        const picked = group.selectedOptionIds.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleAmbiguousOption(group.courseKey, opt.id)}
                            className="text-left p-2.5 rounded-xl border transition"
                            style={{
                              backgroundColor: picked ? 'var(--accent-soft)' : 'var(--bg-surface)',
                              borderColor: picked ? 'var(--accent-main)' : 'var(--border-main)',
                            }}
                          >
                            <div className="font-semibold flex items-center justify-between">
                              <span>
                                {opt.instructor ? `Hoca: ${opt.instructor}` : 'Hoca belirtilmemiş'}
                                {opt.section ? ` · ${opt.section}` : ''}
                              </span>
                              {picked && <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent-main)' }} />}
                            </div>
                            <div className="mt-1" style={{ color: 'var(--text-muted)' }}>
                              {formatReadableDate(opt.date)}
                              {opt.startTime ? ` · ${opt.startTime}` : ''}
                              {opt.location ? ` · ${opt.location}` : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Otomatik Eşleşen Satırlar */}
            {autoMatched.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold flex items-center gap-1.5 text-emerald-600">
                  <CheckCircle2 className="w-4 h-4" />
                  Otomatik Eşleşenler ({selectedAutoIds.size}/{autoMatched.length})
                </h3>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {autoMatched.map((row) => {
                    const checked = selectedAutoIds.has(row.id);
                    const rowCode = row.courseCode ? normalizeCode(row.courseCode) : '';
                    const existingMatch = existingEvents.find((ex) => {
                      if (ex.category !== row.category) return false;
                      const exCode = ex.courseCode ? normalizeCode(ex.courseCode) : '';
                      if (rowCode && exCode && rowCode === exCode) return true;
                      return normalizeText(ex.title).includes(normalizeText(row.courseName));
                    });
                    const isIdentical =
                      existingMatch &&
                      existingMatch.date === row.date &&
                      (existingMatch.startTime || '') === (row.startTime || '');

                    return (
                      <label
                        key={row.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl subtle cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const next = new Set(selectedAutoIds);
                              if (checked) next.delete(row.id);
                              else next.add(row.id);
                              setSelectedAutoIds(next);
                            }}
                          />
                          <div className="truncate">
                            <div className="font-semibold truncate flex items-center gap-1.5">
                              <span>
                                {row.courseCode ? `${row.courseCode} · ` : ''}
                                {formatEventDisplayTitle(row.courseName, row.category)}
                              </span>
                              {isIdentical ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-500/15 text-slate-500">
                                  Zaten Güncel
                                </span>
                              ) : existingMatch ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-600">
                                  Güncellenecek
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-600">
                                  Yeni
                                </span>
                              )}
                            </div>
                            <div style={{ color: 'var(--text-muted)' }}>
                              {formatReadableDate(row.date)}
                              {row.startTime ? ` · ${row.startTime}` : ''}
                              {row.instructor ? ` · Hoca: ${row.instructor}` : ''}
                              {row.location ? ` · ${row.location}` : ''}
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border-main)' }}>
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="px-3.5 py-2 rounded-xl subtle font-medium"
              >
                ← Geri Dön
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="px-4 py-2 rounded-xl text-white font-semibold"
                style={{ backgroundColor: 'var(--accent-main)' }}
              >
                {unresolvedCount > 0
                  ? `Seçilenleri Aktar (${unresolvedCount} belirsiz atlanır)`
                  : 'Takvime Aktar ✓'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

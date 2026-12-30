import * as XLSX from 'xlsx';
import { AmbiguousCourseGroup, CourseProfile, EventCategory, ParsedScheduleRow } from '../types';
import { getTodayKey } from './dateUtils';

const TR_MONTH_MAP: Record<string, number> = {
  ocak: 1, oca: 1,
  subat: 2, şubat: 2, sub: 2, şub: 2,
  mart: 3, mar: 3,
  nisan: 4, nis: 4,
  mayis: 5, mayıs: 5, may: 5,
  haziran: 6, haz: 6,
  temmuz: 7, tem: 7,
  agustos: 8, ağustos: 8, agu: 8, ağu: 8,
  eylul: 9, eylül: 9, eyl: 9,
  ekim: 10, eki: 10,
  kasim: 11, kasım: 11, kas: 11,
  aralik: 12, aralık: 12, ara: 12,
};

export function normalizeText(str: string): string {
  return str
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toInitials(name: string): string {
  return normalizeText(name)
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('');
}

function instructorsMatch(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  // Tam ad vs baş harfler (Örn: "Hüseyin Topal" <-> "H.T.")
  const ia = toInitials(a);
  const ib = toInitials(b);
  const compactA = na.replace(/\s+/g, '');
  const compactB = nb.replace(/\s+/g, '');
  if (ia.length >= 2 && (ia === compactB || ia === ib)) return true;
  if (ib.length >= 2 && (ib === compactA || ia === ib)) return true;
  return false;
}

export function normalizeCode(code: string): string {
  return normalizeText(code).replace(/\s+/g, '').toUpperCase();
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Satırdan tarih yakalar: 14.01.2027, 14/01/2027, 2027-01-14, 14 Ocak 2027, 14 Oca
 */
export function extractDateFromLine(line: string): string | null {
  // YYYY-MM-DD
  const isoMatch = line.match(/\b(20\d{2})[-./](\d{1,2})[-./](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (+m >= 1 && +m <= 12 && +d >= 1 && +d <= 31) {
      return `${y}-${pad2(+m)}-${pad2(+d)}`;
    }
  }

  // DD.MM.YYYY veya DD/MM/YYYY veya DD.MM.YY
  const dmyMatch = line.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2}|\d{2})\b/);
  if (dmyMatch) {
    const [, d, m, yRaw] = dmyMatch;
    const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
    if (+m >= 1 && +m <= 12 && +d >= 1 && +d <= 31) {
      return `${y}-${pad2(+m)}-${pad2(+d)}`;
    }
  }

  // "14 Ocak 2027" veya "14 Oca"
  const wordMatch = line.match(
    /\b(\d{1,2})\s+(ocak|oca|şubat|subat|şub|sub|mart|mar|nisan|nis|mayıs|mayis|may|haziran|haz|temmuz|tem|ağustos|agustos|ağu|agu|eylül|eylul|eyl|ekim|eki|kasım|kasim|kas|aralık|aralik|ara)(?:\s+(20\d{2}))?\b/i
  );
  if (wordMatch) {
    const day = Number(wordMatch[1]);
    const monthKey = wordMatch[2].toLocaleLowerCase('tr-TR');
    const month = TR_MONTH_MAP[monthKey];
    const year = wordMatch[3] ? Number(wordMatch[3]) : new Date().getFullYear();
    if (month && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  return null;
}

/**
 * Satırdan saat aralığı veya başlangıç saati yakalar: 10:00-11:30, 13.30
 */
export function extractTimeFromLine(line: string): { startTime?: string; endTime?: string } {
  const range = line.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*[-–]\s*([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  if (range) {
    return {
      startTime: `${pad2(+range[1])}:${range[2]}`,
      endTime: `${pad2(+range[3])}:${range[4]}`,
    };
  }
  const single = line.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (single) {
    return { startTime: `${pad2(+single[1])}:${single[2]}` };
  }
  return {};
}

/**
 * Ders kodu yakalar: MM301, MAK-204, FIZ102, MAT101E vb.
 * Harf ile rakam arasında boşluk kabul edilmez; böylece "TOPAL 214", "AYLI 201", "ZÜMRÜT 214"
 * gibi hoca soyadı + derslik numaraları sahte ders kodu sanılmaz.
 */
const COURSE_CODE_REGEX = /(?<![A-ZÇĞİÖŞÜa-zçğıöşü])([A-ZÇĞİÖŞÜ]{2,5})[-–]?(\d{3,4}[A-Z]?)(?![A-ZÇĞİÖŞÜa-zçğıöşü0-9])/g;

export function extractCourseCode(line: string): string {
  const m = line.match(/(?<![A-ZÇĞİÖŞÜa-zçğıöşü])([A-ZÇĞİÖŞÜ]{2,5})[-–]?(\d{3,4}[A-Z]?)(?![A-ZÇĞİÖŞÜa-zçğıöşü0-9])/);
  if (m) return `${m[1]}${m[2]}`.toUpperCase();
  return '';
}

/**
 * Hoca baş harfleri (A.K., M.Y., H.D., Dr. A.K.) veya şube bilgisini yakalar.
 */
export function extractInstructorAndSection(line: string): { instructor?: string; section?: string } {
  let instructor: string | undefined;
  let section: string | undefined;

  // Şube / Grup yakalama: Şube 1, Şb.2, Gr. A, Grup 2, S1
  const secMatch = line.match(/\b(?:şube|sube|şb\.?|sb\.?|grup|gr\.?)\s*[:.]?\s*([A-Z0-9]{1,3})\b/i);
  if (secMatch) {
    section = `Şube ${secMatch[1].toUpperCase()}`;
  }

  // Hoca baş harfleri: A.K., M.Y., A.B.C., (A.K.)
  const initMatch = line.match(/(?:^|[\s(\[-])([A-ZÇĞİÖŞÜ]\.\s?[A-ZÇĞİÖŞÜ]\.(?:\s?[A-ZÇĞİÖŞÜ]\.)?)(?=$|[\s)\],;-])/);
  if (initMatch) {
    instructor = initMatch[1].replace(/\s+/g, '');
  } else {
    // Alternatif: "Hoca: Ahmet Kaya" veya "Prof. Dr. ..."
    const titleMatch = line.match(/\b(?:Prof\.?\s*Dr\.?|Doç\.?\s*Dr\.?|Dr\.?\s*Öğr\.?\s*Üyesi|Öğr\.?\s*Gör\.?)\s+([A-ZÇĞİÖŞÜ][a-zçğıöşü]+(?:\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]+)?)/);
    if (titleMatch) {
      const parts = titleMatch[1].trim().split(/\s+/);
      instructor = parts.map((p) => `${p[0].toUpperCase()}.`).join('');
    }
  }

  return { instructor, section };
}

export function detectCategoryFromText(text: string, fallback: EventCategory): EventCategory {
  const norm = normalizeText(text);
  if (norm.includes('final') || norm.includes('butunleme') || norm.includes('yariyil sonu')) return 'final';
  if (norm.includes('vize') || norm.includes('ara sinav') || norm.includes('midterm') || norm.includes('quiz')) return 'vize';
  if (norm.includes('proje') || norm.includes('tasarim') || norm.includes('sunum')) return 'proje';
  if (norm.includes('odev') || norm.includes('rapor') || norm.includes('teslim')) return 'odev';
  return fallback;
}

function extractLocation(line: string, courseCode?: string): string | undefined {
  let clean = line;
  if (courseCode) {
    clean = clean.replace(new RegExp(courseCode.replace(/([A-Z]+)(\d+)/, '$1\\s?[-–]?\\s?$2'), 'gi'), ' ');
  }
  // 1) Açık derslik/amfi/salon kelimesi varsa
  const explicit = clean.match(/\b((?:Amfi|Derslik|Salon|Lab|Sınıf)\s?[-.]?\s?[A-Z]?\d{2,4}(?:\s*,\s*\d{2,4})*)\b/i);
  if (explicit) return explicit[1].trim();
  // 2) Satır sonunda 3 haneli derslik numaraları (Örn: "201", "201, 203, 214")
  const trailingRooms = clean.match(/(?:^|\s)(\d{3}(?:\s*,\s*\d{3})*)\s*$/);
  if (trailingRooms) return `Derslik ${trailingRooms[1].trim()}`;
  return undefined;
}

/**
 * Satırdan temiz ders adını çıkarır.
 */
function extractCleanCourseName(line: string, code: string, dateStr: string, instructor?: string, section?: string, location?: string): string {
  let clean = line;
  if (code) {
    clean = clean.replace(new RegExp(code.replace(/([A-Z]+)(\d+)/, '$1\\s?[-–]?\\s?$2'), 'i'), ' ');
  }
  clean = clean
    .replace(/\b20\d{2}[-./]\d{1,2}[-./]\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}[./-]\d{1,2}[./-](?:20\d{2}|\d{2})\b/g, ' ')
    .replace(/\b([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*[-–]\s*([01]?\d|2[0-3])[:.]([0-5]\d))?\b/g, ' ')
    .replace(/\b(pazartesi|salı|sali|çarşamba|carsamba|perşembe|persembe|cuma|cumartesi|pazar)\b/gi, ' ');

  if (instructor) clean = clean.replace(instructor, ' ');
  if (section) clean = clean.replace(new RegExp(section, 'i'), ' ');
  if (location) clean = clean.replace(location, ' ');

  clean = clean
    .replace(/[|;\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[-–:.,/\s]+|[-–:.,/\s]+$/g, '')
    .trim();

  if (!clean && code) return code;
  if (clean.length > 65) clean = clean.slice(0, 65).trim();
  return clean || `Etkinlik (${dateStr})`;
}

/**
 * Ham metin satırlarını yapılandırılmış ParsedScheduleRow dizisine dönüştürür.
 * Birleştirilmiş hücreli (merged cell) üniversite PDF/Excel tabloları için
 * önceki satırdaki tarih, saat ve ders kodunu alt satırlara taşır (carry-forward).
 */
export function parseLinesToScheduleRows(lines: string[], defaultCategory: EventCategory): ParsedScheduleRow[] {
  const rows: ParsedScheduleRow[] = [];
  let idx = 0;

  let carryDate: string | null = null;
  let carryTime: { startTime?: string; endTime?: string } = {};
  let carryCode = '';

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (line.length < 4) continue;

    const foundDate = extractDateFromLine(line);
    if (foundDate) {
      carryDate = foundDate;
      carryTime = {};
      carryCode = '';
    }

    const foundTime = extractTimeFromLine(line);
    if (foundTime.startTime) {
      carryTime = foundTime;
    }

    const date = foundDate || carryDate;
    if (!date) continue;

    const foundCode = extractCourseCode(line);
    if (foundCode) {
      carryCode = foundCode;
    }

    const { instructor: foundInst, section } = extractInstructorAndSection(line);
    // Tam büyük harfli öğretim üyesi adı tespiti (Unicode güvenli — Ü/İ/Ö/Ç/Ş/Ğ kırpılmaz)
    const upperNameMatch = !foundInst
      ? line.match(/(?<![A-ZÇĞİÖŞÜa-zçğıöşü])([A-ZÇĞİÖŞÜ]{2,}(?:\s+[A-ZÇĞİÖŞÜ]{2,}){1,4})\s+(\d{3}(?:\s*,\s*\d{3})*)(?!\d)/)
      : null;
    const instructor = foundInst || upperNameMatch?.[1];
    const location = extractLocation(line, foundCode || carryCode) || (upperNameMatch?.[2] ? `Derslik ${upperNameMatch[2]}` : undefined);

    // Satırda ne ders kodu ne de hoca/derslik bilgisi varsa başlık/gün satırıdır, atla
    if (!foundCode && !instructor) continue;

    const courseCode = foundCode || carryCode;
    const { startTime, endTime } = foundTime.startTime ? foundTime : carryTime;
    const category = detectCategoryFromText(line, defaultCategory);
    const courseName = extractCleanCourseName(line, courseCode, date, instructor, section, location);

    rows.push({
      id: `row-${Date.now()}-${idx++}`,
      rawText: line,
      courseCode,
      courseName,
      date,
      startTime,
      endTime,
      category,
      instructor,
      section,
      location,
    });
  }

  return rows;
}

/**
 * Excel (.xlsx/.xls/.csv) dosyasını tarayıcı içinde okur.
 */
export async function parseExcelOrCsvFile(file: File, defaultCategory: EventCategory): Promise<ParsedScheduleRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const allLines: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false });
    for (const row of matrix) {
      if (!Array.isArray(row)) continue;
      const cells = row
        .map((c) => {
          if (c instanceof Date) {
            return `${pad2(c.getDate())}.${pad2(c.getMonth() + 1)}.${c.getFullYear()}`;
          }
          return String(c ?? '').trim();
        })
        .filter(Boolean);
      if (cells.length >= 2) {
        allLines.push(cells.join(' | '));
      }
    }
  }

  return parseLinesToScheduleRows(allLines, defaultCategory);
}

/**
 * PDF dosyasını tarayıcı içinde (pdfjs-dist) 2D tablo geometrisiyle okur.
 * Dikeyde ortalanmış birleştirilmiş hücrelerdeki (merged cells) Tarih, Saat ve Ders Kodu
 * öğelerini satırlara "yukarıdan en son geçen" değil, "Y koordinatına en yakın" mantığıyla bağlar.
 */
export async function parsePdfFile(file: File, defaultCategory: EventCategory): Promise<ParsedScheduleRow[]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buffer }).promise;
  const rows: ParsedScheduleRow[] = [];
  let rowIdx = 0;

  interface PdfItem {
    x: number;
    y: number;
    text: string;
  }

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const items: PdfItem[] = [];

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      items.push({
        x: item.transform[4] as number,
        y: item.transform[5] as number,
        text: item.str.trim(),
      });
    }

    if (items.length === 0) continue;

    // 1) Sayfadaki tüm tarih ve saat öğelerini (x, y) konumlarıyla çıkar
    const dateAnchors: { y: number; x: number; date: string }[] = [];
    const timeAnchors: { y: number; x: number; startTime: string; endTime?: string }[] = [];

    for (const it of items) {
      const d = extractDateFromLine(it.text);
      if (d) dateAnchors.push({ y: it.y, x: it.x, date: d });
      const t = extractTimeFromLine(it.text);
      if (t.startTime) timeAnchors.push({ y: it.y, x: it.x, startTime: t.startTime, endTime: t.endTime });
    }

    // Sayfa genel başlığından varsayılan kategori (Final / Vize) yakala
    const pageTextSample = items.slice(0, 30).map((i) => i.text).join(' ');
    const pageCategory = detectCategoryFromText(pageTextSample, defaultCategory);

    // 2) Öğeleri Y koordinatına göre (±4px toleransla) görsel satırlara grupla
    const sortedByY = [...items].sort((a, b) => b.y - a.y);
    const visualLines: { y: number; items: PdfItem[]; text: string }[] = [];

    for (const it of sortedByY) {
      const existing = visualLines.find((vl) => Math.abs(vl.y - it.y) <= 4.5);
      if (existing) {
        existing.items.push(it);
      } else {
        visualLines.push({ y: it.y, items: [it], text: '' });
      }
    }

    for (const vl of visualLines) {
      vl.items.sort((a, b) => a.x - b.x);
      vl.text = vl.items.map((i) => i.text).join(' ').replace(/\s+/g, ' ').trim();
    }

    // 3) Eğer sayfa birleştirilmiş hücreli sol-sütun tarih/saat tablosuysa
    //    her satıra Y ekseninde EN YAKIN tarih ve saati ata
    const dateAnchorsSorted = [...dateAnchors].sort((a, b) => b.y - a.y);
    const timeAnchorsSorted = [...timeAnchors].sort((a, b) => b.y - a.y);

    const findNearestDate = (y: number): string | null => {
      if (dateAnchorsSorted.length === 0) return null;
      let best = dateAnchorsSorted[0];
      let bestDist = Math.abs(y - best.y);
      for (const a of dateAnchorsSorted) {
        const dist = Math.abs(y - a.y);
        if (dist < bestDist) {
          best = a;
          bestDist = dist;
        }
      }
      return best.date;
    };

    const findNearestTime = (y: number, targetDate: string): { startTime?: string; endTime?: string } => {
      const sameDateTimes = timeAnchorsSorted.filter((ta) => findNearestDate(ta.y) === targetDate);
      const pool = sameDateTimes.length > 0 ? sameDateTimes : timeAnchorsSorted;
      if (pool.length === 0) return {};
      let best = pool[0];
      let bestDist = Math.abs(y - best.y);
      for (const a of pool) {
        const dist = Math.abs(y - a.y);
        if (dist < bestDist) {
          best = a;
          bestDist = dist;
        }
      }
      return { startTime: best.startTime, endTime: best.endTime };
    };

    // Ders kodu ankrajları (Sayfa 2'de dikey ortalanmış ders kodlarını hoca satırlarına bağlamak için)
    const codeAnchors: { y: number; x: number; code: string; date: string; startTime: string }[] = [];
    for (const vl of visualLines) {
      const d = extractDateFromLine(vl.text) || findNearestDate(vl.y);
      if (!d) continue;
      const t = extractTimeFromLine(vl.text).startTime
        ? extractTimeFromLine(vl.text)
        : findNearestTime(vl.y, d);
      // Satırdaki tüm gerçek ders kodlarını bul (hoca soyadı + oda no hariç)
      const codeMatches = vl.text.matchAll(COURSE_CODE_REGEX);
      for (const m of codeMatches) {
        const code = `${m[1]}${m[2]}`.toUpperCase();
        // Sadece ders kodu sütunundaysa (veya satırda tekse) ankraj olarak kaydet
        codeAnchors.push({ y: vl.y, x: vl.items[0]?.x || 0, code, date: d, startTime: t.startTime || '' });
      }
    }

    const findNearestCodeInSlot = (y: number, date: string, startTime: string): string => {
      const slotCodes = codeAnchors.filter(
        (ca) => ca.date === date && (!startTime || !ca.startTime || ca.startTime === startTime)
      );
      if (slotCodes.length === 0) return '';
      let best = slotCodes[0];
      let bestDist = Math.abs(y - best.y);
      for (const c of slotCodes) {
        const dist = Math.abs(y - c.y);
        if (dist < bestDist) {
          best = c;
          bestDist = dist;
        }
      }
      return bestDist <= 65 ? best.code : '';
    };

    // 4) Görsel satırlardan temiz takvim kayıtları üret
    for (const vl of visualLines) {
      const line = vl.text;
      if (line.length < 4) continue;
      // Başlık / dipnot satırlarını atla
      if (/^(TARİH|SINAV TARİHİ|GAZİ ÜNİVERSİTESİ|TOPLAM|\* Sınıflar)/i.test(line)) continue;

      const date = extractDateFromLine(line) || findNearestDate(vl.y);
      if (!date) continue;

      const inlineTime = extractTimeFromLine(line);
      const { startTime, endTime } = inlineTime.startTime ? inlineTime : findNearestTime(vl.y, date);

      const { instructor: foundInst, section } = extractInstructorAndSection(line);
      // Gazi Sayfa 2 formatı (Unicode güvenli — ÜLKÜ ECE AYLI, HACI BEKİR ÖZERKAN vb. kırpılmaz)
      const upperNameMatch = !foundInst
        ? line.match(/(?<![A-ZÇĞİÖŞÜa-zçğıöşü])([A-ZÇĞİÖŞÜ]{2,}(?:\s+[A-ZÇĞİÖŞÜ]{2,}){1,4})\s+(\d{3}(?:\s*,\s*\d{3})*)(?!\d)/)
        : null;
      const rawInstructor = foundInst || upperNameMatch?.[1];
      // "DEKANLIK" gibi kurum adlarını hoca sanma
      const instructor =
        rawInstructor && !/^(DEKANLIK|SINIF|DERSLİK|PAZARTESİ|SALI|ÇARŞAMBA|PERŞEMBE|CUMA)$/i.test(rawInstructor.trim())
          ? rawInstructor.trim()
          : undefined;

      // Satırdaki tüm gerçek ders kodlarını yakala (bitişik veya tireli)
      const inlineCodes = Array.from(line.matchAll(COURSE_CODE_REGEX)).map((m) =>
        `${m[1]}${m[2]}`.toUpperCase()
      );

      if (inlineCodes.length > 0) {
        for (const code of inlineCodes) {
          const location =
            extractLocation(line, code) ||
            (upperNameMatch?.[2] ? `Derslik ${upperNameMatch[2]}` : undefined);
          const category = detectCategoryFromText(line, pageCategory);
          rows.push({
            id: `row-${Date.now()}-${rowIdx++}`,
            rawText: line,
            courseCode: code,
            courseName: code,
            date,
            startTime,
            endTime,
            category,
            instructor,
            section,
            location,
          });
        }
      } else if (instructor) {
        // Satırda ders kodu yok ama hoca+derslik var (Gazi Sayfa 2 birleştirilmiş ders kodu hücresi!)
        const nearestCode = findNearestCodeInSlot(vl.y, date, startTime || '');
        if (!nearestCode) continue;
        const location =
          extractLocation(line, nearestCode) ||
          (upperNameMatch?.[2] ? `Derslik ${upperNameMatch[2]}` : undefined);
        const category = detectCategoryFromText(line, pageCategory);
        rows.push({
          id: `row-${Date.now()}-${rowIdx++}`,
          rawText: `${nearestCode} | ${line}`,
          courseCode: nearestCode,
          courseName: nearestCode,
          date,
          startTime,
          endTime,
          category,
          instructor,
          section,
          location,
        });
      }
    }
  }

  return rows;
}

/**
 * Görsel (ekran görüntüsü) içinden yerel Tesseract.js OCR ile metin okur.
 */
export async function runLocalOcr(
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('tur+eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });
  try {
    const result = await worker.recognize(file);
    return result.data.text || '';
  } finally {
    await worker.terminate();
  }
}

/**
 * Kullanıcının ders ekran görüntüsünden veya yapıştırdığı ders listesinden
 * ders kodlarını / adlarını ve varsa hoca baş harflerini çıkarır.
 */
export interface ExtractedUserCourse {
  code: string;
  name: string;
  instructor?: string;
  section?: string;
}

export function extractUserCoursesFromText(text: string): ExtractedUserCourse[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length >= 3);
  const found: ExtractedUserCourse[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const code = extractCourseCode(line);
    const { instructor, section } = extractInstructorAndSection(line);
    const cleanName = line
      .replace(/\b([A-ZÇĞİÖŞÜ]{2,5})\s?[-–]?\s?(\d{3,4}[A-Z]?)\b/g, ' ')
      .replace(/[|;\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!code && cleanName.length < 4) continue;
    const key = code ? normalizeCode(code) : normalizeText(cleanName);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    found.push({
      code,
      name: cleanName.slice(0, 55) || code,
      instructor,
      section,
    });
  }
  return found;
}

/**
 * Genel takvim satırlarını kullanıcının dersleriyle eşleştirir.
 * Aynı ders için birden fazla hoca/şube varsa veya hoca net değilse
 * kullanıcıya sorulacak AmbiguousCourseGroup listesini üretir!
 */
export function matchScheduleWithUserCourses(
  allRows: ParsedScheduleRow[],
  userCourses: ExtractedUserCourse[],
  existingProfiles: CourseProfile[]
): {
  autoMatched: ParsedScheduleRow[];
  ambiguousGroups: AmbiguousCourseGroup[];
} {
  // Eğer kullanıcı hiç ders filtresi vermediyse tüm satırları ders bazında grupla
  const hasFilter = userCourses.length > 0;

  const filteredRows = hasFilter
    ? allRows.filter((row) => {
        const rowCode = normalizeCode(row.courseCode);
        const rowName = normalizeText(row.courseName);
        return userCourses.some((uc) => {
          const ucCode = normalizeCode(uc.code);
          const ucName = normalizeText(uc.name);
          if (ucCode && rowCode && (rowCode === ucCode || rowCode.includes(ucCode) || ucCode.includes(rowCode))) {
            return true;
          }
          if (ucName.length >= 4 && rowName.length >= 4) {
            const words = ucName.split(' ').filter((w) => w.length >= 4);
            const hitCount = words.filter((w) => rowName.includes(w)).length;
            if (words.length > 0 && hitCount >= Math.min(2, words.length)) {
              return true;
            }
          }
          return false;
        });
      })
    : allRows;

  // Ders koduna/adına göre grupla (aynı derste farklı hoca/şube tespiti için)
  const groups = new Map<string, ParsedScheduleRow[]>();
  for (const row of filteredRows) {
    const key = row.courseCode ? normalizeCode(row.courseCode) : normalizeText(row.courseName);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const autoMatched: ParsedScheduleRow[] = [];
  const ambiguousGroups: AmbiguousCourseGroup[] = [];

  for (const [courseKey, rawOptions] of groups.entries()) {
    // 1) Yalnızca AYNI (tarih + saat) slotunda hocalı/derslikli zengin satır varsa,
    //    o slotun hocasız özet satırını (PDF Sayfa 1 gibi) ele; farklı tarih/saatteki oturumu koru!
    const slotsWithInstructor = new Set(
      rawOptions
        .filter((o) => Boolean(o.instructor?.trim()))
        .map((o) => `${o.date}|${o.startTime || ''}`)
    );
    const cleanedOptions = rawOptions.filter((o) => {
      if (o.instructor?.trim()) return true;
      return !slotsWithInstructor.has(`${o.date}|${o.startTime || ''}`);
    });

    // 2) Birebir aynı (tarih + saat + hoca + şube) tekrarlarını tekilleştir (daha detaylı/derslikli olanı tut)
    const dedupMap = new Map<string, ParsedScheduleRow>();
    for (const opt of cleanedOptions) {
      const sig = `${opt.date}|${opt.startTime || ''}|${normalizeText(opt.instructor || '')}|${normalizeText(opt.section || '')}`;
      const existing = dedupMap.get(sig);
      if (!existing || (!existing.location && opt.location)) {
        dedupMap.set(sig, opt);
      }
    }
    const options = Array.from(dedupMap.values());

    // Tek seçenek kaldıysa (tek şube / tek hoca veya hocasız tek oturum) hiç sorma!
    if (options.length <= 1) {
      if (options[0]) autoMatched.push(options[0]);
      continue;
    }

    // 3) Kullanıcının mevcut ders profilinde veya OCR'da bilinen hoca/şube varsa otomatik eşleştir
    const knownProfile = existingProfiles.find(
      (p) => normalizeCode(p.code) === courseKey || normalizeText(p.name) === courseKey
    );
    const knownFromFilter = userCourses.find(
      (u) => normalizeCode(u.code) === courseKey || normalizeText(u.name) === courseKey
    );
    const preferredInstructor = knownFromFilter?.instructor || knownProfile?.instructorInitials;
    const preferredSection = knownFromFilter?.section || knownProfile?.section;

    if (preferredInstructor || preferredSection) {
      const exact = options.filter((o) => {
        const instMatch = preferredInstructor
          ? instructorsMatch(o.instructor, preferredInstructor)
          : true;
        const secMatch = preferredSection && o.section
          ? normalizeText(o.section) === normalizeText(preferredSection)
          : true;
        return instMatch && secMatch;
      });
      if (exact.length === 1) {
        autoMatched.push(exact[0]);
        continue;
      }
    }

    // 4) Gerçekten birden fazla farklı hoca/şube varsa kullanıcıya sor!
    ambiguousGroups.push({
      courseKey,
      courseLabel: options[0].courseCode
        ? `${options[0].courseCode} — ${options[0].courseName}`
        : options[0].courseName,
      options,
      selectedOptionIds: [],
      resolved: false,
    });
  }

  return { autoMatched, ambiguousGroups };
}

/**
 * Kullanıcının gerçek dosya yüklemeden içe aktarım + Hoca/Şube sorucusunu
 * anında deneyebilmesi için örnek genel final takvimi metni üretir.
 */
export function buildDemoGeneralExamText(): string {
  const today = new Date();
  const fmt = (offset: number) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
  };
  return [
    `MM301 Akışkanlar Mekaniği Final | ${fmt(4)} | 10:00-11:30 | A.K. | Şube 1 | Amfi B-204`,
    `MM301 Akışkanlar Mekaniği Final | ${fmt(6)} | 13:30-15:00 | T.Ö. | Şube 2 | Amfi A-101`,
    `MM320 Sayısal Analiz Final | ${fmt(5)} | 10:00-11:30 | S.T. | Şube 1 | Amfi C-104`,
    `MM320 Sayısal Analiz Final | ${fmt(7)} | 14:00-15:30 | K.B. | Şube 2 | Derslik M-202`,
    `MM305 Isı Transferi Final | ${fmt(8)} | 09:30-11:00 | M.Y. | Şube 2 | Derslik M-108`,
    `ELK201 Devre Teorisi Final | ${fmt(5)} | 15:00-16:30 | R.Ç. | Şube 1 | Amfi E-101`,
  ].join('\n');
}

export function formatEventDisplayTitle(
  baseTitle: string,
  category: EventCategory
): string {
  const suffixMap: Record<EventCategory, string> = {
    final: 'Final',
    vize: 'Vize',
    proje: 'Proje',
    odev: 'Ödev',
    ders: 'Ders',
    is: 'İş',
    kisisel: '',
  };
  const suffix = suffixMap[category];
  if (!suffix) return baseTitle;
  const norm = normalizeText(baseTitle);
  if (norm.includes(normalizeText(suffix))) return baseTitle;
  return `${baseTitle} — ${suffix}`;
}

export function createDemoTodayKey(): string {
  return getTodayKey();
}

export interface MergeImportResult {
  mergedEvents: import('../types').CalendarEvent[];
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
}

/**
 * İçe aktarılan etkinlikleri mevcut takvimle akıllı biçimde birleştirir (Upsert).
 * Aynı ders + aynı kategori (örn. MM419 + final) zaten varsa çift kayıt oluşturmaz;
 * tarih/saat/derslik/hoca bilgisini günceller, kullanıcının kişisel notlarını korur.
 */
export function mergeImportedEvents(
  existingEvents: import('../types').CalendarEvent[],
  incomingEvents: import('../types').CalendarEvent[]
): MergeImportResult {
  const result = [...existingEvents];
  let addedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  const findMatchIndex = (inc: import('../types').CalendarEvent): number => {
    const incCode = inc.courseCode ? normalizeCode(inc.courseCode) : '';
    const incTitle = normalizeText(inc.title);

    return result.findIndex((ex) => {
      if (ex.category !== inc.category) return false;
      const exCode = ex.courseCode ? normalizeCode(ex.courseCode) : '';
      // 1. Öncelik: Aynı ders ID veya aynı ders kodu + aynı sınav/görev türü
      if (inc.courseId && ex.courseId && inc.courseId === ex.courseId) return true;
      if (incCode && exCode && incCode === exCode) return true;
      // 2. Öncelik: Ders kodu yoksa aynı normalize başlık
      if (!incCode && !exCode && incTitle === normalizeText(ex.title)) return true;
      return false;
    });
  };

  for (const inc of incomingEvents) {
    const matchIdx = findMatchIndex(inc);
    if (matchIdx === -1) {
      result.push(inc);
      addedCount++;
      continue;
    }

    const prev = result[matchIdx];
    const unchanged =
      prev.date === inc.date &&
      (prev.startTime || '') === (inc.startTime || '') &&
      (prev.endTime || '') === (inc.endTime || '') &&
      (prev.location || '') === (inc.location || '') &&
      (prev.instructor || '') === (inc.instructor || '');

    if (unchanged) {
      skippedCount++;
      continue;
    }

    // Mevcut kaydı güncelle — kullanıcının elle yazdığı özel notları koru
    const prevIsDefaultNote =
      !prev.notes ||
      prev.notes.includes('(Otomatik içe aktarıldı)') ||
      prev.notes.startsWith('Hoca:');
    const mergedNotes = prevIsDefaultNote ? inc.notes : prev.notes;

    const mergedTags = Array.from(new Set([...(prev.tags || []), ...(inc.tags || [])]));

    result[matchIdx] = {
      ...prev,
      title: inc.title,
      date: inc.date,
      startTime: inc.startTime ?? prev.startTime,
      endTime: inc.endTime ?? prev.endTime,
      location: inc.location ?? prev.location,
      instructor: inc.instructor ?? prev.instructor,
      section: inc.section ?? prev.section,
      courseId: inc.courseId ?? prev.courseId,
      courseCode: inc.courseCode ?? prev.courseCode,
      tags: mergedTags,
      notes: mergedNotes,
      updatedAt: new Date().toISOString(),
    };
    updatedCount++;
  }

  return { mergedEvents: result, addedCount, updatedCount, skippedCount };
}

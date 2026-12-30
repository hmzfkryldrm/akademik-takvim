import React from 'react';
import { CalendarEvent, CourseProfile } from '../types';
import { CATEGORY_META, getCourseColor } from '../lib/colors';
import { getMiniCountdown } from '../lib/dateUtils';
import { Check, Clock, MapPin, StickyNote } from 'lucide-react';

interface EventCardProps {
  event: CalendarEvent;
  course?: CourseProfile;
  compact?: boolean; // Aylık çok haftalı görünüm için kompakt mod
  onClick: (event: CalendarEvent) => void;
  onDragStart: (e: React.DragEvent, eventId: string) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  course,
  compact = false,
  onClick,
  onDragStart,
}) => {
  const cat = CATEGORY_META[event.category];
  const courseSwatch = course ? getCourseColor(course.colorId) : null;
  const accentColor = courseSwatch ? courseSwatch.hex : cat.hex;
  const countdown = getMiniCountdown(event.date);

  const countdownStyle =
    countdown.urgency === 'tomorrow'
      ? { backgroundColor: 'rgba(225, 29, 72, 0.16)', color: '#e11d48' }
      : countdown.urgency === 'today'
      ? { backgroundColor: 'rgba(2, 132, 199, 0.16)', color: '#0284c7' }
      : countdown.urgency === 'soon'
      ? { backgroundColor: 'rgba(217, 119, 6, 0.16)', color: '#d97706' }
      : { backgroundColor: 'rgba(100, 116, 139, 0.14)', color: 'var(--text-muted)' };

  if (compact) {
    return (
      <div
        draggable
        onDragStart={(e) => onDragStart(e, event.id)}
        onClick={(e) => {
          e.stopPropagation();
          onClick(event);
        }}
        title={`${event.title}${event.startTime ? ` (${event.startTime})` : ''}${event.notes ? ` — ${event.notes}` : ''}`}
        className="group cursor-grab active:cursor-grabbing rounded-md sm:rounded-lg px-1 sm:px-1.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] leading-tight transition hover:brightness-95 border select-none"
        style={{
          backgroundColor: courseSwatch ? courseSwatch.softBg : cat.badgeBg,
          borderColor: 'transparent',
          borderLeft: `3px solid ${accentColor}`,
          opacity: event.completed ? 0.55 : 1,
        }}
      >
        <div className="flex items-start justify-between gap-1">
          <span
            className={`font-semibold truncate sm:whitespace-normal sm:line-clamp-3 ${event.completed ? 'line-through' : ''}`}
            style={{ color: 'var(--text-main)' }}
          >
            {event.title}
          </span>
          {!event.completed && countdown.daysLeft >= 0 && countdown.daysLeft <= 10 && (
            <span
              className="hidden sm:inline-block shrink-0 px-1 py-0.5 rounded text-[9px] font-bold leading-none"
              style={countdownStyle}
            >
              {countdown.label}
            </span>
          )}
        </div>

        {/* Masaüstünde saat + hoca/ders kodu; mobilde sade kalır */}
        <div className="hidden sm:flex items-center justify-between gap-1 mt-0.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <span className="truncate">
            {event.startTime ? event.startTime : ''}
            {event.instructor ? `${event.startTime ? ' · ' : ''}${event.instructor}` : ''}
          </span>
          {event.notes && <StickyNote className="w-2.5 h-2.5 shrink-0 opacity-70" />}
        </div>
      </div>
    );
  }

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, event.id)}
      onClick={() => onClick(event)}
      className="cursor-grab active:cursor-grabbing rounded-xl p-2.5 text-xs space-y-1.5 border transition hover:opacity-95 select-none"
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-main)',
        borderLeft: `4px solid ${accentColor}`,
        opacity: event.completed ? 0.6 : 1,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className={`font-semibold leading-snug ${event.completed ? 'line-through' : ''}`}>
          {event.title}
        </div>
        {event.completed ? (
          <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-600">
            <Check className="w-3 h-3" /> Bitti
          </span>
        ) : (
          <span
            className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold"
            style={countdownStyle}
          >
            {countdown.label}
          </span>
        )}
      </div>

      {/* Ders rengi rozeti + Kategori etiketi + Kullanıcı etiketleri */}
      <div className="flex flex-wrap items-center gap-1">
        {course && (
          <span
            className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
            style={{
              backgroundColor: courseSwatch!.softBg,
              color: courseSwatch!.hex,
            }}
          >
            {course.code || course.name}
            {event.instructor ? ` · ${event.instructor}` : ''}
          </span>
        )}
        <span
          className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
          style={{ backgroundColor: cat.badgeBg, color: cat.badgeText }}
        >
          {cat.shortLabel}
        </span>
        {event.tags.slice(0, 2).map((t) => (
          <span
            key={t}
            className="px-1.5 py-0.5 rounded text-[10px] surface"
            style={{ color: 'var(--text-muted)' }}
          >
            #{t}
          </span>
        ))}
      </div>

      {/* Saat & Konum & Not önizleme */}
      {(event.startTime || event.location) && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {event.startTime && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {event.startTime}
              {event.endTime ? `–${event.endTime}` : ''}
            </span>
          )}
          {event.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {event.location}
            </span>
          )}
        </div>
      )}

      {event.notes && (
        <p className="text-[11px] line-clamp-2 pt-0.5" style={{ color: 'var(--text-muted)' }}>
          {event.notes}
        </p>
      )}
    </div>
  );
};

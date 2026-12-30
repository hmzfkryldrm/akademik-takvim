import { CalendarEvent } from '../types';
import { getDaysUntil, getTodayKey } from './dateUtils';
import { getNotifiedMap, markEventNotified } from './storage';

export function getTomorrowEvents(events: CalendarEvent[]): CalendarEvent[] {
  return events
    .filter((ev) => !ev.completed && getDaysUntil(ev.date) === 1)
    .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
}

export function getTodayEvents(events: CalendarEvent[]): CalendarEvent[] {
  return events
    .filter((ev) => !ev.completed && getDaysUntil(ev.date) === 0)
    .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  return await Notification.requestPermission();
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * 1 gün kalan etkinlikler için tarayıcı / PWA bildirimi gönderir (günde 1 kez).
 */
export async function checkAndSendOneDayNotifications(events: CalendarEvent[], enabled: boolean): Promise<number> {
  if (!enabled || getNotificationPermission() !== 'granted') return 0;

  const tomorrow = getTomorrowEvents(events);
  if (tomorrow.length === 0) return 0;

  const todayKey = getTodayKey();
  const notifiedMap = getNotifiedMap();
  let sent = 0;

  for (const ev of tomorrow) {
    if (notifiedMap[ev.id] === todayKey) continue;
    const title = `Yarın bu var, dikkat et: ${ev.title}`;
    const bodyParts = [
      ev.startTime ? `Saat ${ev.startTime}` : null,
      ev.location ? ev.location : null,
      ev.instructor ? `Hoca: ${ev.instructor}` : null,
    ].filter(Boolean);
    const body = bodyParts.length > 0 ? bodyParts.join(' · ') : 'Takviminde yarın için planlı.';

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/icon.svg',
            badge: '/icon.svg',
            tag: `akademik-${ev.id}-${todayKey}`,
          });
          markEventNotified(ev.id, todayKey);
          sent++;
          continue;
        }
      }
      new Notification(title, { body, icon: '/icon.svg' });
      markEventNotified(ev.id, todayKey);
      sent++;
    } catch {
      // Bildirim desteklenmeyen ortamlarda sessizce geç
    }
  }
  return sent;
}

export async function sendTestNotification(): Promise<boolean> {
  const perm = await requestNotificationPermission();
  if (perm !== 'granted') return false;
  try {
    new Notification('Akademik Takvim — Test Bildirimi', {
      body: '1 gün öncesi "Yarın bu var, dikkat et" bildirimleri hazır!',
      icon: '/icon.svg',
    });
    return true;
  } catch {
    return false;
  }
}

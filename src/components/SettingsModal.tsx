import React, { useState } from 'react';
import { AppDataSnapshot, AppSettings } from '../types';
import {
  generateSecureSyncKey,
  MIN_SYNC_KEY_LENGTH,
  SUPABASE_SETUP_SQL,
} from '../lib/supabaseSync';
import { getNotificationPermission, sendTestNotification } from '../lib/notifications';
import {
  X,
  Bell,
  Cloud,
  Smartphone,
  Download,
  Upload,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  snapshot: AppDataSnapshot;
  syncStatus: string | null;
  onClose: () => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onPushCloud: () => Promise<void>;
  onPullCloud: () => Promise<void>;
  onRestoreJson: (snapshot: AppDataSnapshot) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  snapshot,
  syncStatus,
  onClose,
  onUpdateSettings,
  onPushCloud,
  onPullCloud,
  onRestoreJson,
}) => {
  const [tab, setTab] = useState<'sync' | 'mobile' | 'notify'>('sync');
  const [copiedSql, setCopiedSql] = useState(false);
  const [notifyFeedback, setNotifyFeedback] = useState<string | null>(null);

  if (!open) return null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `akademik-takvim-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as AppDataSnapshot;
      if (Array.isArray(parsed.events) && Array.isArray(parsed.courses)) {
        onRestoreJson(parsed);
      }
    } catch {
      // ignore
    } finally {
      e.target.value = '';
    }
  };

  const handleTestNotify = async () => {
    const ok = await sendTestNotification();
    if (ok) {
      onUpdateSettings({ ...settings, notificationsEnabled: true });
      setNotifyFeedback('Bildirim izni verildi ve test bildirimi gönderildi ✓');
    } else {
      setNotifyFeedback('Tarayıcı bildirim izni reddedildi veya bu cihazda desteklenmiyor.');
    }
  };

  const perm = getNotificationPermission();

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="surface w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-main)' }}>
          <h2 className="text-base font-semibold">Ayarlar, Bulut Eşitleme &amp; Mobil Kurulum</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg subtle">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sekmeler */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl subtle text-xs font-semibold">
          <button
            onClick={() => setTab('sync')}
            className="py-1.5 rounded-lg inline-flex items-center justify-center gap-1.5"
            style={tab === 'sync' ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' } : { color: 'var(--text-muted)' }}
          >
            <Cloud className="w-3.5 h-3.5" /> Bulut &amp; Yedek
          </button>
          <button
            onClick={() => setTab('mobile')}
            className="py-1.5 rounded-lg inline-flex items-center justify-center gap-1.5"
            style={tab === 'mobile' ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' } : { color: 'var(--text-muted)' }}
          >
            <Smartphone className="w-3.5 h-3.5" /> Telefona Kur
          </button>
          <button
            onClick={() => setTab('notify')}
            className="py-1.5 rounded-lg inline-flex items-center justify-center gap-1.5"
            style={tab === 'notify' ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' } : { color: 'var(--text-muted)' }}
          >
            <Bell className="w-3.5 h-3.5" /> Bildirimler
          </button>
        </div>

        {tab === 'sync' && (
          <div className="space-y-3.5 text-xs">
            <div className="rounded-xl p-3.5 subtle space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">Supabase Anlık Eşitleme (Telefon ↔ PC)</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.supabase.enabled}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        supabase: { ...settings.supabase, enabled: e.target.checked },
                      })
                    }
                  />
                  <span>Etkin</span>
                </label>
              </div>
              <p style={{ color: 'var(--text-muted)' }}>
                Ücretsiz Supabase projenizin bilgilerini ve iki cihazda da kullanacağınız kişisel bir eşitleme anahtarını girin.
              </p>

              <input
                type="url"
                value={settings.supabase.url}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    supabase: { ...settings.supabase, url: e.target.value },
                  })
                }
                placeholder="Supabase Project URL (https://xxxx.supabase.co)"
                className="w-full rounded-lg px-3 py-2 surface outline-none"
                style={{ color: 'var(--text-main)' }}
              />
              <input
                type="password"
                value={settings.supabase.anonKey}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    supabase: { ...settings.supabase, anonKey: e.target.value },
                  })
                }
                placeholder="Supabase Anon Public Key"
                className="w-full rounded-lg px-3 py-2 surface outline-none"
                style={{ color: 'var(--text-main)' }}
              />
              <div className="flex gap-2">
                <input
                  type="password"
                  value={settings.supabase.syncKey}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      supabase: { ...settings.supabase, syncKey: e.target.value },
                    })
                  }
                  placeholder={`Kişisel Eşitleme Anahtarı (en az ${MIN_SYNC_KEY_LENGTH} karakter)`}
                  className="flex-1 rounded-lg px-3 py-2 surface outline-none"
                  style={{ color: 'var(--text-main)' }}
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      supabase: { ...settings.supabase, syncKey: generateSecureSyncKey() },
                    })
                  }
                  className="px-2.5 py-2 rounded-lg surface font-semibold shrink-0 hover:opacity-85"
                  title="Tahmin edilemez rastgele anahtar üret"
                >
                  Anahtar Üret
                </button>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Güvenlik: İstekler yalnızca HTTPS üzerinden <code>x-sync-key</code> başlığıyla gider; bu anahtarı bilmeyen hiç kimse satırınızı okuyamaz veya listeleyemez.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={onPushCloud}
                  className="px-3 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5"
                  style={{ backgroundColor: 'var(--accent-main)' }}
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Buluta Gönder
                </button>
                <button
                  type="button"
                  onClick={onPullCloud}
                  className="px-3 py-1.5 rounded-lg surface font-semibold inline-flex items-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5" /> Buluttan Çek
                </button>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="px-3 py-1.5 rounded-lg surface font-medium inline-flex items-center gap-1.5 ml-auto"
                >
                  {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSql ? 'SQL Kopyalandı' : 'Tablo SQL Kopyala'}
                </button>
              </div>
              {syncStatus && (
                <div className="text-[11px] font-medium pt-1" style={{ color: 'var(--accent-main)' }}>
                  {syncStatus}
                </div>
              )}
            </div>

            {/* Yerel JSON Yedek */}
            <div className="rounded-xl p-3.5 subtle flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Yerel JSON Yedek</div>
                <div style={{ color: 'var(--text-muted)' }}>Bulut olmadan da tek tıkla yedek alıp taşıyabilirsiniz.</div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="px-3 py-1.5 rounded-lg surface font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> İndir
                </button>
                <label className="cursor-pointer px-3 py-1.5 rounded-lg surface font-semibold inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Yükle
                  <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
                </label>
              </div>
            </div>
          </div>
        )}

        {tab === 'mobile' && (
          <div className="space-y-3 text-xs leading-relaxed">
            <div className="rounded-xl p-3.5 subtle space-y-1.5">
              <div className="font-semibold text-sm">1. Ücretsiz Yayına Alma (Vercel / Netlify)</div>
              <p style={{ color: 'var(--text-muted)' }}>
                Projeyi GitHub&apos;a yükleyip <strong>vercel.com</strong> üzerinden ücretsiz yayınladığınızda size kalıcı bir <code>https://...vercel.app</code> adresi verilir.
              </p>
            </div>
            <div className="rounded-xl p-3.5 subtle space-y-1.5">
              <div className="font-semibold text-sm">2. Android Telefonunuza Uygulama Gibi Kurma</div>
              <ol className="list-decimal list-inside space-y-1" style={{ color: 'var(--text-muted)' }}>
                <li>Yayın linkini telefonunuzda <strong>Chrome</strong> ile açın.</li>
                <li>Sağ üstteki <strong>üç nokta (⋮)</strong> menüsüne dokunun.</li>
                <li><strong>&quot;Ana ekrana ekle&quot;</strong> veya <strong>&quot;Uygulamayı yükle&quot;</strong> seçeneğine dokunun.</li>
                <li>Uygulama ikonu doğrudan ana ekranınıza gelir ve tam ekran çalışır.</li>
              </ol>
            </div>
            <div className="rounded-xl p-3.5 subtle space-y-1.5">
              <div className="font-semibold text-sm">3. iPhone (iOS) Kurulumu</div>
              <ol className="list-decimal list-inside space-y-1" style={{ color: 'var(--text-muted)' }}>
                <li>Linki <strong>Safari</strong> ile açın.</li>
                <li>Alt ortadaki <strong>Paylaş (↑)</strong> butonuna dokunun.</li>
                <li><strong>&quot;Ana Ekrana Ekle&quot;</strong> diyerek onaylayın.</li>
              </ol>
            </div>
          </div>
        )}

        {tab === 'notify' && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl p-3.5 subtle space-y-2.5">
              <div className="font-semibold text-sm">1 Gün Öncesi &quot;Yarın bu var, dikkat et&quot; Bildirimi</div>
              <p style={{ color: 'var(--text-muted)' }}>
                Bir sınav, proje veya görev 1 gün kaldığında hem uygulama üstünde kırmızı dikkat çubuğu çıkar hem de cihazınıza bildirim gönderilir.
              </p>
              <div className="flex items-center justify-between pt-1">
                <span>Tarayıcı izin durumu: <strong>{perm === 'granted' ? 'Açık ✓' : perm === 'denied' ? 'Engelli' : 'Henüz sorulmadı'}</strong></span>
                <button
                  type="button"
                  onClick={handleTestNotify}
                  className="px-3 py-1.5 rounded-lg text-white font-semibold"
                  style={{ backgroundColor: 'var(--accent-main)' }}
                >
                  İzin Ver &amp; Test Gönder
                </button>
              </div>
              {notifyFeedback && (
                <div className="font-medium text-emerald-600">{notifyFeedback}</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

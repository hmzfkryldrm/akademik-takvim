import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppDataSnapshot, SupabaseConfig } from '../types';

export const MIN_SYNC_KEY_LENGTH = 12;

export const SUPABASE_SETUP_SQL = `-- Supabase SQL Editor içine yapıştırıp çalıştırın:
create table if not exists public.akademik_takvim_snapshots (
  sync_key text primary key check (char_length(sync_key) >= 12),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.akademik_takvim_snapshots enable row level security;

-- Yalnızca doğru x-sync-key başlığını gönderen cihazınız kendi satırını okuyup yazabilir:
drop policy if exists "sync_key_access" on public.akademik_takvim_snapshots;
create policy "sync_key_access"
  on public.akademik_takvim_snapshots
  for all
  using (
    sync_key = coalesce(current_setting('request.headers', true)::json->>'x-sync-key', '')
  )
  with check (
    sync_key = coalesce(current_setting('request.headers', true)::json->>'x-sync-key', '')
  );`;

/**
 * Tahmin edilemez, 24 karakterlik kriptografik eşitleme anahtarı üretir.
 */
export function generateSecureSyncKey(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let out = 'atk-';
  for (let i = 0; i < bytes.length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

let cachedClient: { key: string; client: SupabaseClient } | null = null;

function getClient(config: SupabaseConfig): SupabaseClient | null {
  const url = config.url.trim();
  const anonKey = config.anonKey.trim();
  const syncKey = config.syncKey.trim();
  if (!url || !anonKey || syncKey.length < MIN_SYNC_KEY_LENGTH) return null;

  // HTTPS zorunluluğu (localhost hariç)
  if (!url.startsWith('https://') && !url.startsWith('http://localhost')) {
    return null;
  }

  const cacheKey = `${url}::${anonKey}::${syncKey}`;
  if (cachedClient && cachedClient.key === cacheKey) {
    return cachedClient.client;
  }
  const client = createClient(url, anonKey, {
    global: {
      headers: {
        'x-sync-key': syncKey,
      },
    },
  });
  cachedClient = { key: cacheKey, client };
  return client;
}

function validateConfig(config: SupabaseConfig): string | null {
  if (!config.enabled) return 'Supabase senkronizasyonu etkin değil.';
  const url = config.url.trim();
  if (!url.startsWith('https://')) {
    return 'Güvenlik için Supabase URL yalnızca https:// ile başlamalıdır.';
  }
  if (!config.anonKey.trim()) return 'Supabase Anon Key eksik.';
  if (config.syncKey.trim().length < MIN_SYNC_KEY_LENGTH) {
    return `Eşitleme anahtarı en az ${MIN_SYNC_KEY_LENGTH} karakter olmalıdır.`;
  }
  return null;
}

export async function pushSnapshotToSupabase(
  config: SupabaseConfig,
  snapshot: AppDataSnapshot
): Promise<{ ok: boolean; error?: string }> {
  const errMsg = validateConfig(config);
  if (errMsg) return { ok: false, error: errMsg };

  const client = getClient(config);
  if (!client) return { ok: false, error: 'Supabase istemcisi oluşturulamadı.' };

  try {
    const { error } = await client.from('akademik_takvim_snapshots').upsert(
      {
        sync_key: config.syncKey.trim(),
        payload: snapshot,
        updated_at: snapshot.updatedAt || new Date().toISOString(),
      },
      { onConflict: 'sync_key' }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Bilinmeyen bağlantı hatası' };
  }
}

export async function pullSnapshotFromSupabase(
  config: SupabaseConfig
): Promise<{ ok: boolean; snapshot?: AppDataSnapshot; error?: string }> {
  const errMsg = validateConfig(config);
  if (errMsg) return { ok: false, error: errMsg };

  const client = getClient(config);
  if (!client) return { ok: false, error: 'Supabase istemcisi oluşturulamadı.' };

  try {
    const { data, error } = await client
      .from('akademik_takvim_snapshots')
      .select('payload, updated_at')
      .eq('sync_key', config.syncKey.trim())
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data || !data.payload) {
      return { ok: true, snapshot: undefined };
    }
    return { ok: true, snapshot: data.payload as AppDataSnapshot };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Bilinmeyen bağlantı hatası' };
  }
}

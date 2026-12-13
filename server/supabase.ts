import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { readDB } from './db';

export function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  return { url, publishableKey, serviceRoleKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, publishableKey } = getSupabaseConfig();
  return Boolean(url && publishableKey);
}

export function hasServiceRoleKey(): boolean {
  const { url, serviceRoleKey } = getSupabaseConfig();
  return Boolean(url && serviceRoleKey);
}

export function getPublicClient(): SupabaseClient | null {
  const { url, publishableKey } = getSupabaseConfig();
  if (!url || !publishableKey) return null;
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getUserClient(accessToken: string): SupabaseClient | null {
  const { url, publishableKey } = getSupabaseConfig();
  if (!url || !publishableKey || !accessToken) return null;
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export function getAdminClient(): SupabaseClient | null {
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!url || !serviceRoleKey) return null;
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface SupabaseHealth {
  configured: boolean;
  schemaReady: boolean;
  hasServiceRoleKey: boolean;
  projectUrl: string;
  error?: string;
}

export async function checkSupabaseHealth(): Promise<SupabaseHealth> {
  const { url, publishableKey, serviceRoleKey } = getSupabaseConfig();
  if (!url || !publishableKey) {
    return {
      configured: false,
      schemaReady: false,
      hasServiceRoleKey: Boolean(serviceRoleKey),
      projectUrl: '',
    };
  }

  const client = getAdminClient() || getPublicClient();
  if (!client) {
    return {
      configured: false,
      schemaReady: false,
      hasServiceRoleKey: Boolean(serviceRoleKey),
      projectUrl: url,
    };
  }

  const { error } = await client.from('store_settings').select('id').limit(1);
  if (error) {
    return {
      configured: true,
      schemaReady: false,
      hasServiceRoleKey: Boolean(serviceRoleKey),
      projectUrl: url,
      error: error.message,
    };
  }

  return {
    configured: true,
    schemaReady: true,
    hasServiceRoleKey: Boolean(serviceRoleKey),
    projectUrl: url,
  };
}

export async function seedSupabaseIfEmpty(): Promise<void> {
  const admin = getAdminClient();
  if (!admin) return;

  const { data: existingCats, error: checkErr } = await admin
    .from('categories')
    .select('id')
    .limit(1);

  if (checkErr || (existingCats && existingCats.length > 0)) {
    return;
  }

  const seed = readDB();

  await admin.from('categories').upsert(seed.categories, { onConflict: 'id' });
  await admin.from('products').upsert(seed.products, { onConflict: 'id' });
  await admin.from('coupons').upsert(seed.coupons, { onConflict: 'id' });
  await admin.from('banners').upsert(seed.banners, { onConflict: 'id' });
  await admin
    .from('store_settings')
    .upsert({ id: 'default', ...seed.store_settings }, { onConflict: 'id' });
  await admin
    .from('admin_config')
    .upsert({ id: 'default', admin_passcode_hash: seed.admin_passcode_hash }, { onConflict: 'id' });
}

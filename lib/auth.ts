import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { supabaseEnv, configError } from './env';

// 管理者認証（Supabase Auth）確認用クライアント。DBアクセスには使わない。
export async function authClient() {
  const { url, publishable } = supabaseEnv();
  const store = await cookies();
  return createServerClient(url!, publishable!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list: { name: string; value: string; options?: any }[]) => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {} },
    },
  });
}

// API冒頭で呼ぶ。未ログインなら401レスポンスを返す。
export async function requireAdmin(): Promise<NextResponse | null> {
  const err = configError();
  if (err) return NextResponse.json({ error: err }, { status: 503 });
  const supabase = await authClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'ログインが必要です' }, { status: 401 });
  return null;
}

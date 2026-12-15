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

// ログイン中の管理者ユーザーを取得する。未ログイン・設定未完了ならnull。
export async function getAdminUser() {
  if (configError()) return null;
  const supabase = await authClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export function mustChangePassword(user: { user_metadata?: Record<string, unknown> } | null): boolean {
  return user?.user_metadata?.must_change_password === true;
}

// API冒頭で呼ぶ。未ログインなら401、初回パスワード未変更なら403を返す。
// パスワード変更・ユーザー情報取得など、初回変更中でも必要なAPIは allowMustChange を付ける。
export async function requireAdmin(opts?: { allowMustChange?: boolean }): Promise<NextResponse | null> {
  const err = configError();
  if (err) return NextResponse.json({ error: err }, { status: 503 });
  const user = await getAdminUser();
  if (!user) return NextResponse.json({ error: 'ログインが必要です' }, { status: 401 });
  if (!opts?.allowMustChange && mustChangePassword(user)) {
    return NextResponse.json(
      { error: '初回ログインのため、まずパスワードを変更してください', must_change_password: true },
      { status: 403 },
    );
  }
  return null;
}

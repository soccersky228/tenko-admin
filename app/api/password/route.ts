import { NextRequest, NextResponse } from 'next/server';
import { authClient, requireAdmin } from '@/lib/auth';

// ログイン中の管理者が自分のパスワードを変更する
export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== 'string' || password.length < 8) {
    return NextResponse.json({ error: 'パスワードは8文字以上にしてください' }, { status: 400 });
  }
  const supabase = await authClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return NextResponse.json({ error: 'パスワードを変更できませんでした' }, { status: 400 });
  return NextResponse.json({ ok: true });
}

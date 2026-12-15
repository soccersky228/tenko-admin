import { NextResponse } from 'next/server';
import { authClient, getAdminUser, mustChangePassword, requireAdmin } from '@/lib/auth';

// パスワード変更用の認証コードを登録メールへ送る
export async function POST() {
  const denied = await requireAdmin({ allowMustChange: true });
  if (denied) return denied;
  const user = await getAdminUser();
  if (mustChangePassword(user)) {
    return NextResponse.json({ error: '初回変更ではメール認証は不要です。そのまま新しいパスワードを設定してください' }, { status: 400 });
  }
  const supabase = await authClient();
  const { error } = await supabase.auth.reauthenticate();
  if (error) {
    return NextResponse.json(
      { error: '認証コードを送信できませんでした。しばらく待ってからもう一度お試しください' },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, email: user?.email ?? null });
}

import { NextRequest, NextResponse } from 'next/server';
import { authClient, getAdminUser, mustChangePassword, requireAdmin } from '@/lib/auth';

// ログイン中の管理者が自分のパスワードを変更する。
// 初回（仮パスワード）変更はメール認証なし。通常変更はメール認証コード（nonce）必須。
export async function POST(req: NextRequest) {
  const denied = await requireAdmin({ allowMustChange: true });
  if (denied) return denied;
  const { password, nonce } = await req.json().catch(() => ({}));
  if (typeof password !== 'string' || password.length < 8) {
    return NextResponse.json({ error: 'パスワードは8文字以上にしてください' }, { status: 400 });
  }
  const user = await getAdminUser();
  const firstChange = mustChangePassword(user);
  if (!firstChange && (typeof nonce !== 'string' || !nonce.trim())) {
    return NextResponse.json({ error: 'メールで届いた認証コードを入力してください' }, { status: 400 });
  }
  const supabase = await authClient();
  const { error } = firstChange
    ? await supabase.auth.updateUser({ password, data: { must_change_password: false } })
    : await supabase.auth.updateUser({ password, nonce: nonce.trim() });
  if (error) {
    const msg = firstChange
      ? 'パスワードを変更できませんでした。別のパスワードでお試しください'
      : '認証コードが正しくないか、期限切れの可能性があります。コードを再送信して、届いた最新のコードを入力してください';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  return NextResponse.json({ ok: true, must_change_password: false });
}

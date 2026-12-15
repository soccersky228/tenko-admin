import { NextResponse } from 'next/server';
import { getAdminUser, mustChangePassword, requireAdmin } from '@/lib/auth';

// ログイン中の管理者の情報（初回パスワード変更が必要かどうかを含む）
export async function GET() {
  const denied = await requireAdmin({ allowMustChange: true });
  if (denied) return denied;
  const user = await getAdminUser();
  return NextResponse.json({
    email: user?.email ?? null,
    must_change_password: mustChangePassword(user),
  });
}

import { supabaseEnv } from '@/lib/env';
import LoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  const { url, publishable } = supabaseEnv();
  return (
    <main className="shell">
      <div className="top"><div className="brand">確認くん 管理者用</div></div>
      <section className="panel">
        <h2 style={{ marginTop: 0 }}>ログイン</h2>
        {!url || !publishable
          ? <div className="error">サーバー設定が未完了です。環境変数 SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY を設定してください。</div>
          : <LoginForm url={url} publishableKey={publishable} />}
      </section>
    </main>
  );
}

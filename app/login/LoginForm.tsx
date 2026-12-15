'use client';
import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';

export default function LoginForm({ url, publishableKey }: { url: string; publishableKey: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const supabase = createBrowserClient(url, publishableKey);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setError('ログインできませんでした。メールアドレスとパスワードを確認してください。'); setBusy(false); return; }
    window.location.href = '/';
  }
  return (
    <form onSubmit={submit}>
      {error && <div className="error">{error}</div>}
      <label className="label">メールアドレス</label>
      <input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <label className="label">パスワード</label>
      <input className="field" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      <div style={{ height: 16 }} />
      <button className="btn block" disabled={busy}>{busy ? 'ログイン中…' : 'ログイン'}</button>
    </form>
  );
}

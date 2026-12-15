# 現場点呼アプリ 管理者用

管理者専用のNext.jsアプリ。メンバー用アプリ（tenko-member）とは別々にデプロイし、Supabase（DB・写真ストレージ）だけを共有する。

## 機能
- Supabase Authによる管理者ログイン（未ログインでは画面・APIにアクセス不可）
- 点呼ボード：今日の起床／到着状況を現場別に表示、未報告・時刻超過を強調、30秒ごと自動更新
- 未報告一覧（起床／到着を分けて表示）
- 履歴：日付・現場で絞り込み、写真サムネイル（署名付きURL、タップで拡大）、Googleマップリンク
- 管理：現場（集合時刻・起床目安・メモ）とメンバー（現場紐付け・PIN設定／再発行）の追加・編集・論理削除
- DBアクセスはすべてサーバーAPI経由（秘密キー使用）。ブラウザからテーブルを直接触らない。写真はprivateバケット `arrival-photos` のobject pathをDBに保存し、表示時に署名付きURLを発行する

## 事前に必要なSupabase設定
1. 初期スキーマ（sites / members / reports、RLS有効、arrival-photosバケット）実行済みであること
2. `supabase/追加スキーマ.sql` をSQL Editorで実行（PINハッシュ用カラム、二重送信防止カラム、service_roleへのgrant）
3. Authentication → Users で管理者ユーザーを作成（自己登録は使わない）

## 環境変数（Vercelの Settings → Environment Variables に設定）

| 名前 | 内容 |
| --- | --- |
| `SUPABASE_URL` | `https://zoybyocgvtfdlpcsagai.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Supabaseの公開キー（`sb_publishable_...`） |
| `SUPABASE_SECRET_KEY` | Supabaseの秘密キー（`sb_secret_...`）。サーバー側だけ。絶対に公開しない |

ローカル開発では `.env.local` に同じ名前で書く（`.env.example` 参照。`.env.local` はgit管理外）。

## Vercelへのデプロイ
1. このフォルダをGitHubリポジトリにpushする（またはVercel CLIで直接デプロイ）
2. Vercelで「Add New → Project」からリポジトリをImport（FrameworkはNext.jsが自動検出される）
3. 上記の環境変数3つを設定してDeploy
4. 発行されたURLをスマホで開き、ホーム画面に追加（PWA対応）

## ローカル開発
```bash
npm install
cp .env.example .env.local  # 値を埋める
npm run dev
```

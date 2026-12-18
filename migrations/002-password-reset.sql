-- 비밀번호 재설정 링크. 001-teams.sql 다음에 한 번만 실행한다 (예전 코드도 그대로 돈다).
--   npx wrangler d1 execute book-club --remote --file=migrations/002-password-reset.sql
ALTER TABLE users ADD COLUMN reset_hash TEXT;
ALTER TABLE users ADD COLUMN reset_expires INTEGER NOT NULL DEFAULT 0;

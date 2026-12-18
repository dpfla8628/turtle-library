-- 모임(팀) 나누기. 모임이 하나뿐이던 DB 에 한 번만 실행한다 (두 번 돌리면 ALTER 에서 멈춘다).
-- 기존 친구들과 그동안의 책·기록은 모두 1번 모임으로 묶인다. 비밀번호와 로그인은 그대로다.
--   npx wrangler d1 execute book-club --remote --file=migrations/001-teams.sql
-- 그다음 schema.sql 을 실행하고(npm run db:remote), 마지막에 배포한다(npm run deploy).

CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  invite_hash TEXT UNIQUE,
  created_at INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO teams (id, name) VALUES (1, '거북이 도서관');

-- D1 은 외래 키 검사를 켜 두므로 ALTER 로 붙이는 열에는 REFERENCES 를 달 수 없다. 값은 기본 1 이다.
ALTER TABLE users ADD COLUMN team_id INTEGER NOT NULL DEFAULT 1;
ALTER TABLE cycles ADD COLUMN team_id INTEGER NOT NULL DEFAULT 1;

DROP INDEX IF EXISTS one_open_cycle;
CREATE UNIQUE INDEX IF NOT EXISTS one_open_cycle_per_team ON cycles (team_id) WHERE closed = 0;
CREATE INDEX IF NOT EXISTS users_by_team ON users (team_id);

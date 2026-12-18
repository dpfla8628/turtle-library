-- 독서토론 앱 스키마. 여러 번 실행해도 안전하다 (IF NOT EXISTS).
-- 시각은 전부 ms(Date.now()), 날짜는 한국 기준 'YYYY-MM-DD'.

-- 모임 하나 = 팀 하나. 계정은 한 모임에만 속하고, 책·차례·알림은 모임마다 따로 돈다.
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  invite_hash TEXT UNIQUE,            -- 초대 링크 토큰의 sha256. 새로 만들면 예전 링크는 못 쓴다
  created_at INTEGER NOT NULL DEFAULT 0
);
-- scripts/users.mjs 로 만드는 계정이 들어갈 첫 모임.
INSERT OR IGNORE INTO teams (id, name) VALUES (1, '거북이 도서관');

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  team_id INTEGER NOT NULL DEFAULT 1 REFERENCES teams(id),
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'peach',
  ord INTEGER NOT NULL,               -- 모임 안에서 책 고르는 순번
  pw_hash TEXT NOT NULL,              -- "반복수:salt:hash"
  fails INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  reset_hash TEXT,                    -- 친구가 만들어 준 비밀번호 재설정 링크 토큰의 sha256 (한 번 쓰면 지운다)
  reset_expires INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires INTEGER NOT NULL
);

-- 책 한 권 = 사이클 하나. title 이 없으면 고르는 중, discussion_date 가 없으면 날짜 정하는 중.
CREATE TABLE IF NOT EXISTS cycles (
  id INTEGER PRIMARY KEY,
  team_id INTEGER NOT NULL DEFAULT 1 REFERENCES teams(id),
  picker_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT,
  author TEXT,
  pages INTEGER,
  genre TEXT,
  hero TEXT,  -- 소설의 주인공 이름(선택). 카드 문구의 {주인공} 자리에 들어간다
  reason TEXT,  -- 책을 고른 이유(선택). 친구들에게 작게 보인다
  discussion_date TEXT,
  winner_id INTEGER REFERENCES users(id),  -- 마감할 때 정해지는 '가장 빨리 읽은 사람'
  closed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
-- 열려 있는 사이클은 모임마다 언제나 하나뿐.
CREATE UNIQUE INDEX IF NOT EXISTS one_open_cycle_per_team ON cycles (team_id) WHERE closed = 0;
CREATE INDEX IF NOT EXISTS users_by_team ON users (team_id);

CREATE TABLE IF NOT EXISTS availability (
  cycle_id INTEGER NOT NULL REFERENCES cycles(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  dates TEXT NOT NULL DEFAULT '[]',   -- JSON 배열
  confirmed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (cycle_id, user_id)
);

CREATE TABLE IF NOT EXISTS progress (
  cycle_id INTEGER NOT NULL REFERENCES cycles(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  pages_read INTEGER NOT NULL DEFAULT 0,
  finished_at INTEGER,
  PRIMARY KEY (cycle_id, user_id)
);

-- 나의 서재: 모임 도서가 아닌 개인 책.
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  author TEXT,
  pages INTEGER NOT NULL,
  pages_read INTEGER NOT NULL DEFAULT 0,
  finished_at INTEGER,
  created_at INTEGER NOT NULL
);

-- 한줄평(review) · 메모(memo) · 인상 깊은 구절(quote). 모임 도서면 cycle_id, 개인 책이면 book_id.
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  cycle_id INTEGER REFERENCES cycles(id),
  book_id INTEGER REFERENCES books(id),
  kind TEXT NOT NULL CHECK (kind IN ('review', 'memo', 'quote')),
  body TEXT NOT NULL,
  page INTEGER,                        -- 구절의 쪽수, 또는 쓸 당시 읽던 쪽 (스포일러 가림에 쓴다)
  rating INTEGER,                      -- 한줄평 별점 1~5
  created_at INTEGER NOT NULL,
  CHECK ((cycle_id IS NULL) <> (book_id IS NULL))
);

-- 토론 큐카드. user_id 가 없으면 기본 카드. sec: 0 워밍업, 1 본 질문, 2 마무리.
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY,
  cycle_id INTEGER NOT NULL REFERENCES cycles(id),
  user_id INTEGER REFERENCES users(id),
  sec INTEGER NOT NULL DEFAULT 1,
  cat TEXT NOT NULL,
  body TEXT NOT NULL
);

-- 알림(웹 푸시): 알림을 켠 기기(브라우저)마다 구독 하나.
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,           -- 브라우저 회사의 푸시 서버 주소
  user_id INTEGER NOT NULL REFERENCES users(id),
  p256dh TEXT NOT NULL,                -- 기기의 공개키
  auth TEXT NOT NULL,                  -- 기기의 비밀값
  quiet INTEGER NOT NULL DEFAULT 0,    -- 1 이면 이 기기는 친구 독서 소식 알림을 받지 않는다 (일정 알림만)
  created_at INTEGER NOT NULL
);

-- 서버가 스스로 만들어 두는 값: 'vapid'(알림 서명 키), 'origin'(이 앱의 주소).
CREATE TABLE IF NOT EXISTS config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

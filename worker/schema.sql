-- UC NAZARI demo-only request storage
-- This database stores synthetic test submissions only.
CREATE TABLE IF NOT EXISTS demo_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_code TEXT NOT NULL UNIQUE,
  test_player_id TEXT NOT NULL,
  package_uc INTEGER NOT NULL CHECK (package_uc IN (60, 325, 660, 1800)),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'review', 'done', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_demo_requests_created_at
  ON demo_requests(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_demo_requests_status
  ON demo_requests(status);

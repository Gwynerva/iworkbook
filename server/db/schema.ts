// workbooks.doc_json — блоки мастер-тетради в каноническом виде (shared/blocks), version растёт с каждым сохранением.
// copies.settings_json — настройки копии и её собственные блоки. Данные ученика привязаны к (copy_id, block_id).
export const schema = `
  CREATE TABLE settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE files (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    mime       TEXT NOT NULL,
    size       INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE workbooks (
    id         TEXT PRIMARY KEY,
    title      TEXT NOT NULL,
    doc_json   TEXT NOT NULL DEFAULT '[]',
    version    INTEGER NOT NULL DEFAULT 0,
    icon_file_id TEXT,
    position   INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE copies (
    id            TEXT PRIMARY KEY,
    workbook_id   TEXT NOT NULL REFERENCES workbooks(id) ON DELETE CASCADE,
    alias         TEXT NOT NULL,
    link_code     TEXT NOT NULL UNIQUE,
    last_active_at INTEGER,
    settings_json TEXT NOT NULL DEFAULT '{}',
    version       INTEGER NOT NULL DEFAULT 0,
    created_at    INTEGER NOT NULL
  );

  CREATE TABLE answers (
    copy_id    TEXT NOT NULL REFERENCES copies(id) ON DELETE CASCADE,
    block_id   TEXT NOT NULL,
    item_key   TEXT NOT NULL,
    value_json TEXT NOT NULL,
    by         TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (copy_id, block_id, item_key)
  );

  CREATE TABLE block_progress (
    copy_id    TEXT NOT NULL REFERENCES copies(id) ON DELETE CASCADE,
    block_id   TEXT NOT NULL,
    done       INTEGER NOT NULL DEFAULT 0,
    started_at INTEGER,
    done_at    INTEGER,
    PRIMARY KEY (copy_id, block_id)
  );

  CREATE TABLE highlights (
    copy_id    TEXT NOT NULL REFERENCES copies(id) ON DELETE CASCADE,
    block_id   TEXT NOT NULL,
    words_json TEXT NOT NULL,
    PRIMARY KEY (copy_id, block_id)
  );

`

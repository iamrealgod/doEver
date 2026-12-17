CREATE TABLE IF NOT EXISTS speech (
    id TEXT PRIMARY KEY,
    insertion_order BIGINT GENERATED ALWAYS AS IDENTITY,
    title TEXT NOT NULL,
    source TEXT NOT NULL,
    voice TEXT NOT NULL,
    semantic BOOLEAN NOT NULL,
    status TEXT NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    fallback BOOLEAN NOT NULL DEFAULT FALSE,
    error TEXT,
    chapters TEXT NOT NULL DEFAULT '[]',
    duration DOUBLE PRECISION NOT NULL DEFAULT 0,
    position DOUBLE PRECISION NOT NULL DEFAULT 0,
    bookmarked BOOLEAN NOT NULL DEFAULT FALSE,
    played BIGINT NOT NULL DEFAULT 0,
    created BIGINT NOT NULL,
    waveform TEXT NOT NULL DEFAULT '[]',
    fingerprint TEXT,
    source_url TEXT,
    oss_key TEXT
);
CREATE INDEX IF NOT EXISTS speech_fingerprint ON speech(fingerprint);
ALTER TABLE speech ADD COLUMN IF NOT EXISTS owner TEXT NOT NULL DEFAULT 'legacy';
CREATE INDEX IF NOT EXISTS speech_owner_created ON speech(owner, created DESC, insertion_order DESC);

CREATE TABLE IF NOT EXISTS agent_docs (
    owner TEXT NOT NULL,
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    body JSONB NOT NULL,
    updated BIGINT NOT NULL,
    PRIMARY KEY(owner, kind, id)
);
CREATE INDEX IF NOT EXISTS agent_list ON agent_docs(kind, updated DESC);

CREATE TABLE IF NOT EXISTS tts_access (
    id VARCHAR(36) PRIMARY KEY,
    code_hash VARCHAR(64) UNIQUE,
    name VARCHAR(60) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    max_uses INTEGER NOT NULL DEFAULT 20 CHECK (max_uses > 0),
    used_uses INTEGER NOT NULL DEFAULT 0 CHECK (used_uses >= 0),
    max_minutes INTEGER NOT NULL DEFAULT 60 CHECK (max_minutes > 0),
    used_samples BIGINT NOT NULL DEFAULT 0 CHECK (used_samples >= 0),
    max_minutes_per_task INTEGER NOT NULL DEFAULT 10 CHECK (max_minutes_per_task > 0),
    created TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- 老账号只作为管理员手动关联的来源。个人账号使用 agent_docs 中的账号 ID，凭证只由 AgentAccess 校验。
ALTER TABLE tts_access DROP CONSTRAINT IF EXISTS tts_access_check;
ALTER TABLE tts_access ADD COLUMN IF NOT EXISTS personal BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tts_access ADD COLUMN IF NOT EXISTS linked_from VARCHAR(36) UNIQUE;
INSERT INTO tts_access(id,name,enabled)
SELECT 'legacy','服务端配置码',false WHERE EXISTS (SELECT 1 FROM speech WHERE owner='legacy')
ON CONFLICT (id) DO NOTHING;
UPDATE tts_access SET enabled=false WHERE NOT personal AND enabled;

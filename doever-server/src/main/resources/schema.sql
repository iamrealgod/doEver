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

CREATE TABLE IF NOT EXISTS agent_docs (
    owner TEXT NOT NULL,
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    body JSONB NOT NULL,
    updated BIGINT NOT NULL,
    PRIMARY KEY(owner, kind, id)
);
CREATE INDEX IF NOT EXISTS agent_list ON agent_docs(kind, updated DESC);

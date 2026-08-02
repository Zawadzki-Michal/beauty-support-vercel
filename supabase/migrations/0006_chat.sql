-- Chat AI (tool-calling against the local Ollama model via a tunnel - see
-- ROADMAP.md phase 5). Mirrors app/models.py::ChatSession / ChatMessage in
-- the original repo.

create table if not exists chat_session (
  id bigint generated always as identity primary key,
  channel varchar(16) not null default 'web',
  title varchar(200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived boolean not null default false
);

create table if not exists chat_message (
  id bigint generated always as identity primary key,
  session_id bigint not null references chat_session (id) on delete cascade,
  role varchar(16) not null, -- user|assistant|tool
  content text not null,
  tool_calls_json jsonb,
  tokens integer,
  created_at timestamptz not null default now()
);

create index if not exists chat_message_session_id_idx on chat_message (session_id, id);
create index if not exists chat_session_updated_at_idx on chat_session (updated_at desc) where not archived;

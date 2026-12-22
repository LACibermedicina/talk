-- Login por reconhecimento facial. Guarda apenas modelos numéricos (embeddings) cifrados; nunca a imagem.
create table if not exists face_templates (
  user_id uuid primary key references users(id) on delete cascade,
  emb_enc text not null,
  n int not null default 1,
  consent_at timestamptz not null default now(),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create table if not exists face_challenges (
  id text primary key,
  dir text not null,
  ip text,
  expires_at timestamptz not null
);

-- Imagens enviadas ao Claude ficam guardadas na Anthropic e a conversa guarda só o id (bem mais leve).
-- Esta tabela diz de qual conta é cada id, para ninguém usar a imagem de outra conta. Pode rodar mais de uma vez.
create table if not exists public.claude_arquivos (
  file_id text primary key,
  conta_id uuid not null references public.contas(id) on delete cascade,
  criado_em timestamptz not null default now()
);
create index if not exists claude_arquivos_conta_idx on public.claude_arquivos(conta_id);
alter table public.claude_arquivos enable row level security;

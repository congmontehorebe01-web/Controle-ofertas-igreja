-- Controle de Ofertas da Igreja — Supabase
-- Cole este arquivo inteiro no Supabase > SQL Editor > New query > Run
-- Depois crie os usuários em Authentication > Users e cadastre o papel deles no Passo 2 do guia.

-- 1) Tabela de perfis (quem é tesoureiro, quem é pastor)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('tesoureiro','pastor')),
  created_at timestamptz not null default now()
);

-- 2) Tabela de lançamentos
-- fundo: dizimo / oferta / missao / despesa
-- direcao: entrada / saida
-- Para missões: entrada = oferta de missão recebida, saida = valor enviado.
-- Para despesas da igreja: fundo = 'despesa', direcao = 'saida'.
create table if not exists public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  fundo text not null check (fundo in ('dizimo','oferta','missao','despesa')),
  direcao text not null check (direcao in ('entrada','saida')),
  tipo text not null,
  descricao text,
  dizimista text,
  valor numeric(10,2) not null check (valor > 0),
  culto text,
  forma text check (forma in ('dinheiro','pix','transferencia')),
  data date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- 3) Segurança: ligar RLS
alter table public.profiles enable row level security;
alter table public.lancamentos enable row level security;

-- Perfis: qualquer usuário logado pode ler perfis (para saber o próprio papel).
-- Só o próprio usuário pode criar/atualizar o próprio perfil.
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Lançamentos: qualquer usuário logado pode LER.
-- O nome do dizimista é escondido do pastor no APP (a consulta do pastor não pede essa coluna).
-- Só o tesoureiro pode CRIAR, EDITAR e APAGAR.
drop policy if exists "lancamentos_select" on public.lancamentos;
create policy "lancamentos_select" on public.lancamentos
  for select to authenticated using (true);

drop policy if exists "lancamentos_insert_tesoureiro" on public.lancamentos;
create policy "lancamentos_insert_tesoureiro" on public.lancamentos
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'tesoureiro')
  );

drop policy if exists "lancamentos_update_tesoureiro" on public.lancamentos;
create policy "lancamentos_update_tesoureiro" on public.lancamentos
  for update to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'tesoureiro')
  ) with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'tesoureiro')
  );

drop policy if exists "lancamentos_delete_tesoureiro" on public.lancamentos;
create policy "lancamentos_delete_tesoureiro" on public.lancamentos
  for delete to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'tesoureiro')
  );

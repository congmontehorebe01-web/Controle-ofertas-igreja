# Controle de Ofertas da Igreja — versão com login (Supabase + Vercel)

Feito para Joás fazer ele mesmo, com o Bob do lado. Não precisa pagar nada para começar: Vercel e Supabase têm plano grátis. O único custo opcional é um domínio próprio, R$ 40 por ano no Registro.br.

O que esta versão faz:
- Tesoureiro lança, pastor só acompanha — cada um entra com o login dele.
- Dízimo, ofertas e missões são fundos separados. Despesas da igreja também são separadas.
- O pastor não vê o nome do dizimista e não consegue lançar nem apagar.
- Quando o tesoureiro lança no celular dele, o pastor vê na hora no celular dele.

## Arquivos desta pasta

- `index.html` — a tela do app
- `app.js` — a lógica (login, lançar, painel, histórico)
- `style.css` — o visual
- `config.js` — onde você cola a URL e a chave do seu Supabase (2 linhas)
- `supabase/schema.sql` — as tabelas e as regras de segurança
- `vercel.json` — configuração da hospedagem

## Passo 1 — Criar o projeto no Supabase (banco + login)

1. Abra supabase.com e crie uma conta com o seu e-mail (pode entrar com GitHub ou Google).
2. Clique em **New project**.
3. Nome do projeto: `controle-ofertas-igreja` (ou o nome da igreja).
4. Crie uma senha forte para o banco e guarde-a. Região: escolha a mais próxima, South America (São Paulo), se aparecer.
5. Espere o projeto ficar pronto (leva 1 a 2 minutos).
6. No menu esquerdo, vá em **SQL Editor > New query**.
7. Abra o arquivo `supabase/schema.sql` desta pasta, copie tudo, cole no SQL Editor e clique em **Run**. Se aparecer "Success. No rows returned", deu certo.
8. Vá em **Settings > API** e copie dois valores. Guarde-os:
   - **Project URL** — começa com `https://...supabase.co`
   - **anon public** — a chave longa (NÃO é a `service_role`)

## Passo 2 — Criar os usuários e dizer quem é quem

1. No Supabase, vá em **Authentication > Users > Add user**.
2. Crie o usuário do tesoureiro: e-mail + senha. Deixe **Auto Confirm User** marcado.
3. Repita para o pastor: outro e-mail + senha.
4. Copie o **UUID** (o `id`) de cada usuário — clique no usuário para ver.
5. Vá em **SQL Editor > New query** e rode um comando para cada pessoa, trocando o UUID e o e-mail:

```sql
insert into public.profiles (id, email, role)
values ('COLE_AQUI_O_UUID_DO_TESOUREIRO', 'tesoureiro@igreja.com', 'tesoureiro');
```

```sql
insert into public.profiles (id, email, role)
values ('COLE_AQUI_O_UUID_DO_PASTOR', 'pastor@igreja.com', 'pastor');
```

6. Para conferir, rode: `select * from public.profiles;` — tem que aparecer as duas linhas, uma `tesoureiro` e uma `pastor`.

Se um usuário entrar e aparecer a mensagem "não tem perfil cadastrado", é porque faltou este passo.

## Passo 3 — Ligar o app ao Supabase

1. Abra o arquivo `config.js` desta pasta.
2. Cole a **Project URL** em `SUPABASE_URL` e a chave **anon public** em `SUPABASE_ANON_KEY`, entre as aspas.
3. Salve. Não cole a chave `service_role` aqui — ela nunca vai para o site.

## Passo 4 — Colocar no ar na Vercel

Você precisa de uma conta no GitHub (grátis). Se não tiver, crie em github.com.

1. No GitHub, crie um repositório novo chamado `controle-ofertas-igreja`, público ou privado, tanto faz.
2. Suba todos os arquivos desta pasta para ele (botão **Add file > Upload files**).
3. Abra vercel.com e entre com a conta do GitHub (**Continue with GitHub**).
4. Clique em **Add New > Project**, escolha o repositório `controle-ofertas-igreja` e clique em **Import**.
5. Não precisa mudar nada: **Framework Preset: Other**, sem comando de build. Clique em **Deploy**.
6. Quando terminar, a Vercel mostra um link, tipo `https://controle-ofertas-igreja.vercel.app`. Esse é o link do app.

## Passo 5 — Testar com os dois celulares

1. Abra o link no seu celular e entre com o usuário do **tesoureiro**.
2. Lance um teste: uma oferta de R$ 10,00, por exemplo.
3. Abra o mesmo link no celular do pastor (ou em outro navegador) e entre com o usuário do **pastor**.
4. O pastor tem que ver o lançamento no Painel e no Histórico, mas **não** pode lançar e **não** vê o nome do dizimista.
5. Se o teste deu certo, apague o lançamento de teste (só o tesoureiro consegue apagar, no Histórico).

Pronto: o app já está no ar e começa vazio, sem lançamentos de teste.

## Se der erro

- **"Falta configurar: abra config.js..."** — a URL ou a chave não foram coladas, ou foram coladas com espaço a mais.
- **"Invalid login credentials"** — e-mail ou senha errados, ou o usuário não foi criado em Authentication > Users.
- **"não tem perfil cadastrado"** — faltou o Passo 2 (a linha em `profiles`).
- **"new row violates row-level security policy" ao salvar** — quem está logado não é tesoureiro, ou o `role` dele está como `pastor` no `profiles`.
- **Projeto do Supabase pausado** — o plano grátis pausa o projeto depois de uma semana sem uso. Como a igreja usa toda semana, é raro acontecer. Se pausar, entre no painel do Supabase e clique em **Restore / Resume project**.
- **"Failed to fetch" no login** — confira se a URL em `config.js` está certa e se o projeto no Supabase está ativo.

## Custos

- Supabase (grátis): banco + login. O plano pago só entra se passar do limite grátis, a partir de US$ 25/mês — para uma igreja só, não deve acontecer.
- Vercel (grátis): hospedagem do app.
- Domínio (opcional): R$ 40 por ano no Registro.br, só se quiser um nome próprio em vez do link `vercel.app`.

## Segurança — leia isto

- Nunca coloque a chave `service_role` no `config.js` nem no GitHub. Ela dá acesso total ao banco.
- As senhas dos usuários ficam no Supabase, não no app.
- O nome do dizimista só aparece para o tesoureiro porque o app do pastor nem pede essa coluna ao banco — mas a regra principal é a do banco: só o tesoureiro pode criar, editar e apagar lançamentos.

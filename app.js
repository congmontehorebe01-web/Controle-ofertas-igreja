// Controle de Ofertas da Igreja — app com Supabase Auth + RLS
// Não coloque a chave service_role aqui. Só a anon/public, em config.js.

const cfg = window.IGREJA_CONFIG || {};
let supabaseClient = null;
let perfil = null; // { role: 'tesoureiro' | 'pastor', email }

const $ = (id) => document.getElementById(id);
const BRL = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const FUNDO_NOME = { dizimo: 'Dízimo', oferta: 'Oferta', missao: 'Missão', despesa: 'Despesa' };

const TIPOS = {
  entrada: {
    dizimo: ['Dízimo'],
    oferta: ['Oferta do culto', 'Oferta especial', 'Oferta de gratidão'],
    missao: ['Oferta de missão']
  },
  saida: {
    missao: ['Envio para missões'],
    despesa: ['Aluguel', 'Energia', 'Água', 'Ajuda a membros', 'Material / limpeza', 'Manutenção', 'Outra despesa']
  }
};

function msg(t) { $('msg').textContent = t || ''; }

function initClient() {
  if (!cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes('COLE_AQUI')) {
    msg('Falta configurar: abra config.js e cole a URL e a chave anon do seu projeto Supabase (Settings > API). Veja o PASSO-A-PASSO.md.');
    return false;
  }
  supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  return true;
}

function atualizarTipos() {
  const direcao = $('direcao').value;
  const fundoSel = $('fundo');
  // Guarda o fundo escolhido antes de remontar a lista: antes, remontar
  // a lista voltava sempre para o primeiro (dízimo), então trocar para
  // oferta ou missão não mudava o tipo. Corrigido 2026-12-19.
  const fundoAntes = fundoSel.value;
  if (direcao === 'saida') {
    fundoSel.innerHTML = '<option value="missao">Missão (envio)</option><option value="despesa">Despesa da igreja</option>';
  } else {
    fundoSel.innerHTML = '<option value="dizimo">Dízimo</option><option value="oferta">Oferta</option><option value="missao">Missão</option>';
  }
  const opcoes = Array.from(fundoSel.options).map((o) => o.value);
  if (opcoes.includes(fundoAntes)) fundoSel.value = fundoAntes;
  const fundo = fundoSel.value;
  const lista = (TIPOS[direcao] && TIPOS[direcao][fundo]) || [];
  $('tipo').innerHTML = lista.map((t) => '<option>' + t + '</option>').join('');
  $('campoDizimista').classList.toggle('hidden', !(direcao === 'entrada' && fundo === 'dizimo'));
}

function mostrarAba(nome) {
  ['Lancar', 'Painel', 'Historico'].forEach((a) => {
    $('aba' + a).classList.toggle('hidden', a !== nome);
    $('tab' + a).classList.toggle('active', a === nome);
  });
  if (nome === 'Painel') carregarPainel();
  if (nome === 'Historico') carregarHistorico();
}

async function carregarPerfil() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabaseClient.from('profiles').select('role,email').eq('id', user.id).single();
  if (error) { msg('Você entrou, mas não tem perfil cadastrado. No Supabase, insira sua linha em profiles com role tesoureiro ou pastor (veja o guia, Passo 2).'); return null; }
  return data;
}

function aplicarPapel() {
  const ehTesoureiro = perfil && perfil.role === 'tesoureiro';
  $('avisoPastor').classList.toggle('hidden', ehTesoureiro);
  $('formLancar').classList.toggle('hidden', !ehTesoureiro);
  $('quem').textContent = perfil ? ('Logado como ' + perfil.email + ' — papel: ' + perfil.role) : '';
}

async function entrar() {
  if (!initClient()) return;
  msg('');
  const { error } = await supabaseClient.auth.signInWithPassword({ email: $('email').value.trim(), password: $('senha').value });
  if (error) { msg('Não consegui entrar: ' + error.message); return; }
  await aposLogin();
}

async function aposLogin() {
  perfil = await carregarPerfil();
  if (!perfil) return;
  $('loginCard').querySelectorAll('input, #btnEntrar').forEach((el) => { el.disabled = true; });
  $('btnSair').classList.remove('hidden');
  $('app').classList.remove('hidden');
  aplicarPapel();
  const hoje = new Date();
  $('data').value = hoje.toISOString().slice(0, 10);
  $('mes').value = hoje.toISOString().slice(0, 7);
  atualizarTipos();
  await carregarPainel();
  await carregarHistorico();
}

async function sair() {
  await supabaseClient.auth.signOut();
  location.reload();
}

async function salvar() {
  if (!perfil || perfil.role !== 'tesoureiro') { msg('Só o tesoureiro pode lançar.'); return; }
  const valor = parseFloat($('valor').value);
  if (!valor || valor <= 0) { msg('Informe um valor maior que zero.'); return; }
  if (!$('data').value) { msg('Informe a data.'); return; }
  const direcao = $('direcao').value;
  const fundo = $('fundo').value;
  const payload = {
    fundo, direcao,
    tipo: $('tipo').value,
    descricao: $('descricao').value.trim() || null,
    dizimista: (direcao === 'entrada' && fundo === 'dizimo') ? ($('dizimista').value.trim() || null) : null,
    valor, culto: $('culto').value || null,
    forma: $('forma').value, data: $('data').value
  };
  const { error } = await supabaseClient.from('lancamentos').insert(payload);
  if (error) { msg('Não consegui salvar: ' + error.message); return; }
  msg('Lançamento salvo.');
  $('valor').value = ''; $('descricao').value = ''; $('dizimista').value = '';
  await carregarPainel(); await carregarHistorico();
}

async function buscarMes() {
  const mes = $('mes').value;
  if (!mes) return [];
  const inicio = mes + '-01';
  // Fim do mês por conta de texto, sem new Date(): new Date("2026-12-01")
  // é meia-noite UTC, que no Brasil ainda é 30/11, e o mês voltava um —
  // o intervalo ficava vazio e o Painel sempre zerava. Corrigido 2026-12-19.
  const partes = mes.split('-').map(Number);
  const anoFim = partes[1] === 12 ? partes[0] + 1 : partes[0];
  const mesFim = partes[1] === 12 ? 1 : partes[1] + 1;
  const fim = anoFim + '-' + String(mesFim).padStart(2, '0') + '-01';
  // Pastor não recebe a coluna dizimista. Tesoureiro recebe tudo.
  const colunas = (perfil && perfil.role === 'pastor')
    ? 'id,fundo,direcao,tipo,descricao,valor,culto,forma,data,created_at'
    : '*';
  const { data, error } = await supabaseClient.from('lancamentos').select(colunas)
    .gte('data', inicio).lt('data', fim).order('data', { ascending: false });
  if (error) { msg('Não consegui carregar o mês: ' + error.message); return []; }
  return data || [];
}

async function carregarPainel() {
  if (!supabaseClient || !perfil) return;
  const rows = await buscarMes();
  const soma = (f, d) => rows.filter((r) => r.fundo === f && r.direcao === d).reduce((a, r) => a + Number(r.valor), 0);
  const dizimo = soma('dizimo', 'entrada');
  const oferta = soma('oferta', 'entrada');
  const missaoIn = soma('missao', 'entrada');
  const missaoOut = soma('missao', 'saida');
  const despesa = soma('despesa', 'saida');
  const entradas = dizimo + oferta + missaoIn;
  const saidas = missaoOut + despesa;
  $('tDizimo').textContent = BRL(dizimo);
  $('tOferta').textContent = BRL(oferta);
  $('tMissaoIn').textContent = BRL(missaoIn);
  $('tMissaoOut').textContent = BRL(missaoOut);
  $('tMissaoSaldo').textContent = BRL(missaoIn - missaoOut);
  $('tDespesa').textContent = BRL(despesa);
  $('tEntradas').textContent = BRL(entradas);
  $('tSaidas').textContent = BRL(saidas);
  $('tSaldo').textContent = BRL(entradas - saidas);
  const [ano, m] = $('mes').value.split('-');
  const mesNome = new Date(Number(ano), Number(m) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  $('resumo').textContent =
    'Prestação de contas — ' + mesNome + '\n' +
    'Dízimos: ' + BRL(dizimo) + '\n' +
    'Ofertas: ' + BRL(oferta) + '\n' +
    'Missões recebidas: ' + BRL(missaoIn) + '\n' +
    'Missões enviadas: ' + BRL(missaoOut) + '\n' +
    'Saldo de missões: ' + BRL(missaoIn - missaoOut) + '\n' +
    'Despesas: ' + BRL(despesa) + '\n' +
    'Entradas: ' + BRL(entradas) + ' | Saídas: ' + BRL(saidas) + '\n' +
    'Saldo do mês: ' + BRL(entradas - saidas);
}

async function carregarHistorico() {
  if (!supabaseClient || !perfil) return;
  const filtro = $('filtroFundo').value;
  let q = supabaseClient.from('lancamentos').select(perfil.role === 'pastor' ? 'id,fundo,direcao,tipo,valor,data' : '*').order('data', { ascending: false }).limit(200);
  if (filtro) q = q.eq('fundo', filtro);
  const { data, error } = await q;
  if (error) { msg('Não consegui carregar o histórico: ' + error.message); return; }
  const ehTesoureiro = perfil.role === 'tesoureiro';
  $('lista').innerHTML = (data || []).map((r) => {
    const dataBR = r.data ? r.data.split('-').reverse().join('/') : '';
    const sinal = r.direcao === 'entrada' ? '+' : '-';
    const btn = ehTesoureiro ? '<button class="danger" data-del="' + r.id + '">Apagar</button>' : '';
    return '<tr><td>' + dataBR + '</td><td>' + FUNDO_NOME[r.fundo] + '</td><td>' + r.tipo + '</td><td>' + sinal + ' ' + BRL(r.valor) + '</td><td>' + btn + '</td></tr>';
  }).join('') || '<tr><td colspan="5">Nenhum lançamento.</td></tr>';
  document.querySelectorAll('[data-del]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!confirm('Apagar este lançamento?')) return;
      const { error: err } = await supabaseClient.from('lancamentos').delete().eq('id', b.dataset.del);
      if (err) msg('Não consegui apagar: ' + err.message);
      await carregarPainel(); await carregarHistorico();
    });
  });
}

$('btnEntrar').addEventListener('click', entrar);
$('btnSair').addEventListener('click', sair);
$('btnSalvar').addEventListener('click', salvar);
$('tabLancar').addEventListener('click', () => mostrarAba('Lancar'));
$('tabPainel').addEventListener('click', () => mostrarAba('Painel'));
$('tabHistorico').addEventListener('click', () => mostrarAba('Historico'));
$('direcao').addEventListener('change', atualizarTipos);
$('fundo').addEventListener('change', atualizarTipos);
$('mes').addEventListener('change', carregarPainel);
$('filtroFundo').addEventListener('change', carregarHistorico);
$('btnCopiar').addEventListener('click', async () => {
  await navigator.clipboard.writeText($('resumo').textContent);
  msg('Resumo copiado. Cole no WhatsApp.');
});
$('senha').addEventListener('keydown', (e) => { if (e.key === 'Enter') entrar(); });

// Se já estiver logado (sessão salva), entra direto.
if (initClient()) {
  supabaseClient.auth.getSession().then(async ({ data }) => { if (data.session) await aposLogin(); });
}
atualizarTipos();

import { DEFAULT_PLAN } from './data.js?v=2';
import { renderOne, applyTheme, esc, ICON_NAMES, KIND_LABELS, safeUrl, isVideoUrl } from './render.js?v=7';
import { firebaseConfig, PLAN_DOC, SDK } from './config.js?v=2';

const { initializeApp } = await import(SDK + 'firebase-app.js');
const A = await import(SDK + 'firebase-auth.js');
const F = await import(SDK + 'firebase-firestore.js');
const S = await import(SDK + 'firebase-storage.js');
const fb = initializeApp(firebaseConfig);
const auth = A.getAuth(fb), db = F.getFirestore(fb), storage = S.getStorage(fb);
const app = document.getElementById('app');
const toastEl = document.getElementById('toast'); let tt;
const toast = (m, ms = 3200) => { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(tt); if (ms) tt = setTimeout(() => toastEl.classList.remove('show'), ms); };
// aviso com botão "Desfazer" (não depende das janelas de confirmação do navegador, que alguns celulares bloqueiam)
const toastUndo = (m, undo) => {
  toastEl.textContent = m + ' ';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'tb'; b.textContent = 'Desfazer';
  b.addEventListener('click', () => { toastEl.classList.remove('show'); undo(); });
  toastEl.appendChild(b); toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), 8000);
};
const clone = o => JSON.parse(JSON.stringify(o));

// ---------- campos por tipo de página
const T = (k, label, hint) => ({ k, t: 'text', label, hint });
const TA = (k, label, hint) => ({ k, t: 'area', label, hint });
const IMG = (k, label) => ({ k, t: 'media', accept: 'image/*', label });
const VID = (k, label) => ({ k, t: 'media', accept: 'video/*', label: label || 'Vídeo da página (opcional)', video: true });
const ANY = (k, label) => ({ k, t: 'media', accept: 'image/*,video/*', label, any: true });
const GAL = { k: 'gallery', t: 'list', gallery: true, label: 'Galeria de fotos e vídeos', add: { url: '', caption: '' }, fields: [ANY('url', 'Foto ou vídeo'), T('caption', 'Legenda (opcional)')] };
const COLOR = (k, label, hint) => ({ k, t: 'color', label, hint });
const SEL = (k, label, opts) => ({ k, t: 'select', label, opts });
const ICONF = { k: 'icon', t: 'icon', label: 'Ícone' };
const HL = 'Use *asteriscos* para destacar palavras em azul. Ex.: Nossa história é construída *todos os dias.*';
const SCHEMA = {
  cover: [IMG('image', 'Imagem da capa (1080 × 1920)'), VID('video', 'Vídeo da capa (opcional, toca sem som em loop)'), T('title', 'Texto alternativo da capa', 'Usado por leitores de tela e quando não há imagem.')],
  story: [T('badge', 'Etiqueta (canto superior)'), T('eyebrow', 'Sobretítulo'), T('title', 'Título', HL), TA('text', 'Texto', 'Deixe uma linha em branco para separar parágrafos.'),
    IMG('image', 'Foto (opcional)'), T('imageCaption', 'Legenda da foto'), VID('video'),
    { k: 'items', t: 'list', label: 'Cards', add: { icon: 'star', title: 'Novo card', text: '' }, fields: [ICONF, T('title', 'Título'), TA('text', 'Texto')] },
    T('quote', 'Frase de destaque (caixa azul)'), GAL],
  stats: [T('badge', 'Etiqueta'), T('eyebrow', 'Sobretítulo'), T('title', 'Título', HL), TA('text', 'Texto'), VID('video'),
    { k: 'items', t: 'list', label: 'Indicadores (o 1º fica em destaque)', add: { icon: 'target', value: '0', label: 'Novo indicador', note: '' }, fields: [ICONF, T('value', 'Número'), T('label', 'Descrição'), T('note', 'Observação (opcional)')] },
    T('note', 'Aviso no rodapé (opcional)'), GAL],
  plan: [T('badge', 'Etiqueta'), T('title', 'Nome do plano'), { k: 'tier', t: 'select', label: 'Cor do cartão', opts: { sky: 'Azul', red: 'Vermelho', navy: 'Azul-marinho', orange: 'Laranja' } },
    { k: 'stars', t: 'select', label: 'Estrelas', opts: { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' } }, T('monthly', 'Investimento mensal'), T('annual', 'Investimento anual'), T('ctaLabel', 'Texto do botão do WhatsApp', 'Padrão: Contrate agora. O botão usa o telefone da página Contato.'), VID('video'),
    { k: 'items', t: 'list', label: 'Benefícios', add: { icon: 'check', title: 'Novo benefício', text: '' }, fields: [ICONF, T('title', 'Benefício'), TA('text', 'Descrição')] }, GAL],
  compare: [{ t: 'info', label: 'A tabela é montada sozinha a partir das páginas de Plano e de Benefício (campo "Disponível nos planos"). Para mudar o conteúdo dela, edite essas páginas.' },
    T('badge', 'Etiqueta'), T('title', 'Título', HL), TA('text', 'Texto de introdução (opcional)'), T('note', 'Observação abaixo da tabela (opcional)')],
  benefit: [T('badge', 'Etiqueta'), T('number', 'Numeração (ex.: Benefício 01)'), ICONF, T('subtitle', 'Subtítulo'), T('title', 'Título', HL), TA('text', 'Texto'),
    { k: 'plans', t: 'plans', label: 'Disponível nos planos', hint: 'Escreva o detalhe (ex.: 6 meses) ou "Incluso". Deixe vazio se o plano não tem.' },
    VID('video'), IMG('image', 'Foto ou arte (opcional)'), T('format', 'Formato (ex.: Stories 1080 × 1920)'), GAL],
  contact: [T('badge', 'Etiqueta'), T('title', 'Título', HL), TA('text', 'Texto'), T('name', 'Nome'), T('role', 'Cargo'), T('phone', 'Telefone / WhatsApp'), T('email', 'E-mail'), IMG('photo', 'Foto da pessoa (opcional)'), VID('video'), GAL],
  closing: [T('title', 'Título'), T('subtitle', 'Subtítulo', HL), TA('text', 'Agradecimento'), VID('video'), GAL,
    { t: 'head', label: 'Fundo da página' },
    SEL('hideText', 'Textos e logo', { '': 'Mostrar', '1': 'Ocultar (mostrar só a imagem de fundo, inteira, sem cortar)' }),
    COLOR('bgColor', 'Cor de fundo', 'Sem cor escolhida, o fundo é o degradê amarelo-laranja.'),
    ANY('bg', 'Imagem ou vídeo de fundo (cobre a página inteira)'),
    SEL('shade', 'Escurecer a imagem de fundo', { '': 'Não', '0.25': 'Um pouco', '0.45': 'Médio', '0.65': 'Bastante' }),
    SEL('tone', 'Cor dos textos', { '': 'Escuro (azul-marinho)', light: 'Claro (branco)' }),
    SEL('foot', 'Faixa azul do rodapé', { '': 'Mostrar', hide: 'Esconder' })],
};
const NEW = {
  story: { badge: 'Nova seção', eyebrow: '', title: 'Novo *título*', text: 'Escreva o texto aqui.', image: '', imageCaption: '', video: '', items: [], quote: '' },
  stats: { badge: 'Números', eyebrow: '', title: 'Nossos *números*', text: '', video: '', items: [{ icon: 'target', value: '0', label: 'Indicador', note: '' }], note: '' },
  plan: { badge: 'Planos 2027', title: 'Novo plano', tier: 'sky', stars: 1, monthly: 'R$ 0,00', annual: 'R$ 0,00', video: '', items: [] },
  compare: { badge: 'Planos 2027', title: 'Compare os *planos*', text: 'Veja o que cada plano inclui.', note: '' },
  benefit: { badge: 'Portfólio de benefícios', number: 'Benefício', icon: 'star', subtitle: '', title: 'Novo benefício', text: '', plans: { essencial: '', premium: '', master: '' }, format: '', image: '', video: '' },
  contact: { badge: 'Contato', title: 'Fale com a gente', text: '', name: '', role: '', phone: '', email: '', photo: '', video: '' },
  closing: { title: 'Obrigado', subtitle: '', text: '', video: '' },
  cover: { image: '', video: '', title: 'Capa' },
};

let plan = null, sel = 0, dirty = false, fromDefault = false, user = null, askDel = -1;
// versão que estava no servidor quando o editor abriu (para não salvar por cima de algo mais novo)
let loadedStamp = null, restoredFrom = '', conflict = null, versions = null, backups = null;
// vários planos: cada um é um documento em "planos/<id>"; "principal" é o plano Geral (endereço sem código)
const COL = PLAN_DOC[0], MAIN = PLAN_DOC[1];
let curId = MAIN, plansList = null, dupOpen = false;
try { const s = localStorage.getItem('planoAtual'); if (s && /^[a-z0-9]{6,40}$/.test(s)) curId = s; } catch (e) {}
const pref = id => F.doc(db, COL, id);
const planName = (id, d) => (d && d.nome) || (id === MAIN ? 'Geral' : 'Sem nome');
const siteBase = () => location.href.replace(/[?#].*$/, '').replace(/editor\.html$/, '');
const planLink = id => siteBase() + (id === MAIN ? '' : '?p=' + id);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const setDirty = v => { dirty = v; document.querySelector('.ed-top')?.classList.toggle('dirty', v); const b = document.getElementById('save'); if (b) b.textContent = v ? 'Salvar alterações' : 'Salvo'; };
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
const pageName = p => (p.kind === 'cover' ? 'Capa' : (p.kind === 'plan' ? 'Plano ' : '') + String(p.title || p.badge || 'Sem título').replace(/\*/g, ''));

// ---------- login
function loginView(msg = '') {
  app.innerHTML = '<form class="login" id="lf"><h1>Editor do plano<br><span style="color:var(--sky)">Manaíra 2027</span></h1>' +
    '<div class="f"><label for="em">E-mail</label><input type="email" id="em" autocomplete="username" required></div>' +
    '<div class="f"><label for="pw">Senha</label><input type="password" id="pw" autocomplete="current-password" required></div>' +
    '<p class="msg" id="msg">' + esc(msg) + '</p><button class="b y" style="width:100%">Entrar</button>' +
    '<p class="hint" style="margin-top:14px;text-align:center"><a href="./">Ver o site público</a></p></form>';
  document.getElementById('lf').addEventListener('submit', async e => {
    e.preventDefault(); const m = document.getElementById('msg'); m.textContent = 'Entrando…';
    try { await A.signInWithEmailAndPassword(auth, document.getElementById('em').value.trim(), document.getElementById('pw').value); }
    catch (err) { m.textContent = 'E-mail ou senha incorretos.'; }
  });
}

async function loadPlan() {
  try {
    const snap = await F.getDoc(pref(curId));
    if (snap.exists() && Array.isArray(snap.data().pages)) { fromDefault = false; loadedStamp = snap.data().updatedAt || null; return snap.data(); }
    if (curId !== MAIN) { toast('Esse plano não foi encontrado. Abrindo o plano Geral.', 6000); curId = MAIN; try { localStorage.setItem('planoAtual', MAIN); } catch (e) {} return loadPlan(); }
  } catch (e) { toast('Não consegui ler o banco de dados. Confira as regras do Firestore.', 6000); }
  fromDefault = true; return clone(DEFAULT_PLAN);
}

// ---------- interface principal
function shell() {
  app.innerHTML =
    '<header class="ed-top"><span class="t"><b>Editor</b> · Plano Anual 2027 <span class="pn" id="pn"></span></span><span class="dot" title="Alterações não salvas"></span>' +
    '<button class="b y" id="save">Salvo</button><a class="b g" id="ver" href="./" target="_blank" rel="noopener">Ver site</a><button class="b g" id="out">Sair</button></header>' +
    '<div class="layout"><div id="left"></div><aside class="pv"><h3>Pré-visualização no celular</h3><div class="phone"><div class="screen"><main id="pv"></main></div></div></aside></div>';
  document.getElementById('save').addEventListener('click', () => save(false));
  document.getElementById('out').addEventListener('click', async () => { if (dirty && !confirm('Sair sem salvar as alterações?')) return; dirty = false; await A.signOut(auth); });
  drawLeft(); drawPreview(); setDirty(fromDefault);
}

function drawLeft() {
  drawLeftInner(); markPasteTarget();
  const pn = document.getElementById('pn'); if (pn) pn.textContent = '— ' + planName(curId, plan);
  const ver = document.getElementById('ver'); if (ver) ver.href = planLink(curId);
}
function plansBox() {
  const list = plansList || [{ id: curId, nome: planName(curId, plan) }];
  return '<section class="box plans"><h2>Plano que estou editando</h2>' +
    '<div class="row"><select id="planSel" aria-label="Plano que estou editando">' + list.map(x => '<option value="' + esc(x.id) + '"' + (x.id === curId ? ' selected' : '') + '>' + esc(x.nome) + '</option>').join('') + '</select>' +
    '<button class="b s" data-a="dupOpen">Duplicar este plano</button></div>' +
    (dupOpen ? '<div class="dup"><label for="dupName">Nome da cópia (só aparece aqui no editor)</label><div class="row"><input type="text" id="dupName" placeholder="Ex.: Santa Clara"><button class="b s y" data-a="dupGo">Criar cópia</button><button class="b s" data-a="dupNo">Cancelar</button></div>' +
      '<small>A cópia leva tudo deste plano (textos, valores, fotos e vídeos). Depois é só trocar as fotos e vídeos nela; este plano não muda.</small></div>' : '') +
    '<div class="f" style="margin:14px 0 0"><span class="lab">Link deste plano</span><div class="row"><input type="text" readonly value="' + esc(planLink(curId)) + '" aria-label="Link deste plano"><button class="b s" data-a="copyLink">Copiar link</button></div>' +
    (curId === MAIN ? '<small>Este é o endereço principal do site.</small>' : '<small>Link exclusivo: só quem tiver este link vê este plano. Não envie para outro fornecedor.</small>') + '</div>' +
    '<div data-root="plan">' + field(T('nome', 'Nome do plano (só aparece aqui no editor)'), plan, '') + '</div></section>';
}
async function loadPlansList() {
  try {
    const q = F.query(F.collection(db, COL), F.where('tipo', '==', 'plano'));
    const found = (await F.getDocs(q)).docs.map(d => ({ id: d.id, nome: planName(d.id, d.data()) }));
    if (!found.some(x => x.id === MAIN)) found.unshift({ id: MAIN, nome: 'Geral' });
    if (!found.some(x => x.id === curId)) found.push({ id: curId, nome: planName(curId, plan) });
    plansList = found.sort((a, b) => a.id === MAIN ? -1 : b.id === MAIN ? 1 : a.nome.localeCompare(b.nome));
  } catch (e) { plansList = [{ id: MAIN, nome: 'Geral' }].concat(curId === MAIN ? [] : [{ id: curId, nome: planName(curId, plan) }]); }
  const y = scrollY; drawLeft(); scrollTo(0, y);
}
async function switchPlan(id) {
  if (id === curId) return;
  if (dirty) { toast('Você tem alterações não salvas. Salve (ou saia sem salvar) antes de trocar de plano.', 7000); const s = document.getElementById('planSel'); if (s) s.value = curId; return; }
  curId = id; try { localStorage.setItem('planoAtual', id); } catch (e) {}
  loadedStamp = null; restoredFrom = ''; conflict = null; dupOpen = false; versions = null; backups = null;
  plan = await loadPlan(); sel = 0; setDirty(false); applyTheme(plan.theme); drawLeft(); drawPreview(); scrollTo(0, 0); loadLists();
  toast('Editando o plano "' + planName(curId, plan) + '".');
}
async function duplicatePlan(nome) {
  nome = String(nome || '').trim();
  if (!nome) { toast('Escreva um nome para a cópia.'); return; }
  if (dirty) { toast('Salve as alterações deste plano antes de duplicar.', 6000); return; }
  const id = newId(), copy = clone(plan);
  delete copy.savedAt; delete copy.historyOf;
  copy.nome = nome; copy.tipo = 'plano'; copy.copiedFrom = curId; copy.updatedAt = new Date().toISOString();
  try { await F.setDoc(pref(id), copy); }
  catch (e) { toast('Não consegui criar a cópia: ' + (e.code === 'permission-denied' ? 'sem permissão.' : 'tente de novo.'), 7000); return; }
  dupOpen = false; plansList = null;
  await switchPlan(id); loadPlansList();
  toast('Cópia "' + nome + '" criada. Agora troque as fotos e vídeos e salve.', 7000);
}
function drawLeftInner() {
  const L = document.getElementById('left');
  const p = plan.pages[sel];
  L.innerHTML =
    plansBox() +
    (conflict ? '<div class="warn bad" role="alert"><b>Atenção:</b> uma versão mais nova foi salva em ' + esc(fmtStamp(conflict)) + ', depois que você abriu o editor. Se salvar agora, ela será substituída pelo que está aqui.' +
      '<div class="row" style="margin-top:10px"><button class="b s" data-a="reloadNew">Abrir a versão mais nova</button><button class="b s r" data-a="forceSave">Salvar mesmo assim</button></div></div>' : '') +
    (restoredFrom ? '<div class="warn ok" role="status">Você carregou: <b>' + esc(restoredFrom) + '</b>. Confira na pré-visualização e clique em <b>Salvar alterações</b> para publicar. Para desistir, clique em Sair sem salvar.</div>' : '') +
    (fromDefault ? '<div class="warn">Este é o conteúdo inicial do plano. Clique em <b>Salvar</b> para publicá-lo no site.</div>' : '') +
    '<section class="box"><h2>Páginas</h2><ul class="pages">' + plan.pages.map((q, i) =>
      '<li class="' + (i === sel ? 'sel ' : '') + (q.visible === false ? 'hid' : '') + '"><button class="nm" data-a="sel" data-i="' + i + '"><span>' + String(i + 1).padStart(2, '0') + '</span>' + esc(pageName(q)) + ' <small>· ' + esc(KIND_LABELS[q.kind] || q.kind) + '</small></button>' +
      '<button class="ico" data-a="up" data-i="' + i + '" aria-label="Subir">↑</button><button class="ico" data-a="down" data-i="' + i + '" aria-label="Descer">↓</button>' +
      '<button class="ico del" data-a="askdel" data-i="' + i + '" aria-label="Excluir a página ' + esc(pageName(q)) + '" title="Excluir página"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></li>' +
      (askDel === i ? '<li class="ask" role="alert"><span>Excluir a página <b>' + esc(pageName(q)) + '</b>?</span><button class="b s r" data-a="del" data-i="' + i + '">Excluir</button><button class="b s" data-a="nodel">Cancelar</button></li>' : '')).join('') + '</ul>' +
    '<div class="row" style="margin-top:12px"><select id="newKind" aria-label="Tipo da nova página">' + Object.entries(KIND_LABELS).map(([k, v]) => '<option value="' + k + '">' + esc(v) + '</option>').join('') + '</select><button class="b s" data-a="add">+ Nova página</button></div></section>' +
    '<section class="box"><h2>' + esc(pageName(p)) + '</h2><div class="row" style="margin-bottom:16px">' +
      '<button class="b s" data-a="vis">' + (p.visible === false ? 'Mostrar no site' : 'Ocultar do site') + '</button><button class="b s" data-a="dup">Duplicar</button><button class="b s r" data-a="askdel" data-i="' + sel + '">Excluir página</button></div>' +
      '<div id="form">' + (SCHEMA[p.kind] || []).map(f => field(f, p, '')).join('') + '</div></section>' +
    '<section class="box"><h2>Identidade</h2><div data-root="plan">' + field(IMG('logo', 'Logo (PNG com fundo transparente)'), plan.brand || (plan.brand = {}), 'brand.') +
      field(SEL('waFloat', 'Botão flutuante do WhatsApp (canto da tela)', { '': 'Mostrar', hide: 'Esconder' }), plan.brand, 'brand.') + '</div></section>' +
    versionsBox() +
    '<section class="box"><h2>Cores do plano</h2><div class="colors">' +
      [['navy', 'Azul-marinho'], ['sky', 'Azul'], ['red', 'Vermelho'], ['yellow', 'Amarelo'], ['orange', 'Laranja']].map(([k, n]) =>
        '<label><input type="color" data-theme="' + k + '" value="' + esc((plan.theme || {})[k] || '#000000') + '">' + n + '</label>').join('') +
    '</div><div class="row" style="margin-top:12px"><button class="b s" data-a="resetColors">Voltar às cores originais</button></div></section>';
}

function field(f, obj, base) {
  const path = base + f.k, v = obj[f.k];
  const id = 'f-' + path.replace(/\W/g, '-');
  const hint = f.hint ? '<small>' + esc(f.hint) + '</small>' : '';
  if (f.t === 'text') return '<div class="f"><label for="' + id + '">' + esc(f.label) + '</label><input type="text" id="' + id + '" data-p="' + path + '" value="' + esc(v) + '">' + hint + '</div>';
  if (f.t === 'area') return '<div class="f"><label for="' + id + '">' + esc(f.label) + '</label><textarea id="' + id + '" data-p="' + path + '">' + esc(v) + '</textarea>' + hint + '</div>';
  if (f.t === 'select') return '<div class="f"><label for="' + id + '">' + esc(f.label) + '</label><select id="' + id + '" data-p="' + path + '">' + Object.entries(f.opts).map(([k, n]) => '<option value="' + esc(k) + '"' + (String(v) === k ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div>';
  if (f.t === 'info') return '<div class="warn">' + esc(f.label) + '</div>';
  if (f.t === 'head') return '<h3 class="fh">' + esc(f.label) + '</h3>';
  if (f.t === 'color') { const ok = /^#[0-9a-fA-F]{6}$/.test(v || ''); return '<div class="f"><label for="' + id + '">' + esc(f.label) + '</label><div class="row"><input type="color" id="' + id + '" data-p="' + path + '" value="' + (ok ? esc(v) : '#FFED2E') + '"><span>' + (ok ? esc(v) : 'Degradê padrão') + '</span>' + (ok ? '<button class="b s" data-a="clearMedia" data-p="' + path + '">Voltar ao degradê</button>' : '') + '</div>' + hint + '</div>'; }
  if (f.t === 'icon') return '<div class="f"><label for="' + id + '">' + esc(f.label) + '</label><select id="' + id + '" data-p="' + path + '">' + Object.entries(ICON_NAMES).map(([k, n]) => '<option value="' + k + '"' + (v === k ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div>';
  if (f.t === 'plans') { const pl = v || {}; return '<div class="f"><span class="lab">' + esc(f.label) + '</span>' + hint + '<div class="colors">' +
    [['essencial', 'Essencial'], ['premium', 'Premium'], ['master', 'Master']].map(([k, n]) => '<div class="f"><label for="' + id + k + '">' + n + '</label><input type="text" id="' + id + k + '" data-p="' + path + '.' + k + '" value="' + esc(pl[k]) + '" placeholder="não incluso"></div>').join('') + '</div></div>'; }
  if (f.t === 'media') {
    const u = safeUrl(v);
    const vid = f.video || (f.any && isVideoUrl(u));
    const prev = !u ? '<small>Nenhum arquivo.</small>' : (vid ? (/youtu/.test(u) ? '<small>YouTube: ' + esc(u) + '</small>' : '<video class="thumb" src="' + esc(u) + '" controls playsinline preload="metadata"></video>') : '<img class="thumb" src="' + esc(u) + '" alt="">');
    return '<div class="f"><span class="lab">' + esc(f.label) + '</span><div class="mf" data-drop="' + path + '" data-accept="' + f.accept + '">' + prev +
      '<small class="drophint">Arraste ' + (f.any ? 'uma foto ou um vídeo' : f.video ? 'um vídeo' : 'uma imagem') + ' para cá ou use o botão abaixo.' + (f.video ? '' : ' Para colar um print: clique aqui e aperte Ctrl+V.') + '</small>' +
      '<div class="bar2" hidden><i></i></div><div class="row">' +
      '<label class="b s" style="cursor:pointer">Enviar arquivo<input type="file" hidden accept="' + f.accept + '" data-up="' + path + '"></label>' +
      (u ? '<button class="b s r" data-a="clearMedia" data-p="' + path + '">Remover</button>' : '') + '</div>' +
      '<input type="text" data-p="' + path + '" value="' + esc(v) + '" placeholder="' + (f.video || f.any ? 'ou cole um link https (YouTube, .mp4 ou imagem)' : 'ou cole um link https da imagem') + '" aria-label="Link do arquivo"></div></div>';
  }
  if (f.t === 'list') {
    const arr = Array.isArray(v) ? v : [];
    return '<div class="f' + (f.gallery ? ' gal" data-gallery="' + path : '') + '"><span class="lab">' + esc(f.label) + ' (' + arr.length + ')</span>' +
      (f.gallery ? '<small>Adicione quantas fotos e vídeos quiser. Eles aparecem nesta ordem, um embaixo do outro. Para adicionar vários de uma vez, arraste todos juntos para qualquer lugar desta página do editor. Para colar um print, aperte Ctrl+V (sem clicar em nenhum campo de foto).</small>' : '') + arr.map((it, j) =>
      '<div class="item"><div class="hd"><strong>' + (j + 1) + '. ' + esc(String(it.title || it.label || it.caption || (f.gallery ? (isVideoUrl(it.url || '') ? 'Vídeo' : it.url ? 'Foto' : 'Vazio') : '')).replace(/\*/g, '')) + '</strong>' +
      '<button class="ico" data-a="iup" data-p="' + path + '" data-j="' + j + '" aria-label="Subir">↑</button><button class="ico" data-a="idown" data-p="' + path + '" data-j="' + j + '" aria-label="Descer">↓</button><button class="ico" data-a="idel" data-p="' + path + '" data-j="' + j + '" aria-label="Remover">✕</button></div>' +
      f.fields.map(sf => field(sf, it, path + '.' + j + '.')).join('') + '</div>').join('') +
      '<div class="bar2" hidden><i></i></div><div class="row">' +
      (f.gallery ? '<label class="b s" style="cursor:pointer">+ Enviar fotos/vídeos<input type="file" hidden multiple accept="image/*,video/*" data-many="' + path + '"></label>' : '') +
      '<button class="b s" data-a="iadd" data-p="' + path + '" data-k="' + f.k + '">' + (f.gallery ? '+ Adicionar por link' : '+ Adicionar') + '</button></div></div>';
  }
  return '';
}

const getAt = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setAt(o, path, val) { const ks = path.split('.'); let a = o; ks.slice(0, -1).forEach(k => { if (a[k] == null) a[k] = {}; a = a[k]; }); a[ks[ks.length - 1]] = val; }

let pvT;
function drawPreview() {
  clearTimeout(pvT);
  pvT = setTimeout(() => {
    const pv = document.getElementById('pv'); if (!pv) return;
    applyTheme(plan.theme, pv);
    pv.innerHTML = renderOne(plan.pages[sel], plan);
  }, 120);
}

// ---------- eventos
app.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.theme) { plan.theme = plan.theme || {}; plan.theme[t.dataset.theme] = t.value; setDirty(true); drawPreview(); return; }
  if (!t.dataset.p) return;
  let val = t.value; if (t.dataset.p === 'stars') val = +val;
  setAt(t.closest('[data-root]') ? plan : plan.pages[sel], t.dataset.p, val); setDirty(true); drawPreview();
});
app.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'planSel') { switchPlan(t.value); return; }
  if (t.dataset.many && t.files && t.files.length) uploadMany(Array.from(t.files), t.dataset.many, t.closest('.gal'));
  else if (t.dataset.up && t.files && t.files[0]) upload(t.files[0], t.dataset.up, t.closest('.mf'), !!t.closest('[data-root]'));
  else if (t.dataset.p && (/(^|\.)(title|label|nome)$/.test(t.dataset.p) || t.type === 'color')) { const y = scrollY; drawLeft(); scrollTo(0, y); }
});
app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, i = +b.dataset.i, P = plan.pages;
  if (!['askdel', 'del', 'nodel'].includes(a)) askDel = -1;
  const y = scrollY; let redraw = true;
  if (a === 'sel') sel = i;
  else if (a === 'up' && i > 0) { [P[i - 1], P[i]] = [P[i], P[i - 1]]; sel = i - 1; setDirty(true); }
  else if (a === 'down' && i < P.length - 1) { [P[i + 1], P[i]] = [P[i], P[i + 1]]; sel = i + 1; setDirty(true); }
  else if (a === 'add') { const k = document.getElementById('newKind').value; P.splice(sel + 1, 0, { id: k + '-' + Date.now().toString(36), kind: k, visible: true, ...clone(NEW[k]) }); sel++; setDirty(true); }
  else if (a === 'dup') { const c = clone(P[sel]); c.id = c.kind + '-' + Date.now().toString(36); P.splice(sel + 1, 0, c); sel++; setDirty(true); }
  else if (a === 'askdel') { askDel = i; if (b.closest('#form') || b.closest('.box h2 + .row')) { drawLeft(); document.querySelector('.pages li.ask')?.scrollIntoView({ block: 'center' }); return; } }
  else if (a === 'nodel') askDel = -1;
  else if (a === 'del') {
    askDel = -1;
    if (P.length < 2) { toast('O plano precisa ter pelo menos uma página.'); }
    else {
      const [gone] = P.splice(i, 1), wasSel = sel;
      if (sel > i || sel >= P.length) sel = Math.max(0, sel - 1);
      setDirty(true);
      toastUndo('Página "' + pageName(gone) + '" excluída. Clique em "Salvar alterações" para confirmar.', () => { P.splice(i, 0, gone); sel = wasSel; setDirty(true); const y = scrollY; drawLeft(); drawPreview(); scrollTo(0, y); });
    }
  }
  else if (a === 'vis') { P[sel].visible = P[sel].visible === false; setDirty(true); }
  else if (a === 'clearMedia') { setAt(b.closest('[data-root]') ? plan : P[sel], b.dataset.p, ''); setDirty(true); }
  else if (a === 'dupOpen') { dupOpen = true; drawLeft(); scrollTo(0, y); document.getElementById('dupName')?.focus(); return; }
  else if (a === 'dupNo') { dupOpen = false; }
  else if (a === 'dupGo') { duplicatePlan(document.getElementById('dupName').value); return; }
  else if (a === 'copyLink') { const l = planLink(curId); (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => toast('Link copiado: ' + l, 6000), () => toast('Copie o link: ' + l, 9000)); return; }
  else if (a === 'loadBk') { if (dirty && !restoredFrom && !fromDefault) toast('Atenção: as alterações não salvas foram trocadas pelo backup.', 6000); loadBackup(b.dataset.k); return; }
  else if (a === 'loadVer') { loadVersion(b.dataset.k); return; }
  else if (a === 'forceSave') { save(true); return; }
  else if (a === 'reloadNew') { reloadNewest(); return; }
  else if (a === 'resetColors') { plan.theme = clone(DEFAULT_PLAN.theme); setDirty(true); }
  else if (a.startsWith('i')) {
    const arr = getAt(P[sel], b.dataset.p) || []; const j = +b.dataset.j;
    if (a === 'iadd') { const f = (SCHEMA[P[sel].kind] || []).find(x => x.k === b.dataset.k); arr.push(clone(f ? f.add : {})); setAt(P[sel], b.dataset.p, arr); }
    else if (a === 'iup' && j > 0) [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]];
    else if (a === 'idown' && j < arr.length - 1) [arr[j + 1], arr[j]] = [arr[j], arr[j + 1]];
    else if (a === 'idel') { const [gone] = arr.splice(j, 1), pg = P[sel], pth = b.dataset.p; toastUndo('Item removido.', () => { const ar = getAt(pg, pth) || []; ar.splice(j, 0, gone); setAt(pg, pth, ar); setDirty(true); if (P[sel] === pg) { const y = scrollY; drawLeft(); drawPreview(); scrollTo(0, y); } }); }
    setDirty(true);
  } else redraw = false;
  if (redraw) { drawLeft(); drawPreview(); if (a !== 'sel') scrollTo(0, y); else document.getElementById('form').closest('.box').scrollIntoView({ block: 'start' }); }
});

// ---------- arrastar e soltar arquivos
const okType = (file, accept) => accept.split(',').some(a => file.type.startsWith(a.replace('*', '')));
const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
// quantos arquivos estão sendo arrastados (durante o arrasto o navegador só informa a quantidade)
const fileCount = e => Array.from((e.dataTransfer && e.dataTransfer.items) || []).filter(i => i.kind === 'file').length;
// onde o arquivo vai cair: com vários arquivos, sempre na galeria da página
function dropBox(e) {
  const t = e.target.closest ? e.target : e.target.parentElement; if (!t) return null;
  if (fileCount(e) > 1 || (e.type === 'drop' && e.dataTransfer.files.length > 1)) {
    if (!t.closest('#form')) return null;
    return t.closest('.gal[data-gallery]') || document.querySelector('#form .gal[data-gallery]') || t.closest('.mf[data-drop]');
  }
  return t.closest('.mf[data-drop]') || t.closest('.gal[data-gallery]');
}
const clearOver = keep => document.querySelectorAll('.over').forEach(b => { if (b !== keep) b.classList.remove('over'); });
addEventListener('dragover', e => {
  if (!hasFiles(e)) return;
  e.preventDefault(); // evita que o navegador abra o arquivo ao soltar fora da caixa
  const box = dropBox(e);
  e.dataTransfer.dropEffect = box ? 'copy' : 'none';
  clearOver(box);
  if (box) box.classList.add('over');
});
addEventListener('dragleave', e => { if (!e.relatedTarget) clearOver(); });
addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  clearOver();
  const box = dropBox(e); if (!box) return;
  const files = Array.from(e.dataTransfer.files); if (!files.length) return;
  if (box.dataset.gallery) { uploadMany(files, box.dataset.gallery, box); return; }
  // vários arquivos num campo de 1 arquivo só (ex.: capa, que não tem galeria)
  const file = files[0];
  if (!okType(file, box.dataset.accept)) { const a = box.dataset.accept; toast(a.includes(',') ? 'Este campo aceita foto ou vídeo.' : a.startsWith('video') ? 'Este campo aceita apenas vídeo.' : 'Este campo aceita apenas imagem.', 5000); return; }
  upload(file, box.dataset.drop, box, !!box.closest('[data-root]'), null, files.length > 1 ? ' (Este campo aceita só 1 arquivo: enviei apenas "' + file.name + '".)' : '');
});

// ---------- colar imagem (Ctrl+V / Cmd+V)
// destino: o último campo de foto clicado; se nenhum, a galeria da página
let pasteTarget = null; // { path, root, page }
function markPasteTarget() {
  document.querySelectorAll('.mf.pick').forEach(b => b.classList.remove('pick'));
  if (!pasteTarget || (!pasteTarget.root && pasteTarget.page !== plan.pages[sel])) { pasteTarget = null; return; }
  const sc = pasteTarget.root ? '[data-root] ' : '#form ';
  const box = document.querySelector(sc + '.mf[data-drop="' + pasteTarget.path + '"]');
  if (box) box.classList.add('pick'); else pasteTarget = null;
}
app.addEventListener('pointerdown', e => {
  const box = e.target.closest('.mf[data-drop]');
  if (box && box.dataset.accept.includes('image')) pasteTarget = { path: box.dataset.drop, root: !!box.closest('[data-root]'), page: plan.pages[sel] };
  else if (!e.target.closest('.mf')) pasteTarget = null;
  markPasteTarget();
});
addEventListener('paste', e => {
  if (!plan || !document.getElementById('form')) return;
  const files = Array.from((e.clipboardData && e.clipboardData.files) || []).filter(f => okType(f, 'image/*,video/*'));
  if (!files.length) return; // texto comum: cola normalmente
  e.preventDefault();
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
  const named = files.map((f, i) => new File([f], 'print-' + stamp + (files.length > 1 ? '-' + (i + 1) : '') + '.' + ((f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')), { type: f.type }));
  const t = pasteTarget && (pasteTarget.root || pasteTarget.page === plan.pages[sel]) ? pasteTarget : null;
  if (t && named.length === 1) {
    const sc = t.root ? '[data-root] ' : '#form ';
    const box = document.querySelector(sc + '.mf[data-drop="' + t.path + '"]');
    if (box && okType(named[0], box.dataset.accept)) { upload(named[0], t.path, box, t.root); return; }
  }
  const gal = document.querySelector('#form .gal[data-gallery]');
  if (gal) { uploadMany(named, gal.dataset.gallery, gal); return; }
  toast('Esta página não tem galeria. Clique primeiro no campo da foto e depois cole (Ctrl+V).', 6000);
});

function upload(file, path, box, rootLevel, onDone, note = '') {
  const target = rootLevel ? plan : plan.pages[sel];
  const isV = file.type.startsWith('video/'), isI = file.type.startsWith('image/');
  if (!isV && !isI) { toast('Escolha uma imagem ou um vídeo.'); return; }
  if (file.size > 300 * 1024 * 1024) { toast('Arquivo acima de 300 MB. Comprima antes de enviar.', 6000); return; }
  if (isV && file.size > 80 * 1024 * 1024) toast('Vídeo grande: pode demorar e pesar no celular de quem assiste. Ideal: até 50 MB.', 6000);
  const bar = box && box.querySelector('.bar2'), fill = bar && bar.querySelector('i');
  if (bar) bar.hidden = false;
  const name = Date.now() + '-' + file.name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-60);
  const task = S.uploadBytesResumable(S.ref(storage, 'midias/' + name), file, { contentType: file.type, cacheControl: 'public,max-age=31536000' });
  task.on('state_changed', s => { if (fill) fill.style.width = (s.bytesTransferred / s.totalBytes * 100).toFixed(0) + '%'; toast('Enviando… ' + (s.bytesTransferred / s.totalBytes * 100).toFixed(0) + '%', 0); },
    () => { toast('Falha no envio. Confira se o Storage está ativado e as regras publicadas.', 7000); if (bar) bar.hidden = true; },
    async () => {
      const url = await S.getDownloadURL(task.snapshot.ref);
      if (onDone) onDone(url); else setAt(target, path, url);
      setDirty(true);
      const y = scrollY; drawLeft(); drawPreview(); scrollTo(0, y);
      if (!onDone) toast('Arquivo enviado. Clique em "Salvar alterações" para publicar.' + note, note ? 8000 : 5000);
    });
  return task;
}

// envia vários arquivos para a galeria, um de cada vez
async function uploadMany(files, path, box) {
  const ok = files.filter(f => okType(f, 'image/*,video/*'));
  if (!ok.length) { toast('Escolha fotos ou vídeos.'); return; }
  const page = plan.pages[sel];
  let n = 0;
  for (const file of ok) {
    const task = upload(file, path, box && box.isConnected ? box : document.querySelector('.gal[data-gallery="' + path + '"]'), false, url => {
      const arr = getAt(page, path) || []; arr.push({ url, caption: '' }); setAt(page, path, arr);
    });
    if (!task) continue;
    try { await task; n++; } catch (e) { /* aviso já mostrado */ }
  }
  if (n) toast((n === 1 ? '1 arquivo enviado' : n + ' arquivos enviados') + ' para a galeria. Clique em "Salvar alterações" para publicar.', 5000);
}

const fmtStamp = iso => { const d = new Date(iso); return isNaN(d) ? String(iso) : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };

// ---------- backups e versões anteriores
function versionsBox() {
  const row = (label, a, key) => '<li><span>' + esc(label) + '</span><button class="b s" data-a="' + a + '" data-k="' + esc(key) + '">Carregar</button></li>';
  const vs = versions === null ? '<p class="hint">Carregando…</p>' : !versions.length ? '<p class="hint">Ainda não há versões guardadas. A partir de agora, cada vez que você salvar, a versão anterior fica guardada aqui.</p>'
    : '<ul class="vers">' + versions.map(v => row('Salva em ' + fmtStamp(v.savedAt), 'loadVer', v.id)).join('') + '</ul>';
  const bs = backups === null ? '<p class="hint">Carregando…</p>' : curId !== MAIN ? '<p class="hint">Os backups em arquivo são do plano Geral. Para este plano, use as versões salvas acima.</p>' : !backups.length ? '<p class="hint">Nenhum backup encontrado.</p>'
    : '<ul class="vers">' + backups.map(b => row(b.nome, 'loadBk', b.pasta)).join('') + '</ul>';
  return '<section class="box" id="versoes"><h2>Backups e versões anteriores</h2>' +
    '<p class="hint">Carregar não muda o site: o conteúdo abre aqui no editor para você conferir. Só vale depois de clicar em <b>Salvar alterações</b>.</p>' +
    '<h3 class="fh" style="border:0;margin-top:6px;padding-top:0">Versões salvas pelo editor</h3>' + vs +
    '<h3 class="fh">Backups</h3>' + bs + '</section>';
}
async function loadLists() {
  try {
    // histórico de cada plano: documentos "v-<id do plano>-<data>" (os antigos do Geral são "v-<data>")
    const range = async (from, to) => (await F.getDocs(F.query(F.collection(db, COL), F.where(F.documentId(), '>=', from), F.where(F.documentId(), '<', to), F.orderBy(F.documentId(), 'desc'), F.limit(20)))).docs;
    let docs = await range('v-' + curId + '-', 'v-' + curId + '-~');
    if (curId === MAIN) docs = docs.concat(await range('v-0', 'v-:'));
    versions = docs.map(d => ({ id: d.id, savedAt: d.data().savedAt })).filter(v => v.savedAt).sort((a, b) => a.savedAt < b.savedAt ? 1 : -1).slice(0, 20);
  } catch (e) { versions = []; }
  if (curId !== MAIN) backups = [];
  else try { const r = await fetch('backup/index.json', { cache: 'no-store' }); backups = r.ok ? await r.json() : []; } catch (e) { backups = []; }
  const box = document.getElementById('versoes'); if (box) box.outerHTML = versionsBox();
}
function useLoaded(data, label) {
  if (!data || !Array.isArray(data.pages)) { toast('Não consegui abrir esse conteúdo.', 6000); return; }
  const keepName = plan && plan.nome;
  plan = clone(data); delete plan.savedAt; delete plan.historyOf; if (keepName) plan.nome = keepName;
  sel = 0; askDel = -1; restoredFrom = label; fromDefault = false; setDirty(true);
  applyTheme(plan.theme); drawLeft(); drawPreview(); scrollTo(0, 0);
  toast('Conteúdo carregado. Confira e clique em "Salvar alterações" para publicar.', 6000);
}
async function loadVersion(id) {
  try { const s = await F.getDoc(pref(id)); useLoaded(s.data(), 'versão salva em ' + fmtStamp(s.data().savedAt)); }
  catch (e) { toast('Não consegui abrir essa versão.', 6000); }
}
async function loadBackup(pasta) {
  try {
    const r = await fetch('backup/' + encodeURIComponent(pasta) + '/plano.json', { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    useLoaded(await r.json(), ((backups || []).find(b => b.pasta === pasta) || {}).nome || 'backup ' + pasta);
  } catch (e) { toast('Não consegui abrir esse backup.', 6000); }
}
async function reloadNewest() {
  conflict = null; restoredFrom = ''; plan = await loadPlan(); sel = 0; setDirty(false);
  applyTheme(plan.theme); drawLeft(); drawPreview(); scrollTo(0, 0); toast('Abri a versão mais nova.');
}

async function save(force = false) {
  const b = document.getElementById('save'); b.disabled = true; b.textContent = 'Salvando…';
  try {
    const ref = pref(curId);
    const cur = await F.getDoc(ref);
    const curData = cur.exists() ? cur.data() : null, curStamp = curData && curData.updatedAt || null;
    // alguém salvou depois que este editor abriu? então pergunta antes de substituir
    if (!force && curStamp && curStamp !== loadedStamp) {
      conflict = curStamp; b.disabled = false; setDirty(true); drawLeft(); scrollTo(0, 0); return;
    }
    // guarda a versão que está no site antes de substituir
    if (curData && Array.isArray(curData.pages)) {
      const st = curStamp || new Date().toISOString();
      const { tipo, ...rest } = curData;
      await F.setDoc(F.doc(db, COL, 'v-' + curId + '-' + st.replace(/[^0-9]/g, '')), { ...rest, savedAt: st, historyOf: curId });
    }
    plan.updatedAt = new Date().toISOString(); plan.tipo = 'plano'; plan.nome = planName(curId, plan);
    await F.setDoc(ref, plan);
    loadedStamp = plan.updatedAt; conflict = null; restoredFrom = '';
    fromDefault = false; setDirty(false); const y = scrollY; drawLeft(); scrollTo(0, y);
    toast('Salvo! O site público já mostra a nova versão.');
    versions = null; loadLists(); loadPlansList();
  } catch (e) { toast('Não foi possível salvar: ' + (e.code === 'permission-denied' ? 'sem permissão (confira as regras do Firestore).' : 'tente de novo.'), 7000); setDirty(true); }
  b.disabled = false;
}

A.onAuthStateChanged(auth, async u => {
  user = u;
  if (!u) { loginView(); return; }
  app.innerHTML = '<p class="loading">Carregando plano…</p>';
  plan = await loadPlan(); sel = 0; shell(); loadLists(); loadPlansList();
});

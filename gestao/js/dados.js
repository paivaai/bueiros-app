/* dados.js — acesso aos dados do painel. Dois "motores" com a mesma interface:
     Demo      → dados fictícios em memória (nada é gravado em servidor);
     Supabase  → dados reais (login, RLS, funções salvar/revisar/atribuir do servidor/02_funcoes.sql).
   Interface: iniciar, entrar, sair, perfil, projetos, bueiros, bueiro, historico, fotos, usuarios,
              revisar, atribuir, convidar, assinar, membros, criarProjeto, editarProjeto, definirMembros,
              eixo, salvarEixo, salvarPlanejados, removerPlanejados (planejamento).  Expõe window.Dados. */
(function () {
  'use strict';
  const CFG = window.GESTAO_CONFIG || {};
  const STATUS = ['a_vistoriar', 'rascunho', 'concluido', 'devolvido', 'aprovado'];

  /* ======================================================================= DEMO */
  function criarDemo() {
    let seed = 20261012;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const pick = a => a[Math.floor(rnd() * a.length)];
    const agora = Date.now(), H = 3600e3;
    const iso = ms => new Date(ms).toISOString();

    const usuarios = [
      { id: 'u-arthur', nome: 'Arthur', email: 'arthur@gfa.demo', papel: 'admin', ativo: true },
      { id: 'u-marina', nome: 'Marina Souza', email: 'marina@gfa.demo', papel: 'gestor', ativo: true },
      { id: 'u-cliente', nome: 'Cliente ANTT', email: 'cliente@gfa.demo', papel: 'visualizador', ativo: true },
      { id: 'u-joao', nome: 'João Pereira', email: 'joao@gfa.demo', papel: 'campo', ativo: true },
      { id: 'u-carlos', nome: 'Carlos Lima', email: 'carlos@gfa.demo', papel: 'campo', ativo: true },
      { id: 'u-bia', nome: 'Bia Nunes', email: 'bia@gfa.demo', papel: 'campo', ativo: true },
    ];
    const campo = usuarios.filter(u => u.papel === 'campo');
    const membrosDe = { 'p-1': ['u-arthur', 'u-marina', 'u-joao', 'u-carlos', 'u-bia'], 'p-2': ['u-arthur', 'u-marina'] };
    const projetos = [
      { id: 'p-1', nome: 'BGROTA – Fora Melhoria 03', rodovia: 'BR-101', descricao: 'Cadastro de bueiros (exemplo)', fuso: '23', hemisferio: 'S', ativo: true },
      { id: 'p-2', nome: 'Duplicação km 120–160', rodovia: 'BR-116', descricao: 'Projeto de exemplo, ainda sem levantamentos', fuso: '23', hemisferio: 'S', ativo: true },
    ];

    /* um levantamento completo (com pontos RTK reais de teste) para mostrar a prancha */
    function levantamentoCompleto(id) {
      const pts = [];
      String(window.DEMO_TXT || '').split(/\n/).forEach(ln => {
        const m = ln.match(/^(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+"([^"]*)"/);
        if (m) pts.push({ uid: 'pt' + m[1], id: m[1], x: parseFloat(m[2]), y: parseFloat(m[3]), z: parseFloat(m[4]), codigo: m[5], obs: '' });
      });
      return {
        id, status: 'concluido', origem: 'campo', codigo: 'B-001', estrada: 'BR-101', municipio: 'Exemplo', estado: 'SP', km: '12+340', sentido: 'Crescente', lado: 'Direito',
        data: iso(agora - 5 * H).slice(0, 10), hora: '09:40', responsavel: 'João Pereira', equipe: 'GFA', observacoes: 'Boca de montante com leve assoreamento.',
        leste: 259466.5, norte: 7658441.5, zona: '23', hemisferio: 'S', altitude: 12.4, coordOrigem: 'rtk',
        caracteristicas: { tipo: 'Bueiro tubular', formato: 'Circular', celulas: null, material: 'Concreto', diametro: 1.2, largura: null, altura: null, comprimento: null, conservacao: 'Regular', assoreamento: 'Parcial', obstrucao: 'Não', situacaoEstrutural: 'Sem patologias aparentes' },
        medicoes: {}, medicoesAuto: {}, secao: null, prancha: { inverter: false }, pontosArquivo: 'levantamento_rtk.txt', pontos: pts, fotos: [],
      };
    }

    const bueiros = [];
    const base = (window.BU && BU.GPS) ? BU.GPS.deUTM(259466.5, 7658441.5, 23, 'S') : { lat: -23.0, lon: -47.0 };
    const N = 36;
    const dist = { aprovado: 11, concluido: 7, devolvido: 3, rascunho: 5, a_vistoriar: 10 };
    const lista = [];
    Object.keys(dist).forEach(k => { for (let i = 0; i < dist[k]; i++) lista.push(k); });
    for (let i = 0; i < N; i++) {
      const st = i === 0 ? 'concluido' : lista[(i * 7) % lista.length];
      const id = 'b-' + String(i + 1).padStart(3, '0');
      const lat = base.lat + (i - N / 2) * 0.0021 + (rnd() - .5) * 0.0006;
      const lon = base.lon + (i - N / 2) * 0.0026 + Math.sin(i / 3) * 0.004;
      const u = BU.GPS ? BU.GPS.paraUTM(lat, lon, 23) : { leste: 0, norte: 0 };
      const resp = st === 'a_vistoriar' ? null : (i === 0 ? campo[0] : pick(campo));
      const atrib = st === 'a_vistoriar' ? (rnd() < .5 ? pick(campo) : null) : resp;
      const km = (12 + i * 0.35).toFixed(3).replace('.', '+');
      bueiros.push({
        id, projeto_id: 'p-1', codigo: 'B-' + String(i + 1).padStart(3, '0'), cadastro_id: 'CAD-' + (1000 + i), km, status: st,
        atribuido_a: atrib ? atrib.id : null, responsavel_nome: resp ? resp.nome : null,
        latitude: +lat.toFixed(7), longitude: +lon.toFixed(7), leste: +u.leste.toFixed(3), norte: +u.norte.toFixed(3), zona: '23',
        atualizado_em: iso(agora - Math.floor(rnd() * 70 * H) - (i === 0 ? 5 * H : 0)), versao: 1 + Math.floor(rnd() * 5),
        revisado_por: st === 'aprovado' || st === 'devolvido' ? 'u-marina' : null,
        comentario_revisao: st === 'devolvido' ? pick(['Faltou foto da saída.', 'Conferir a altura da boca de jusante.', 'Pontos RTK sem o código GI.']) : null,
        dados: i === 0 ? levantamentoCompleto(id) : {
          id, codigo: 'B-' + String(i + 1).padStart(3, '0'), estrada: 'BR-101', municipio: 'Exemplo', km,
          caracteristicas: { tipo: pick(['Bueiro tubular', 'Bueiro celular']), formato: pick(['Circular', 'Retangular']), material: 'Concreto', diametro: pick([0.8, 1.0, 1.2, 1.5]), conservacao: pick(['Bom', 'Regular', 'Ruim']) },
          pontos: [], fotos: [],
        },
      });
    }
    bueiros[0].atribuido_a = 'u-joao'; bueiros[0].responsavel_nome = 'João Pereira';
    { const b0 = bueiros[0], d0 = b0.dados; b0.leste = d0.leste; b0.norte = d0.norte; b0.latitude = +base.lat.toFixed(7); b0.longitude = +base.lon.toFixed(7); d0.km = b0.km; }

    const eixos = {};
    const hist = {};
    bueiros.forEach(b => {
      const h = [{ id: b.id + 'h0', acao: 'criado', usuario_nome: 'Marina Souza', em: iso(agora - 96 * H), detalhe: { status: 'a_vistoriar' } }];
      if (b.status !== 'a_vistoriar') {
        h.push({ id: b.id + 'h1', acao: 'status', usuario_nome: b.responsavel_nome, em: iso(Date.parse(b.atualizado_em) - 2 * H), detalhe: { de: 'a_vistoriar', para: 'rascunho' } });
        if (b.status !== 'rascunho') h.push({ id: b.id + 'h2', acao: 'status', usuario_nome: b.responsavel_nome, em: iso(Date.parse(b.atualizado_em) - 1 * H), detalhe: { de: 'rascunho', para: 'concluido' } });
        if (b.status === 'aprovado' || b.status === 'devolvido') h.push({ id: b.id + 'h3', acao: b.status, usuario_nome: 'Marina Souza', em: b.atualizado_em, detalhe: { comentario: b.comentario_revisao } });
      }
      hist[b.id] = h.reverse();
    });

    const ouvintes = [];
    let timer = null; const comentariosDemo = [];
    const D = {
      modo: 'demo', usuarioAtual: null,
      async iniciar() { return null; },
      async entrar(email) {
        const u = usuarios.find(x => x.email === String(email).trim().toLowerCase());
        if (!u) throw new Error('Usuário não encontrado. No modo demonstração use arthur@gfa.demo e a senha "demo".');
        if (u.papel === 'campo') throw new Error('Este painel é para o escritório (administrador ou gestor).');
        D.usuarioAtual = u; return u;
      },
      async sair() { D.usuarioAtual = null; this.assinarParar(); },
      perfil() { return D.usuarioAtual; },
      async projetos() {
        return projetos.filter(p => p.ativo).map(p => ({ ...p, resumo: resumo(bueiros.filter(b => b.projeto_id === p.id)) }));
      },
      async bueiros(projetoId) { return bueiros.filter(b => b.projeto_id === projetoId).map(({ dados, ...r }) => ({ ...r })); },
      async bueiro(id) { const b = bueiros.find(x => x.id === id); return b ? JSON.parse(JSON.stringify(b)) : null; },
      async bueirosCompletos(projetoId, ids) { const s = ids ? new Set(ids) : null; return JSON.parse(JSON.stringify(bueiros.filter(b => b.projeto_id === projetoId && (!s || s.has(b.id))))); },
      async historico(id) { return hist[id] || []; },
      async fotoBlobs() { return new Map(); },
      async comentarios(id) { return comentariosDemo.filter(c => c.bueiro_id === id); },
      async anexarPontos(id, pontos, arquivo, substituir) { const b = bueiros.find(x => x.id === id); if (!b) return; b.dados = b.dados || {}; b.dados.pontos = substituir === false ? (b.dados.pontos || []).concat(pontos) : pontos; b.dados.pontosArquivo = arquivo || ''; b.versao = (b.versao || 1) + 1; },
      async comentar(id, texto) { const u = D.usuarioAtual; comentariosDemo.push({ id: 'c' + Date.now(), bueiro_id: id, texto, usuario_nome: u.nome, papel: u.papel, criado_em: new Date().toISOString() }); },
      async fotos(id) {
        const b = bueiros.find(x => x.id === id);
        if (!b || b.status === 'a_vistoriar') return [];
        const cats = ['Boca de montante', 'Boca de jusante', 'Interior', 'Pista'];
        return cats.map((c, i) => ({ id: id + 'f' + i, categoria: c, legenda: c, url: placeholderFoto(c, b.codigo) }));
      },
      async usuarios() { return usuarios.map(u => ({ ...u })); },
      async membros(projetoId) { return (membrosDe[projetoId] || []).slice(); },
      async criarProjeto(d) {
        if (!String(d.nome || '').trim()) throw new Error('Informe o nome do projeto.');
        const id = 'p-' + Date.now();
        projetos.push({ id, nome: d.nome.trim(), rodovia: d.rodovia || '', descricao: d.descricao || '', fuso: d.fuso || '23', hemisferio: d.hemisferio || 'S', ativo: true });
        membrosDe[id] = Array.from(new Set([D.usuarioAtual.id].concat(d.membros || []))); return id;
      },
      async editarProjeto(id, d) {
        const p = projetos.find(x => x.id === id); if (!p) throw new Error('Projeto não encontrado.');
        if (!String(d.nome || '').trim()) throw new Error('Informe o nome do projeto.');
        Object.assign(p, { nome: d.nome.trim(), rodovia: d.rodovia || '', descricao: d.descricao || '', fuso: d.fuso, hemisferio: d.hemisferio, ativo: d.ativo !== false });
      },
      async definirMembros(id, ids) { membrosDe[id] = Array.from(new Set([D.usuarioAtual.id].concat(ids || []))); return membrosDe[id].length; },
      async eixo(projetoId) { return eixos[projetoId] ? JSON.parse(JSON.stringify(eixos[projetoId])) : null; },
      async salvarEixo(projetoId, e) { eixos[projetoId] = JSON.parse(JSON.stringify(e)); },
      async salvarPlanejados(projetoId, lista) {
        let novos = 0, alterados = 0, bloqueados = 0;
        const cods = new Set(bueiros.filter(b => b.projeto_id === projetoId).map(b => b.codigo.toLowerCase()));
        lista.forEach(it => {
          const cod = String(it.codigo || '').trim(); if (!cod) throw new Error('todo bueiro precisa de um código (nome)');
          const ex = bueiros.find(b => b.id === it.id && b.projeto_id === projetoId);
          if (ex) {
            if (ex.status !== 'a_vistoriar') { bloqueados++; return; }
            if (cod.toLowerCase() !== ex.codigo.toLowerCase() && cods.has(cod.toLowerCase())) throw new Error(`já existe outro bueiro com o código "${cod}"`);
            Object.assign(ex, { codigo: cod, km: it.km || null, latitude: it.latitude, longitude: it.longitude, leste: it.leste, norte: it.norte, zona: it.zona, versao: ex.versao + 1, atualizado_em: iso(Date.now()) });
            ex.dados = Object.assign(ex.dados || {}, it.dados || {}, { codigo: cod, km: it.km }); alterados++;
          } else {
            if (cods.has(cod.toLowerCase())) throw new Error(`já existe um bueiro com o código "${cod}"`);
            const id = it.id || 'b-' + Date.now() + '-' + novos;
            bueiros.push({ id, projeto_id: projetoId, codigo: cod, cadastro_id: null, km: it.km || null, status: 'a_vistoriar', atribuido_a: null, responsavel_nome: null, latitude: it.latitude, longitude: it.longitude, leste: it.leste, norte: it.norte, zona: it.zona,
              atualizado_em: iso(Date.now()), versao: 1, revisado_por: null, comentario_revisao: null, dados: Object.assign({ id, codigo: cod, km: it.km, status: 'a_vistoriar' }, it.dados || {}) });
            hist[id] = [{ id: id + 'h0', acao: 'planejado', usuario_nome: D.usuarioAtual.nome, em: iso(Date.now()), detalhe: {} }]; cods.add(cod.toLowerCase()); novos++;
          }
        });
        return { novos, alterados, bloqueados };
      },
      async removerPlanejados(projetoId, ids) {
        let n = 0;
        ids.forEach(id => { const i = bueiros.findIndex(b => b.id === id && b.projeto_id === projetoId && b.status === 'a_vistoriar' && !(b.dados && b.dados.responsavel)); if (i >= 0) { bueiros.splice(i, 1); n++; } });
        return n;
      },
      async revisar(id, aprovar, comentario) {
        const b = bueiros.find(x => x.id === id);
        if (!b || !['concluido', 'nao_localizado', 'devolvido', 'aprovado'].includes(b.status)) throw new Error('Só dá para revisar bueiro concluído ou não localizado.');
        if (!aprovar && !String(comentario || '').trim()) throw new Error('Explique o que precisa ser corrigido.');
        b.status = aprovar ? 'aprovado' : 'devolvido'; b.revisado_por = D.usuarioAtual.id; b.comentario_revisao = aprovar ? null : comentario.trim();
        b.versao++; b.atualizado_em = iso(Date.now());
        hist[id].unshift({ id: id + 'h' + Date.now(), acao: b.status, usuario_nome: D.usuarioAtual.nome, em: b.atualizado_em, detalhe: { comentario } });
        avisar({ tipo: 'revisao', id });
      },
      async atribuir(ids, usuarioId) {
        let n = 0;
        ids.forEach(id => {
          const b = bueiros.find(x => x.id === id);
          if (b && ['a_vistoriar', 'rascunho', 'devolvido'].includes(b.status)) {
            b.atribuido_a = usuarioId || null; n++;
            hist[id].unshift({ id: id + 'a' + Date.now(), acao: 'atribuido', usuario_nome: D.usuarioAtual.nome, em: iso(Date.now()), detalhe: { para: usuarioId } });
          }
        });
        avisar({ tipo: 'atribuicao' }); return n;
      },
      async convidar(email, nome, papel) {
        email = String(email).trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('E-mail inválido.');
        if (usuarios.some(u => u.email === email)) throw new Error('Esse e-mail já tem acesso.');
        usuarios.push({ id: 'u-' + Date.now(), nome: nome || email.split('@')[0], email, papel, ativo: true, convite: true });
      },
      async criarUsuario(usuario, nome, senha, papel, projs) {
        let u = String(usuario || '').replace(/\s+/g, '').toLowerCase(); if (!u) throw new Error('Informe o usuário.');
        const email = u.includes('@') ? u : u + '@gfa-campo.app';
        if (String(senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
        if (usuarios.some(x => x.email === email)) throw new Error('Já existe uma conta com "' + u + '".');
        if (D.usuarioAtual.papel === 'gestor' && papel !== 'campo') throw new Error('O gestor só cadastra pessoas de campo.');
        const id = 'u-' + Date.now() + Math.floor(Math.random() * 1000); usuarios.push({ id, nome: nome || u, email, papel: papel || 'campo', ativo: true });
        (projs || []).forEach(pid => { (membrosDe[pid] = membrosDe[pid] || []).push(id); });
        return { id, usuario: u, email };
      },
      async presencas() { return []; },
      async definirPapel(id, papel) { const u = usuarios.find(x => x.id === id); if (!u) throw new Error('Pessoa não encontrada.'); if (u.id === D.usuarioAtual.id) throw new Error('Você não pode mudar o seu próprio papel.'); u.papel = papel; },
      async redefinirSenha(id, senha) { if (String(senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.'); if (!usuarios.some(x => x.id === id)) throw new Error('Pessoa não encontrada.'); },
      async definirAtivo(id, ativo) { const u = usuarios.find(x => x.id === id); if (!u) throw new Error('Pessoa não encontrada.'); if (u.id === D.usuarioAtual.id) throw new Error('Você não pode desativar a si mesmo.'); u.ativo = !!ativo; },
      /* demonstração ao vivo: de tempos em tempos "alguém do campo" atualiza um bueiro */
      assinar(projetoId, cb) {
        ouvintes.push(cb);
        if (!timer) timer = setInterval(() => {
          const abertos = bueiros.filter(b => b.projeto_id === projetoId && (b.status === 'a_vistoriar' || b.status === 'rascunho'));
          if (!abertos.length) return;
          const b = pick(abertos), quem = b.responsavel_nome ? usuarios.find(u => u.nome === b.responsavel_nome) : pick(campo);
          const de = b.status; b.status = de === 'a_vistoriar' ? 'rascunho' : 'concluido';
          b.responsavel_nome = quem.nome; b.atribuido_a = quem.id; b.versao++; b.atualizado_em = iso(Date.now());
          hist[b.id].unshift({ id: b.id + 'l' + Date.now(), acao: 'status', usuario_nome: quem.nome, em: b.atualizado_em, detalhe: { de, para: b.status } });
          avisar({ tipo: 'campo', id: b.id, codigo: b.codigo, quem: quem.nome, para: b.status });
        }, 9000);
        return () => { const i = ouvintes.indexOf(cb); if (i >= 0) ouvintes.splice(i, 1); if (!ouvintes.length && timer) { clearInterval(timer); timer = null; } };
      },
      assinarParar() { ouvintes.length = 0; if (timer) { clearInterval(timer); timer = null; } },
    };
    function avisar(ev) { ouvintes.slice().forEach(f => { try { f(ev); } catch (e) { /* ignora */ } }); }
    return D;
  }

  function resumo(lista) {
    const r = { total: lista.length, a_vistoriar: 0, rascunho: 0, concluido: 0, devolvido: 0, aprovado: 0, ultima: null };
    lista.forEach(b => { r[b.status] = (r[b.status] || 0) + 1; if (!r.ultima || b.atualizado_em > r.ultima) r.ultima = b.atualizado_em; });
    return r;
  }

  function placeholderFoto(cat, cod) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"><rect width="640" height="480" fill="#E7E2DC"/><path d="M0 330 L640 290 V480 H0Z" fill="#CFC8BF"/><circle cx="320" cy="250" r="78" fill="#8E877F"/><circle cx="320" cy="250" r="58" fill="#3D3935"/><text x="20" y="40" font-family="sans-serif" font-size="26" font-weight="700" fill="#16201A">${cat}</text><text x="20" y="72" font-family="sans-serif" font-size="20" fill="#56635A">${cod} · foto de exemplo</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* ================================================================ SUPABASE */
  function criarSupabase() {
    let sb = null, perfil = null, canal = null;
    const COLS = 'id,projeto_id,codigo,cadastro_id,km,status,atribuido_a,responsavel_nome,latitude,longitude,leste,norte,zona,atualizado_em,versao,revisado_por,revisado_em,comentario_revisao';
    function carregarLib() {
      return new Promise((ok, er) => {
        if (window.supabase && window.supabase.createClient) return ok();
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.115.0/dist/umd/supabase.js';
        s.onload = () => ok(); s.onerror = () => er(new Error('Não foi possível carregar a biblioteca do Supabase (sem internet?).'));
        document.head.appendChild(s);
      });
    }
    const erro = e => { if (e) throw new Error(e.message || String(e)); };
    const erroEquipe = e => { if (!e) return; const m = String(e.message || e); if (/could not find the function|does not exist|PGRST202/i.test((e.code || '') + m)) throw new Error('Falta rodar o script servidor/11_equipe_presenca.sql no Supabase (SQL Editor). Depois tente de novo.'); throw new Error(m); };
    async function lerPerfil() {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return null;
      const { data, error } = await sb.from('perfis').select('id,nome,email,papel,ativo,organizacao_id').eq('id', session.user.id).maybeSingle();
      erro(error);
      if (!data || !data.ativo) { await sb.auth.signOut(); return null; }
      if (data.papel === 'campo') { await sb.auth.signOut(); throw new Error('Este painel é para o escritório (administrador ou gestor).'); }
      return data;
    }
    const D = {
      modo: 'supabase',
      async iniciar() { await carregarLib(); sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); perfil = await lerPerfil(); return perfil; },
      async entrar(email, senha) {
        const { error } = await sb.auth.signInWithPassword({ email: String(email).trim(), password: senha });
        if (error) throw new Error(/invalid/i.test(error.message) ? 'E-mail ou senha incorretos.' : error.message);
        perfil = await lerPerfil();
        if (!perfil) throw new Error('Sua conta ainda não tem acesso. Peça ao administrador para cadastrar o seu convite.');
        return perfil;
      },
      async sair() { if (canal) { sb.removeChannel(canal); canal = null; } await sb.auth.signOut(); perfil = null; },
      perfil() { return perfil; },
      async projetos() {
        const { data, error } = await sb.from('projetos').select('id,nome,rodovia,descricao,fuso,hemisferio,ativo').eq('ativo', true).order('nome'); erro(error);
        const { data: bs, error: e2 } = await sb.from('bueiros').select('projeto_id,status,atualizado_em'); erro(e2);
        return data.map(p => ({ ...p, resumo: resumo((bs || []).filter(b => b.projeto_id === p.id)) }));
      },
      async bueiros(projetoId) { const { data, error } = await sb.from('bueiros').select(COLS).eq('projeto_id', projetoId).order('codigo'); erro(error); return data; },
      async bueiro(id) { const { data, error } = await sb.from('bueiros').select(COLS + ',dados').eq('id', id).maybeSingle(); erro(error); return data; },
      async bueirosCompletos(projetoId, ids) {
        const out = [], lista = ids || (await this.bueiros(projetoId)).map(b => b.id);
        for (let i = 0; i < lista.length; i += 60) { const { data, error } = await sb.from('bueiros').select(COLS + ',dados').in('id', lista.slice(i, i + 60)); erro(error); out.push(...data); }
        return out;
      },
      async historico(id) {
        const { data, error } = await sb.from('historico').select('id,acao,detalhe,em,usuario_id').eq('bueiro_id', id).order('em', { ascending: false }).limit(100); erro(error);
        const { data: us } = await sb.from('perfis').select('id,nome');
        const nomes = {}; (us || []).forEach(u => { nomes[u.id] = u.nome; });
        return data.map(h => ({ ...h, usuario_nome: nomes[h.usuario_id] || '—' }));
      },
      async fotos(id) {
        const { data, error } = await sb.from('fotos').select('id,storage_path,categoria,legenda').eq('bueiro_id', id); erro(error);
        const out = [];
        for (const f of data || []) {
          const { data: s } = await sb.storage.from('fotos').createSignedUrl(f.storage_path, 3600);
          out.push({ id: f.id, categoria: f.categoria, legenda: f.legenda, url: s ? s.signedUrl : '' });
        }
        return out;
      },
      async comentarios(id) {
        const { data, error } = await sb.from('comentarios').select('id,texto,usuario_nome,papel,criado_em').eq('bueiro_id', id).order('criado_em'); 
        if (error) throw error; return data || [];
      },
      async anexarPontos(id, pontos, arquivo, substituir) {
        const { error } = await sb.rpc('anexar_pontos', { p_bueiro: id, p_pontos: pontos, p_arquivo: arquivo || null, p_substituir: substituir !== false });
        if (error && /could not find the function|PGRST202/i.test((error.code || '') + error.message)) throw new Error('Falta rodar o script servidor/18_anexar_pontos.sql no Supabase.');
        erro(error);
      },
      async comentar(id, texto) { const { error } = await sb.rpc('comentar_bueiro', { p_bueiro: id, p_texto: texto }); erro(error); },
      /* Baixa os arquivos das fotos do bueiro (para a ficha ANTT e o relatório): Map id → Blob. */
      async fotoBlobs(id) {
        const { data, error } = await sb.from('fotos').select('id,storage_path').eq('bueiro_id', id); erro(error);
        const mapa = new Map(), fila = (data || []).slice();
        await Promise.all(Array.from({ length: 4 }, async () => {
          for (let f = fila.shift(); f; f = fila.shift()) {
            for (let t = 0; t < 4; t++) { // até 4 tentativas: falha de rede momentânea não pode deixar a foto de fora
              try { const r = await sb.storage.from('fotos').download(f.storage_path); if (!r.error && r.data) { mapa.set(f.id, r.data); break; } } catch (e) { /* tenta de novo */ }
              await new Promise(ok => setTimeout(ok, 400 * (t + 1)));
            }
          }
        }));
        return mapa;
      },
      async usuarios() { const { data, error } = await sb.from('perfis').select('id,nome,email,papel,ativo').order('nome'); erro(error); return data; },
      async membros(projetoId) { const { data, error } = await sb.from('projeto_membros').select('usuario_id').eq('projeto_id', projetoId); erro(error); return (data || []).map(r => r.usuario_id); },
      async criarProjeto(d) {
        const { data, error } = await sb.rpc('criar_projeto', { p_nome: d.nome, p_rodovia: d.rodovia || null, p_descricao: d.descricao || null, p_fuso: d.fuso || '23', p_hemisferio: d.hemisferio || 'S', p_membros: d.membros || [] });
        erro(error); return data;
      },
      async editarProjeto(id, d) {
        const { error } = await sb.rpc('editar_projeto', { p_projeto: id, p_nome: d.nome, p_rodovia: d.rodovia || null, p_descricao: d.descricao || null, p_fuso: d.fuso, p_hemisferio: d.hemisferio, p_ativo: d.ativo !== false }); erro(error);
      },
      async eixo(projetoId) { const { data, error } = await sb.from('projetos').select('eixo').eq('id', projetoId).maybeSingle(); if (error) return null; return data ? data.eixo : null; }, // sem o script 08 a coluna não existe: segue sem eixo
      async salvarEixo(projetoId, e) { const { error } = await sb.rpc('salvar_eixo', { p_projeto: projetoId, p_eixo: e }); erro(error); },
      async salvarPlanejados(projetoId, lista) { const { data, error } = await sb.rpc('salvar_planejados', { p_projeto: projetoId, p_lista: lista }); erro(error); return data; },
      async removerPlanejados(projetoId, ids) { const { data, error } = await sb.rpc('remover_planejados', { p_projeto: projetoId, p_ids: ids }); erro(error); return data; },
      async definirMembros(id, ids) { const { data, error } = await sb.rpc('definir_membros_projeto', { p_projeto: id, p_usuarios: ids || [] }); erro(error); return data; },
      async revisar(id, aprovar, comentario) { const { error } = await sb.rpc('revisar_bueiro', { p_id: id, p_aprovar: aprovar, p_comentario: comentario || null }); erro(error); },
      async atribuir(ids, usuarioId) { const { data, error } = await sb.rpc('atribuir_bueiros', { p_ids: ids, p_usuario: usuarioId || null }); erro(error); return data; },
      async convidar(email, nome, papel) {
        if (perfil.papel !== 'admin') throw new Error('Só o administrador convida pessoas.');
        const { error } = await sb.from('convites').insert({ organizacao_id: perfil.organizacao_id, email: String(email).trim(), nome: nome || null, papel, criado_por: perfil.id }); erro(error);
      },
      async criarUsuario(usuario, nome, senha, papel, projs) {
        const { data, error } = await sb.rpc('criar_usuario', { p_usuario: usuario, p_nome: nome || null, p_senha: senha, p_papel: papel || 'campo', p_projetos: projs || [] }); erroEquipe(error); return data;
      },
      async definirPapel(id, papel) { const { error } = await sb.rpc('definir_papel', { p_usuario: id, p_papel: papel }); if (error && /could not find the function|PGRST202/i.test((error.code || '') + error.message)) throw new Error('Falta rodar o script servidor/12_papel_usuario.sql no Supabase.'); erro(error); },
      async presencas(bueiroId) { const { data, error } = await sb.from('presencas').select('id,usuario_nome,precisao_m,dist_planejado_m,em').eq('bueiro_id', bueiroId).order('em', { ascending: false }).limit(50); if (error) return []; return data || []; },
      async redefinirSenha(id, senha) { const { error } = await sb.rpc('redefinir_senha', { p_usuario: id, p_senha: senha }); erroEquipe(error); },
      async definirAtivo(id, ativo) { const { error } = await sb.rpc('definir_ativo', { p_usuario: id, p_ativo: !!ativo }); erroEquipe(error); },
      assinar(projetoId, cb) {
        canal = sb.channel('bueiros-' + projetoId)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'bueiros', filter: 'projeto_id=eq.' + projetoId }, p => {
            const n = p.new || {}; cb({ tipo: 'campo', id: n.id, codigo: n.codigo, quem: n.responsavel_nome, para: n.status });
          }).subscribe();
        return () => { if (canal) { sb.removeChannel(canal); canal = null; } };
      },
      assinarParar() { if (canal) { sb.removeChannel(canal); canal = null; } },
    };
    return D;
  }

  const forcarDemo = /[?&]demo=1\b/.test(location.search);
  const usaServidor = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) && !forcarDemo;
  window.Dados = { STATUS, resumo, usaServidor, criar: () => (usaServidor ? criarSupabase() : criarDemo()) };
})();

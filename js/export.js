/* export.js — exportação (JSON, CSV, TXT, relatório HTML imprimível), compartilhamento, backup e restauração. Expõe BU.Export. */
(function () {
  'use strict';
  const BU = window.BU, U = BU.U, UI = BU.UI, DB = BU.DB, esc = U.esc;

  const CATEG = { entrada: 'Entrada', saida: 'Saída', secao: 'Seção', erosao: 'Erosão', obstrucao: 'Obstrução', patologia: 'Patologia', outro: 'Outro' };
  const blobParaDataURL = b => new Promise((ok, er) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => er(fr.error); fr.readAsDataURL(b); });
  function dataURLParaBlob(u) {
    const [cab, b64] = u.split(','), mime = (/data:([^;]+)/.exec(cab) || [])[1] || 'image/jpeg', bin = atob(b64), a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new Blob([a], { type: mime });
  }
  async function fotosDe(l) {
    const out = [];
    for (const f of l.fotos) { const r = await DB.obterFoto(f.id); if (r && r.blob) out.push({ meta: f, dataUrl: await blobParaDataURL(r.blob) }); }
    return out;
  }

  /* [{grupo, itens:[[rotulo, valor]]}] lidos direto do levantamento (o formulário agora é montado por etapas, sem lista central de campos). */
  function secoes(l) {
    const out = [], C = BU.Cat, c = l.caracteristicas || {}, m = l.medicoes || {}, d = l.diagnostico || {};
    const num = (v, u) => (v == null || v === '' || !isFinite(+v)) ? '' : U.numTxt(v) + (u ? ' ' + u : '');
    const txt = v => (v == null ? '' : String(v)).trim();
    const sec = (grupo, pares) => { const itens = pares.filter(([, v]) => v != null && String(v).trim() !== ''); if (itens.length) out.push({ grupo, itens }); };
    const sn = v => v === true ? 'Sim' : v === false ? 'Não' : '';

    sec('Identificação', [
      ['Código', txt(l.codigo)], ['Situação', txt(l.situacao)], ['Par do duplicado', l.situacao === 'Duplicado' ? txt(l.parDuplicado) : ''], ['Classificação', txt(l.classificacao)], ['Rodovia', txt(l.estrada)],
      ['Município / UF', [l.municipio, l.estado].filter(Boolean).join(' / ')], ['Km', txt(l.km)], ['Ambiente', txt(l.ambiente)], ['Sentido', txt(l.sentido)],
      ['Pista', txt(l.pistaGe)], ['Lado', txt(l.lado)], ['Data da inspeção', l.data ? U.dataBR(l.data) + (l.hora ? ' ' + l.hora : '') : ''],
      ['Responsável', txt(l.responsavel)], ['Equipe', txt(l.equipe)], ['Observações', txt(l.observacoes)],
      ['Área privada', ((d.obsPadrao || []).some(t => /[áa]rea (particular|privada)/i.test(t))) ? 'SIM — bueiro (ou parte dele) em área particular' : ''],
    ]);
    const loc = [];
    const ori = { cadastro: 'Do cadastro (confirmar com o RTK)', manual: 'Digitadas', rtk: 'Centro do bueiro (pontos do RTK)', gps: 'GPS do aparelho (versão antiga)' }[l.coordOrigem];
    if (ori) loc.push(['Origem das coordenadas', ori]);
    try { if (BU.GPS.utmDe(l)) loc.push(['Referencial', BU.GPS.rotuloUTM(BU.GPS.utmDe(l))]); } catch (e) { /* segue */ }
    loc.push(['Leste (E)', num(l.leste)], ['Norte (N)', num(l.norte)], ['Altitude', num(l.altitude, 'm')]);
    if (l.latitude != null && l.longitude != null) loc.push(['Latitude / Longitude (derivadas)', `${U.numTxt(l.latitude)} / ${U.numTxt(l.longitude)}`]);
    sec('Localização', loc);

    let sigla = ''; try { sigla = C.siglaDe(c) ? C.siglaDe(c) + ' — ' + C.descricaoDe(c) : ''; } catch (e) { /* segue */ }
    sec('Corpo do bueiro', [
      ['Tipo (sigla DNIT)', sigla], ['Forma', txt(c.tipo)], ['Formato da seção', txt(c.formato)], ['Linhas (células)', c.celulas ? ((C.LINHAS.find(x => x[0] === +c.celulas) || [])[1] || c.celulas) : ''],
      ['Material', txt(c.material)], ['Diâmetro', num(c.diametro, 'm')], ['Largura', num(c.largura, 'm')], ['Altura', num(c.altura, 'm')],
      ['Comprimento', num(c.comprimento, 'm')], ['Espessura', num(c.espessura, 'm')], ['Largura do topo', num(c.larguraTopo, 'm')],
      ['Mesma seção na jusante', c.mesmaSecaoJusante === false ? 'Não' : (c.tipo ? 'Sim' : '')], ['Estado do corpo', txt(c.estadoCorpo || c.conservacao)], ['Observações do corpo', txt(c.observacoes)],
    ]);
    sec('Medições', [
      ['Largura da pista', num(m.larguraPista, 'm')], ['Largura do acostamento', num(m.larguraAcostamento, 'm')], ['Comprimento do bueiro', num(m.comprimentoBueiro, 'm')],
      ['Altura de entrada', num(m.alturaEntrada, 'm')], ['Largura de entrada', num(m.larguraEntrada, 'm')], ['Altura de saída', num(m.alturaSaida, 'm')], ['Largura de saída', num(m.larguraSaida, 'm')],
      ['Profundidade a montante', num(m.profMontante, 'm')], ['Profundidade a jusante', num(m.profJusante, 'm')], ['Declividade', num(m.declividade, '%')],
      ['Cota de entrada', num(m.cotaEntrada, 'm')], ['Cota de saída', num(m.cotaSaida, 'm')], ['Nível d’água', num(m.nivelAgua, 'm')], ['Vazão estimada', num(m.vazaoEstimada)],
      ['Esconsidade', num(m.esconsidade, '°')], ['Recobrimento', num(m.recobrimento, 'm')], ['Observações', txt(m.observacoes)],
    ]);
    const disp = [].concat(C.DISPOSITIVOS || []);
    for (const [lado, nome] of [['montante', 'Boca de montante'], ['jusante', 'Boca de jusante']]) {
      const b = (l.bocas || {})[lado] || {};
      const marcados = disp.filter(x => (l.dispositivos || {})[x[0]]).map(x => x[1]);
      sec(nome, [
        ['Tipo de boca', txt(b.tipo)], ['Material', txt(b.material)], ['Estado', txt(b.estado)], ['Obstrução', +b.obstrucaoPct > 0 ? num(b.obstrucaoPct, '%') : ''],
        ['Dissipador', txt(b.dissipador)], ['Estado do dissipador', txt(b.estadoDissipador)],
        ...(lado === 'montante' ? [['Dispositivos associados (montante e jusante)', marcados.join('; ')]] : []),
        ['Outro dispositivo', txt(b.dispOutro)],
      ]);
    }
    const nec = (d.necessita || []).map(k => {
      const onde = ((d.onde || {})[k] || []).map(g => ({ mont: 'montante', jus: 'jusante', corpo: 'corpo' }[g] || g)).join(', ');
      return (C.rotulo(C.NECESSITA || [], k)) + (onde ? ' (' + onde + ')' : '');
    });
    sec('Diagnóstico', [
      ['Serviços necessários', nec.join('; ')], ['Prioridade', txt(d.prioridade)], ['Observação (local e acesso)', [].concat(d.obsPadrao || [], d.obs ? [d.obs] : []).join(' ')],
      ['Observação (funcionamento)', [].concat(d.obs2Padrao || [], d.obs2 ? [d.obs2] : []).join(' ')],
    ]);
    try { sec('Capacidade hidráulica (Manning)', BU.Hidraulica.resumo(l)); } catch (e) { /* segue sem a seção */ }
    if (l.naoLocalizado) sec('Não localizado em campo', [['Motivo', txt(l.naoLocalizado.motivo)], ['Observação', txt(l.naoLocalizado.obs)]]);
    sec('Referência de nível (RN)', [['Descrição', txt(l.rn && l.rn.descricao)], ['Leste', num(l.rn && l.rn.leste)], ['Norte', num(l.rn && l.rn.norte)], ['Cota', num(l.rn && l.rn.cota, 'm')]]);
    sec('RTK', [['Altura da antena', num(l.rtk && l.rtk.alturaAntena, 'm')], ['Solução', txt(l.rtk && l.rtk.solucao)], ['Receptor', txt(l.rtk && l.rtk.receptor)]]);
    if (l.cadastro && l.cadastro.itens && l.cadastro.itens.length) out.push({ grupo: 'Dados do cadastro de origem' + (l.cadastro.arquivo ? ' (' + l.cadastro.arquivo + ')' : ''), itens: l.cadastro.itens });
    return out;
  }
  const quando = () => U.dataHoraBR(U.agoraISO());

  /* ---------- formatos ---------- */
  function gerarJSON(l, fotos) {
    return new Blob([JSON.stringify({ app: 'cadastro-bueiros', versaoSchema: l.versaoSchema, exportadoEm: U.agoraISO(), levantamento: l, fotosDados: fotos.map(f => ({ id: f.meta.id, dataUrl: f.dataUrl })) }, null, 2)], { type: 'application/json' });
  }
  function gerarCSV(l) {
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const linhas = [['Grupo', 'Campo', 'Valor']];
    secoes(l).forEach(s => s.itens.forEach(([k, v]) => linhas.push([s.grupo, k, v])));
    linhas.push(['Registros', 'Pontos', l.pontos.length], ['Registros', 'Fotos', l.fotos.length], ['Registros', 'Patologias', l.semPatologias ? 'sem patologias aparentes' : (l.patologias || []).length], ['Registros', 'Seção salva', l.secao && l.secao.salvoEm ? 'Sim' : 'Não']);
    return new Blob(['\uFEFF' + linhas.map(r => r.map(q).join(';')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  }
  /* ---------- Relatório no layout GFA (modelo de dezembro/2026): A4 retrato, capa escura, cartões e prancha girada ---------- */
  function gerarRelatorio(l, fotos) {
    const C = BU.Cat, c = l.caracteristicas || {}, m = l.medicoes || {}, d = l.diagnostico || {}, bo = l.bocas || {};
    const nf = (v, n) => (v == null || v === '' || !isFinite(+v)) ? '' : (+v).toLocaleString('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n });
    const txt = v => (v == null ? '' : String(v)).trim();
    const un = (v, n, u) => nf(v, n) ? nf(v, n) + ' ' + u : '';
    const chipEstado = s => !s ? '' : `<span class="chip ${/^bom/i.test(s) ? 'ok' : /^regular/i.test(s) ? 'med' : 'ruim'}">${esc(s)}</span>`;
    const linhas = (rows) => rows.filter(r => r && r[1] != null && String(r[1]).replace(/<[^>]*>/g, '').trim() !== '').map(([k, v, raw]) => `<tr><th>${esc(k)}</th><td>${raw ? v : esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('');
    const cartao = (tit, corpo, cls) => `<section class="cart ${cls || ''}"><h2><i></i>${esc(tit)}</h2>${corpo}</section>`;
    let sigla = ''; try { sigla = C.siglaDe(c) || ''; } catch (e) { /* segue */ }
    let desc = ''; try { desc = sigla ? C.descricaoDe(c) : ''; } catch (e) { /* segue */ }
    let cap = { ok: false }; try { cap = BU.Hidraulica.capacidade(l); } catch (e) { /* segue */ }
    const diam = c.tipo === 'Tubular' && +c.diametro > 0 ? 'Ø ' + nf(c.diametro, 2) + ' m' : (+c.largura > 0 && +c.altura > 0 ? nf(c.largura, 2) + ' × ' + nf(c.altura, 2) + ' m' : '—');
    const compr = nf(m.comprimentoBueiro || c.comprimento, 2);
    const prio = txt(d.prioridade);
    const obsCampo = [].concat(d.obsPadrao || [], d.obs ? [d.obs] : []).join(' ').trim();
    const obsFunc = [].concat(d.obs2Padrao || [], d.obs2 ? [d.obs2] : []).join(' ').trim();
    const codigo = l.codigo || 'Sem código', local = [l.estrada, [l.municipio, l.estado].filter(Boolean).join(' / ')].filter(Boolean).join(' · ');
    const logoImg = (BU.Prancha.logos && BU.Prancha.logos().gfa) || BU.Prancha.logo || '';
    const logo = logoImg ? `<img class="logo" src="${logoImg}" alt="GFA">` : '<b class="logo-t">GFA</b>';
    let utm = ''; try { utm = BU.GPS.utmDe(l) ? BU.GPS.rotuloUTM(BU.GPS.utmDe(l)) : ''; } catch (e) { /* segue */ }
    const ori = { cadastro: 'Do cadastro — confirmar com o RTK', manual: 'Digitadas', rtk: 'Centro do bueiro (pontos do RTK)', gps: 'GPS do aparelho (versão antiga)' }[l.coordOrigem] || '';
    const rodape = `<footer><span>GFA Engenharia · Cadastro de Bueiros${l.estrada ? ' · ' + esc(l.estrada) : ''}</span><span>${esc(codigo)}</span></footer>`;
    const capaCab = `<header class="capa"><div class="cab-l">${logo}<i class="sep"></i><div><small>RELATÓRIO DE LEVANTAMENTO</small><b>Cadastro de Bueiro</b></div></div><div class="cab-r"><b>${esc(codigo)}</b><small>${esc([local, l.km ? 'km ' + l.km : ''].filter(Boolean).join(' · '))}</small></div></header>`;
    const cab = `<header class="topo">${logo}<span>Relatório de levantamento de bueiro</span><b>${esc(codigo)}</b></header>`;

    // fotos: a primeira vai na capa; as demais no registro fotográfico
    const capaFoto = fotos[0] || null, demais = fotos.slice(1);
    const tituloFoto = f => { const x = f.meta, ctx = String(x.ctx || ''); if (/^pat:/.test(ctx)) { const i = (l.patologias || []).findIndex(p => 'pat:' + p.id === ctx); return 'Patologia ' + (i + 1) + (i >= 0 && l.patologias[i].tipo ? ' · ' + l.patologias[i].tipo : ''); } if (/^disp:/.test(ctx)) return 'Dispositivo associado'; if (/^diag:/.test(ctx)) return 'Serviço necessário'; if (ctx === 'secao') return 'Seção do bueiro'; return CATEG[x.categoria] || 'Foto'; };
    const subFoto = f => [f.meta.legenda, U.dataHoraBR(f.meta.dataHora)].filter(Boolean).join(' · ');

    /* ---- página 1: capa ---- */
    const kpi = (r, v, extra) => `<div class="kpi ${extra || ''}"><small>${r}</small><b>${v}</b></div>`;
    const urg = /urgent/i.test(prio);
    const p1 = `<div class="pag">${capaCab}<div class="corpo">
      <div class="kpis">${kpi('TIPO', esc(sigla || '—'))}${kpi('DIÂMETRO', esc(diam))}${kpi('COMPRIMENTO', compr ? esc(compr) + ' m' : '—')}${kpi('VAZÃO MÁX.', cap.ok ? esc(nf(cap.Q, 2)) + ' m³/s' : '—')}${kpi('PRIORIDADE', esc(prio || '—'), urg ? 'urg' : '')}</div>
      ${obsCampo ? `<div class="obs"><small>OBSERVAÇÃO DE CAMPO</small><p>${esc(obsCampo)}</p></div>` : ''}
      <div class="duas"><div>
        ${cartao('Identificação', `<table class="kv">${linhas([['Código', codigo], ['Situação', l.situacao ? chipEstado0(l.situacao) : '', 1], ['Par do duplicado', l.situacao === 'Duplicado' ? txt(l.parDuplicado) : ''], ['Classificação', txt(l.classificacao)], ['Rodovia', txt(l.estrada)], ['Município / UF', [l.municipio, l.estado].filter(Boolean).join(' / ')], ['Km', txt(l.km)], ['Ambiente', txt(l.ambiente)], ['Sentido · Pista · Lado', [l.sentido, l.pistaGe, l.lado].filter(Boolean).join(' · ')], ['Área privada', ((d.obsPadrao || []).some(t => /[áa]rea (particular|privada)/i.test(t))) ? 'SIM — em área particular' : '']])}</table>`)}
        ${cartao('Inspeção', `<table class="kv">${linhas([['Data', l.data ? U.dataBR(l.data) + (l.hora ? ' ' + l.hora : '') : ''], ['Responsável', txt(l.responsavel)], ['Equipe', txt(l.equipe)]])}</table>`)}
      </div><div>
        ${cartao('Localização', `<table class="kv">${linhas([['Referencial', utm], ['Leste (E)', nf(l.leste, 3)], ['Norte (N)', nf(l.norte, 3)], ['Altitude', un(l.altitude, 2, 'm')], ['Latitude', l.latitude != null ? nf(l.latitude, 7) : ''], ['Longitude', l.longitude != null ? nf(l.longitude, 7) : ''], ['Origem', ori ? `<span class="chip med">${esc(ori)}</span>` : '', 1]])}</table>`)}
        ${cartao('Levantamento RTK', `<table class="kv">${linhas([['Receptor', txt(l.rtk && l.rtk.receptor)], ['Solução', l.rtk && l.rtk.solucao ? `<span class="chip ok">${esc(l.rtk.solucao)}</span>` : '', 1], ['Altura da antena', un(l.rtk && l.rtk.alturaAntena, 2, 'm')], ['Pontos levantados', (l.pontos || []).length ? String(l.pontos.length) : '']])}</table>`)}
        ${l.rn && (l.rn.descricao || l.rn.cota) ? cartao('Referência de nível (RN)', `<table class="kv">${linhas([['Descrição', txt(l.rn.descricao)], ['Leste', nf(l.rn.leste, 3)], ['Norte', nf(l.rn.norte, 3)], ['Cota', un(l.rn.cota, 3, 'm')]])}</table>`) : ''}
      </div></div>
      ${l.naoLocalizado ? cartao('Não localizado em campo', `<table class="kv">${linhas([['Motivo', txt(l.naoLocalizado.motivo)], ['Observação', txt(l.naoLocalizado.obs)]])}</table>`) : ''}
      ${capaFoto ? `<figure class="capa-foto"><img src="${capaFoto.dataUrl}" alt=""><figcaption><b>Foto 0 · ${esc(tituloFoto(capaFoto))}</b><small>${esc(subFoto(capaFoto))}</small></figcaption></figure>` : ''}
    </div>${rodape}</div>`;
    function chipEstado0(s) { return `<span class="chip ${/duplicado|n[ãa]o cadastrado/i.test(s) ? 'med' : 'ok'}">${esc(s)}</span>`; }

    /* ---- página 2: corpo, bocas, medições, capacidade, diagnóstico ---- */
    const mont = bo.montante || {}, jus = bo.jusante || {};
    const par = (a, b, f) => { const x = f ? f(a) : esc(txt(a)), y = f ? f(b) : esc(txt(b)); return (x || y) ? x + ' <span class="bar">|</span> ' + (y || '—') : ''; };
    const mesmoTipo = txt(mont.tipo) && txt(mont.tipo) === txt(jus.tipo);
    const secaoTxt = c.tipo === 'Tubular' ? 'Ø int. ' + nf(c.diametro, 2) + ' m' : (+c.largura > 0 ? nf(c.largura, 2) + ' × ' + nf(c.altura, 2) + ' m' : '');
    const croqui = (c.formato || l.secao) ? (() => { try { return BU.Secao.gerarSVG(l); } catch (e) { return ''; } })() : '';
    const celLbl = c.celulas ? ((C.LINHAS.find(x => x[0] === +c.celulas) || [])[1] || c.celulas) : '';
    const nec = (d.necessita || []).map(k => { const onde = ((d.onde || {})[k] || []).map(g => ({ mont: 'montante', jus: 'jusante', corpo: 'corpo' }[g] || g)).join(', '); return (C.rotulo(C.NECESSITA || [], k)) + (onde ? ' · ' + onde : ''); });
    const hid = cap.ok ? cartao('Capacidade hidráulica (Manning)', `<div class="kpis4"><div class="kpi"><small>VAZÃO MÁXIMA</small><b>${esc(nf(cap.Q, 2))} m³/s</b></div><div class="kpi"><small>VELOCIDADE</small><b>${esc(nf(cap.V, 2))} m/s</b></div><div class="kpi"><small>COEF. N</small><b>${esc(nf(cap.n, 3))}</b></div><div class="kpi"><small>LÂMINA ADOTADA</small><b>${esc(nf(cap.y, 2))} m <em>(${esc(nf(100 * cap.y / cap.H, 0))}%)</em></b></div></div><table class="kv larga">${linhas([['Declividade', `${esc(nf(cap.S * 100, 2))}% ${cap.SEstimada ? '<span class="chip med">estimada</span>' : '<span class="chip ok">medida</span>'}<br><span class="peq">${esc(cap.SOrigem)}</span>`, 1], ['Observações', (cap.avisos || []).join('; ')], ['Critério', 'DNIT IPR-724 (2ª ed.): capacidade máxima; não compara com a vazão da bacia']])}</table>`) : cartao('Capacidade hidráulica (Manning)', `<p class="vazio">Não calculada: ${esc(cap.motivo || 'dados insuficientes')}</p>`);
    const trechos = (() => { try { const mo = BU.Prancha.temDados(l) ? BU.Prancha.modelo(l) : null; return mo && mo.trechos && mo.trechos.length > 1 ? mo.trechos : null; } catch (e) { return null; } })();
    const p2 = `<div class="pag">${cab}<div class="corpo">
      <div class="duas"><div>
        ${cartao('Corpo do bueiro', `<table class="kv">${linhas([['Tipo (sigla DNIT)', sigla ? sigla + ' — ' + desc : ''], ['Forma / seção', [c.tipo, c.formato].filter(Boolean).join(' · ')], ['Linhas (células)', celLbl], ['Material', txt(c.material)], ['Diâmetro', un(c.diametro, 2, 'm')], ['Largura', un(c.largura, 2, 'm')], ['Altura', un(c.altura, 2, 'm')], ['Espessura', un(c.espessura, 2, 'm')], ['Mesma seção na jusante', c.mesmaSecaoJusante === false ? 'Não' : (c.tipo ? 'Sim' : '')], ['Estado do corpo', chipEstado(txt(c.estadoCorpo || c.conservacao)), 1], ['Observações', txt(c.observacoes)]])}</table>`)}
        ${cartao('Bocas', `<table class="kv"><tr><th></th><td class="cab2">Montante <span class="bar">|</span> Jusante</td></tr>${linhas([['Tipo', mesmoTipo ? esc(txt(mont.tipo)) + ' (ambas)' : par(mont.tipo, jus.tipo), 1], ['Material', par(mont.material, jus.material), 1], ['Estado', par(mont.estado, jus.estado, chipEstado), 1], ['Obstrução', (+mont.obstrucaoPct > 0 || +jus.obstrucaoPct > 0) ? par(mont, jus, b => +b.obstrucaoPct > 0 ? `<span class="chip urg">${esc(nf(b.obstrucaoPct, 0))} %</span>` : '—') : '', 1], ['Dissipador', par(mont.dissipador, jus.dissipador), 1], ['Outro dispositivo', par(mont.dispOutro, jus.dispOutro), 1]])}</table>`)}
      </div><div>
        ${cartao('Seção transversal (croqui)', `<div class="secao">${croqui ? `<div class="croq">${croqui}</div>` : ''}<div class="secao-t"><b>${esc(secaoTxt)}</b><span>${esc([c.formato, c.material, c.tipo].filter(Boolean).join(' · '))}</span>${m.larguraEntrada || m.alturaEntrada ? `<span>Entrada: ${esc(nf(m.larguraEntrada, 2))} × ${esc(nf(m.alturaEntrada, 2))} m</span>` : ''}${m.larguraSaida || m.alturaSaida ? `<span>Saída: ${esc(nf(m.larguraSaida, 2))} × ${esc(nf(m.alturaSaida, 2))} m</span>` : ''}</div></div>`)}
        ${cartao('Medições', `<table class="kv">${linhas([['Comprimento', un(m.comprimentoBueiro, 2, 'm')], ['Entrada (A × L)', m.alturaEntrada || m.larguraEntrada ? nf(m.alturaEntrada, 2) + ' m × ' + nf(m.larguraEntrada, 2) + ' m' : ''], ['Saída (A × L)', m.alturaSaida || m.larguraSaida ? nf(m.alturaSaida, 2) + ' m × ' + nf(m.larguraSaida, 2) + ' m' : ''], ['Declividade', un(m.declividade, 2, '%')], ['Cota entrada → saída', m.cotaEntrada != null && m.cotaEntrada !== '' ? nf(m.cotaEntrada, 3) + ' m → ' + nf(m.cotaSaida, 3) + ' m' : ''], ['Recobrimento', un(m.recobrimento, 2, 'm')], ['Largura da pista', un(m.larguraPista, 2, 'm')], ['Largura do acostamento', un(m.larguraAcostamento, 2, 'm')], ['Nível d’água', un(m.nivelAgua, 2, 'm')], ['Esconsidade', un(m.esconsidade, 1, '°')], ['Observações', txt(m.observacoes)]])}${trechos ? trechos.map((t, i) => `<tr><th>Trecho ${i + 1} (caixa no meio)</th><td>L = ${esc(nf(t.s1 - t.s0, 2))} m · i = ${esc(nf(t.decl, 2))} %</td></tr>`).join('') : ''}</table>`)}
      </div></div>
      ${hid}
      ${cartao('Diagnóstico', `<table class="kv larga">${linhas([['Prioridade', prio ? `<span class="chip ${urg ? 'urg' : 'med'}">${esc(prio)}</span>` : '', 1], ['Observação (local e acesso)', obsCampo], ['Observação (funcionamento)', obsFunc]])}</table>${nec.length ? `<div class="srv"><small>Serviços necessários</small><div>${nec.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div></div>` : ''}`)}
    </div>${rodape}</div>`;

    /* ---- página 3: prancha girada ---- */
    const temPr = BU.Prancha.temDados(l);
    const p3 = temPr ? `<div class="pag">${cab}<div class="corpo"><h3 class="tit"><i></i>Prancha do levantamento <small>planta, perfil e detalhes (original A1 ANTT)</small></h3><div class="rot"><div class="rot-i">${BU.Prancha.gerarSVG(l)}</div></div></div>${rodape}</div>` : '';

    /* ---- pontos topográficos (2 colunas, até 80 por página) ---- */
    const pts = l.pontos || [], POR = 80, mkTab = arr => `<table class="pts"><thead><tr><th>ID</th><th>X (Norte)</th><th>Y (Leste)</th><th>Z</th><th>Código</th></tr></thead><tbody>${arr.map(p => `<tr><td>${esc(p.id)}</td><td>${esc(p.x)}</td><td>${esc(p.y)}</td><td>${esc(p.z)}</td><td class="${/GTZ/i.test(p.codigo || '') ? 'g' : ''}">${esc(p.codigo)}</td></tr>`).join('')}</tbody></table>`;
    let p4 = '';
    for (let i = 0; i < pts.length; i += POR) {
      const ch = pts.slice(i, i + POR), meio = Math.ceil(ch.length / 2);
      p4 += `<div class="pag">${cab}<div class="corpo"><h3 class="tit"><i></i>Pontos topográficos <small>${pts.length} pontos · ${esc(utm || 'UTM')} · cotas em m${pts.length > POR ? ' · ' + (i / POR + 1) + '/' + Math.ceil(pts.length / POR) : ''}</small></h3><div class="duas pts2">${mkTab(ch.slice(0, meio))}${mkTab(ch.slice(meio))}</div></div>${rodape}</div>`;
    }

    /* ---- registro fotográfico ---- */
    const pats = (l.patologias || []).length ? cartao('Patologias', (l.patologias || []).map((p, i) => `<table class="kv"><tr><th>${i + 1}. ${esc(p.tipo || 'Sem tipo')}</th><td>${esc([p.local, p.gravidade && 'gravidade ' + String(p.gravidade).toLowerCase()].filter(Boolean).join(' · '))}${p.obs ? '<br><span class="peq">' + esc(p.obs) + '</span>' : ''}</td></tr></table>`).join('')) : (l.semPatologias ? cartao('Patologias', '<p class="vazio">Sem patologias aparentes.</p>') : '');
    const pend = (() => { try { return BU.App.pendencias(l); } catch (e) { return []; } })();
    let p5 = '';
    const PF = 8;
    for (let i = 0; i < demais.length; i += PF) {
      const ch = demais.slice(i, i + PF);
      p5 += `<div class="pag">${cab}<div class="corpo"><h3 class="tit"><i></i>Registro fotográfico <small>${fotos.length} foto${fotos.length === 1 ? '' : 's'} (foto 0 na capa)</small></h3><div class="grade-f">${ch.map((f, k) => `<figure><span class="n">${i + k + 1}</span><img src="${f.dataUrl}" alt=""><figcaption><b>${esc(tituloFoto(f))}</b><small>${esc(subFoto(f))}</small></figcaption></figure>`).join('')}</div></div>${rodape}</div>`;
    }
    const pFim = (pats || pend.length) ? `<div class="pag">${cab}<div class="corpo">${pats}${pend.length ? cartao('Pendências', `<ul class="pend">${pend.map(p => `<li>${esc(p.t)}</li>`).join('')}</ul>`) : ''}</div>${rodape}</div>` : '';

    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relatório ${esc(codigo)}</title><style>
:root{--ink:#18181b;--ac:#fc603a;--mut:#71717a;--ln:#e4e4e7}
*{box-sizing:border-box}body{margin:0;background:#d4d4d8;font:12px/1.4 Inter,"Segoe UI",Arial,Helvetica,sans-serif;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pag{width:210mm;min-height:296.5mm;margin:10px auto;background:#fff;display:flex;flex-direction:column;box-shadow:0 2px 10px #0003;break-after:page;overflow:hidden}
.corpo{flex:1;padding:6mm 14mm 4mm}
header.capa{background:var(--ink);color:#fff;display:flex;justify-content:space-between;align-items:center;padding:7mm 14mm;border-bottom:1.6mm solid var(--ac)}
.cab-l{display:flex;align-items:center;gap:5mm}.cab-l small{display:block;font-size:8px;letter-spacing:.14em;color:#d4d4d8}.cab-l b{font-size:17px}
.sep{width:.6mm;height:11mm;background:var(--ac)}.logo{height:11mm;filter:brightness(0) invert(1)}.logo-t{font-size:22px}
.cab-r{text-align:right}.cab-r b{display:block;font-size:17px;color:var(--ac)}.cab-r small{font-size:9.5px;color:#e4e4e7}
header.topo{background:var(--ink);color:#fff;display:flex;align-items:center;gap:5mm;padding:4.5mm 14mm;border-bottom:1.2mm solid var(--ac);font-size:10px}.topo .logo{height:7mm}.topo span{flex:1}.topo b{color:var(--ac);font-size:12px}
footer{margin:0 14mm 6mm;padding-top:2mm;border-top:1px solid var(--ln);display:flex;justify-content:space-between;color:var(--mut);font-size:9px}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:3.5mm;margin:2mm 0 4mm}.kpis4{display:grid;grid-template-columns:repeat(4,1fr);gap:3.5mm;padding:3mm 3.5mm}
.kpi{border:1px solid var(--ln);background:#fafafa;border-radius:2.2mm;padding:2.6mm 3.4mm}.kpi small{display:block;font-size:7.5px;letter-spacing:.1em;color:var(--mut)}.kpi b{font-size:14px}.kpi em{font-weight:500;font-size:10px;color:var(--mut);font-style:normal}
.kpi.urg{background:var(--ac);border-color:var(--ac);color:#fff}.kpi.urg small{color:#fff}
.obs{background:#fff7ed;border-left:1.2mm solid var(--ac);border-radius:1.5mm;padding:2.6mm 4mm;margin-bottom:4mm}.obs small{font-size:8px;letter-spacing:.1em;font-weight:700;color:#b4300c}.obs p{margin:1mm 0 0;font-size:11px}
.duas{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm;align-items:start}
.cart{border:1px solid var(--ln);border-radius:2.4mm;margin-bottom:4mm;overflow:hidden;break-inside:avoid}
.cart h2{margin:0;background:#f4f4f5;border-bottom:1px solid var(--ln);padding:2.4mm 3.5mm;font-size:10px;letter-spacing:.09em;text-transform:uppercase;display:flex;align-items:center;gap:2mm}
.cart h2 i,.tit i{width:1mm;height:4mm;background:var(--ac);display:inline-block;border-radius:.4mm}
table{border-collapse:collapse;width:100%}.kv th,.kv td{padding:1.9mm 3.5mm;text-align:left;vertical-align:top;border-bottom:1px solid #f0f0f2;font-size:11px}.kv tr:last-child th,.kv tr:last-child td{border-bottom:0}
.kv th{width:42%;font-weight:400;color:#52525b}.kv td{font-weight:700}.kv.larga th{width:36%}.bar{color:var(--mut);font-weight:400}.cab2{color:#52525b}
.peq{font-weight:400;font-size:10.5px;color:#3f3f46}
.chip{display:inline-block;border-radius:5mm;padding:.2mm 2mm;font-size:9px;font-weight:700}.chip.ok{background:#dcfce7;color:#166534}.chip.med{background:#fef3c7;color:#92400e}.chip.ruim{background:#fee2e2;color:#991b1b}.chip.urg{background:var(--ac);color:#fff}
.secao{display:flex;gap:4mm;align-items:center;padding:3.5mm}.croq{width:38mm;flex:none}.croq svg{width:100%;height:auto;display:block}.secao-t{display:flex;flex-direction:column;gap:.8mm;font-size:11px}.secao-t b{font-size:13px;color:#c2410c}
.srv{padding:2mm 3.5mm 3.5mm}.srv small{display:block;color:var(--mut);font-size:9px;margin-bottom:1.6mm}.tag{display:inline-block;border:1px solid var(--ac);color:#c2410c;border-radius:5mm;padding:.6mm 3mm;font-size:10px;font-weight:600;margin:0 1.6mm 1.6mm 0}
.vazio{margin:0;padding:3mm 3.5mm;color:var(--mut)}.pend{margin:0;padding:3mm 3.5mm 3mm 8mm}
.capa-foto{margin:0;border:1px solid var(--ln);border-radius:2.4mm;overflow:hidden;background:var(--ink)}.capa-foto img{width:100%;max-height:76mm;object-fit:contain;display:block;background:var(--ink)}
figcaption{background:#fff;padding:2mm 3.5mm;display:flex;flex-direction:column;font-size:10px}figcaption small{color:var(--mut);font-size:9px}
.tit{font-size:13px;margin:1mm 0 4mm;display:flex;align-items:center;gap:2.4mm}.tit small{font-weight:400;color:var(--mut);font-size:10px}
.rot{width:182mm;height:252mm;position:relative}.rot-i{position:absolute;left:0;top:0;width:252mm;height:178mm;transform-origin:0 0;transform:translateY(252mm) rotate(-90deg);border:1px solid var(--ln)}.rot-i svg{width:100%;height:100%;display:block}
.pts{font-size:8.6px}.pts th{background:var(--ink);color:#fff;text-align:left;padding:1.2mm 1.6mm}.pts td{padding:.7mm 1.6mm;border-bottom:1px solid #f0f0f2;font-variant-numeric:tabular-nums}.pts tbody tr:nth-child(even) td{background:#fafafa}.pts td.g{color:var(--ac);font-weight:700}.pts2{gap:3mm}
.grade-f{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.grade-f figure{margin:0;position:relative;border:1px solid var(--ln);border-radius:2mm;overflow:hidden;background:var(--ink);break-inside:avoid}.grade-f img{width:100%;height:50mm;object-fit:contain;display:block}.n{position:absolute;left:2mm;top:2mm;background:var(--ac);color:#fff;border-radius:50%;width:5.6mm;height:5.6mm;font-size:9px;font-weight:700;display:flex;align-items:center;justify-content:center}
.btn{position:fixed;top:10px;right:14px;z-index:9;background:var(--ac);color:#fff;border:0;border-radius:8px;padding:10px 14px;font-size:14px;font-weight:700;cursor:pointer}
@media print{body{background:#fff}.pag{margin:0;box-shadow:none;width:auto;height:296.4mm;min-height:0}.btn{display:none}@page{size:A4 portrait;margin:0}}
</style></head><body>
<button class="btn" onclick="window.print()">Imprimir / salvar PDF</button>
${p1}${p2}${p3}${p4}${p5}${pFim}</body></html>`;
    return new Blob([html], { type: 'text/html;charset=utf-8' });
  }

  /* ---------- ações ---------- */
  const base = l => U.nomeArquivo(l.codigo);
  async function gerar(tipo, l) {
    if (tipo === 'csv') return { blob: gerarCSV(l), nome: `DADOS-${base(l)}.csv` };
    if (tipo === 'txt') {
      if (!l.pontos.length) throw new Error('Nenhum ponto cadastrado');
      return { blob: new Blob([BU.Pontos.textoTXT(l)], { type: 'text/plain;charset=utf-8' }), nome: `PONTOS-${base(l)}.txt` };
    }
    if (tipo === 'antt') return { blob: new Blob([await BU.Antt.gerarHTML(l)], { type: 'text/html;charset=utf-8' }), nome: `FICHA-ANTT-${base(l)}.html` };
    const fotos = await fotosDe(l);
    if (tipo === 'json') return { blob: gerarJSON(l, fotos), nome: `LEVANTAMENTO-${base(l)}.json` };
    return { blob: gerarRelatorio(l, fotos), nome: `RELATORIO-${base(l)}.html` };
  }
  async function executar(tipo, l) {
    try {
      await BU.App.salvarAtual({ forcar: true });
      const r = await gerar(tipo, l);
      if (tipo === 'relatorio' || tipo === 'antt') {
        const url = URL.createObjectURL(r.blob), w = window.open(url, '_blank');
        if (!w) { U.baixar(r.blob, r.nome); UI.toast('Arquivo baixado. Abra-o para imprimir ou salvar em PDF.'); }
        else setTimeout(() => URL.revokeObjectURL(url), 120000);
      } else { U.baixar(r.blob, r.nome); UI.toast('Arquivo gerado: ' + r.nome); }
    } catch (e) { UI.toast('Não foi possível exportar: ' + (e && e.message || e), 'erro'); }
  }
  async function compartilhar(l) {
    if (!navigator.share) { UI.toast('Este navegador não compartilha arquivos. Use os botões de baixar.', 'aviso'); return; }
    const k = await UI.escolher('Compartilhar arquivo', '<p>Qual arquivo enviar?</p>', [
      { k: 'antt', label: 'Ficha padrão ANTT', cls: 'primary' }, { k: 'relatorio', label: 'Relatório (HTML)' }, { k: 'json', label: 'JSON completo (com fotos)' }, { k: 'csv', label: 'CSV dos dados' }, { k: 'txt', label: 'TXT dos pontos' }, { k: 'x', label: 'Cancelar' }]);
    if (!k || k === 'x') return;
    try {
      await BU.App.salvarAtual({ forcar: true });
      const r = await gerar(k, l), f = new File([r.blob], r.nome, { type: r.blob.type.split(';')[0] });
      if (navigator.canShare && !navigator.canShare({ files: [f] })) { U.baixar(r.blob, r.nome); UI.toast('Compartilhamento indisponível; arquivo baixado.', 'aviso'); return; }
      await navigator.share({ files: [f], title: r.nome });
    } catch (e) { if (e && e.name !== 'AbortError') UI.toast('Não foi possível compartilhar: ' + (e.message || e), 'erro'); }
  }

  function painelHTML() {
    return `<div class="card"><h3>Exportar</h3><div class="col2">
      <button type="button" class="btn primary" data-ex="antt">Ficha padrão ANTT</button>
      <button type="button" class="btn" data-ex="relatorio">Gerar relatório</button>
      <button type="button" class="btn" data-ex="json">Exportar JSON</button>
      <button type="button" class="btn" data-ex="csv">Exportar CSV</button>
      <button type="button" class="btn" data-ex="txt">Exportar TXT (pontos)</button>
      <button type="button" class="btn" data-ex="croqui">Imagem da prancha</button>
      <button type="button" class="btn" data-ex="compartilhar">Compartilhar arquivo</button></div>
      <p class="muted small"><b>Ficha padrão ANTT:</b> relatório de drenagem em uma folha, no modelo da concessionária, com as logos. Abra e use “Imprimir / salvar PDF”. O relatório completo reúne tudo, com planta, perfil, quadro de dados, pontos e fotos. Abra e use “Imprimir / salvar PDF”. O JSON inclui as fotos e serve de backup.</p></div>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ex]'); if (!b) return;
    const l = BU.App.cur(); if (!l) return;
    const a = b.dataset.ex;
    if (a === 'compartilhar') compartilhar(l);
    else if (a === 'croqui') { if (BU.Prancha.temDados(l)) BU.Prancha.exportarPNG(l); else BU.Secao.exportarPNG(l); }
    else executar(a, l);
  });

  /* ---------- backup geral e restauração ---------- */
  async function backupTudo() {
    const todos = await DB.listar();
    if (!todos.length) { UI.toast('Nada para exportar'); return; }
    UI.toast('Gerando backup…');
    const fotosDados = [];
    for (const l of todos) for (const f of await fotosDe(l)) fotosDados.push({ id: f.meta.id, dataUrl: f.dataUrl });
    const env = { app: 'cadastro-bueiros', versaoSchema: 1, exportadoEm: U.agoraISO(), levantamentos: todos, fotosDados };
    U.baixar(new Blob([JSON.stringify(env)], { type: 'application/json' }), `bueiros-backup-${U.stamp()}.json`);
  }
  async function restaurar(file) {
    let env;
    try { env = JSON.parse(await new Promise((ok, er) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => er(fr.error); fr.readAsText(file); })); }
    catch (e) { UI.toast('Arquivo inválido: não é um JSON', 'erro'); return; }
    const lista = env.levantamentos || (env.levantamento ? [env.levantamento] : null);
    if (env.app !== 'cadastro-bueiros' || !lista) { UI.toast('Este JSON não é um backup do app', 'erro'); return; }
    const ok = await UI.confirmar(`Restaurar ${lista.length} levantamento(s)? Os que já existem neste aparelho não são sobrescritos: entram como cópia.`, { titulo: 'Restaurar backup', ok: 'Restaurar' });
    if (!ok) return;
    const fotos = new Map((env.fotosDados || []).map(f => [f.id, f.dataUrl]));
    const existentes = new Set((await DB.listar()).map(x => x.id));
    let n = 0;
    for (const o of lista) {
      const l = BU.App.normalizar(o);
      if (existentes.has(l.id)) { l.id = U.uid(); l.codigo = (l.codigo || 'Sem código') + ' (restaurado)'; }
      const novas = [];
      for (const f of l.fotos) {
        const du = fotos.get(f.id); if (!du) continue;
        const nid = existentes.has(o.id) ? U.uid() : f.id;
        await DB.salvarFoto({ id: nid, levantamentoId: l.id, tipo: 'image/jpeg', blob: dataURLParaBlob(du), criadoEm: U.agoraISO() });
        novas.push({ ...f, id: nid });
      }
      l.fotos = novas; await DB.salvar(l); n++;
    }
    UI.toast(`${n} levantamento(s) restaurado(s)`); BU.App.irParaLista();
  }

  BU.Export = { painelHTML, backupTudo, restaurar, gerar, _relatorio: gerarRelatorio };
})();

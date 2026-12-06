/* ===================== Módulo: Relatórios Gerenciais ===================== */
const Relatorios = {
  subtabs: [
    { key: 'rebanho', label: 'Rebanho' },
    { key: 'compras', label: 'Compras' },
    { key: 'financeiro', label: 'Financeiro' }
  ],

  render(container, sub) {
    if (!Api.configurado()) {
      container.innerHTML = `<div class="empty-state">Conecte o app ao banco de dados primeiro.</div>`;
      return;
    }
    sub = sub || 'rebanho';
    const titulos = { rebanho: 'Como está o rebanho', compras: 'Para onde o dinheiro está indo', financeiro: 'Receita x despesa e evolução das vendas' };
    container.innerHTML = `
      <div class="hello-bar">
        <div class="hello-title">📊 Relatórios</div>
        <div class="hello-sub" style="text-transform:none;">${titulos[sub] || titulos.rebanho}</div>
      </div>
      <div id="relatoriosCorpo"></div>`;
    const corpo = container.querySelector('#relatoriosCorpo');
    const map = {
      rebanho: () => this.renderRebanho(corpo),
      compras: () => this.renderCompras(corpo),
      financeiro: () => this.renderFinanceiro(corpo)
    };
    (map[sub] || map.rebanho)();
  },

  /* ---------- Utilidades de agregação ---------- */
  ultimosMeses(n) {
    const meses = [];
    const hoje = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      meses.push(d.toISOString().slice(0, 7));
    }
    return meses;
  },
  labelMes(iso) {
    const nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const [y, m] = iso.split('-');
    return nomes[Number(m) - 1] + '/' + y.slice(2);
  },
  // onBarClick(label, indice), quando passado, deixa cada barra clicável — abre o detalhe de
  // quais registros formam aquele total (this.abrirDetalheLinha). `indice` serve pros gráficos
  // em que o rótulo mostrado (ex: "Jan/24") não é a própria chave usada pra filtrar os dados
  // (ex: "2024-01") — quem chama usa o índice pra pegar a chave original na lista de origem.
  barChart(titulo, entries, fmt, onBarClick) {
    const max = entries.length ? Math.max(...entries.map(e => Number(e[1]) || 0), 1) : 1;
    const idBase = 'barChart_' + Math.random().toString(36).slice(2, 8);
    if (onBarClick) {
      // O HTML retornado ainda não está no documento quando esta função roda (só entra depois
      // que o template literal que a chamou terminar e for atribuído a algum innerHTML) — um
      // setTimeout(0) garante que a ligação dos cliques rode só depois disso.
      setTimeout(() => {
        const elChart = document.getElementById(idBase);
        if (!elChart) return;
        elChart.querySelectorAll('[data-bar-idx]').forEach(el => {
          el.addEventListener('click', () => onBarClick(entries[Number(el.dataset.barIdx)][0], Number(el.dataset.barIdx)));
        });
      }, 0);
    }
    return `
      <div class="chart-card">
        <h3 class="section-title">${Utils.escapeHtml(titulo)}</h3>
        <div class="bar-chart" id="${idBase}">
          ${entries.length ? entries.map(([label, val], i) => `
            <div class="bar-row" ${onBarClick ? `data-bar-idx="${i}" style="cursor:pointer;"` : ''}>
              <div class="bar-label">${Utils.escapeHtml(label)}</div>
              <div class="bar-track"><div class="bar-fill" style="width:${(Number(val) / max * 100).toFixed(1)}%"></div></div>
              <div class="bar-value">${fmt ? fmt(val) : val}</div>
            </div>`).join('') : '<div class="empty-state">Sem dados ainda.</div>'}
        </div>
      </div>`;
  },

  // Modal de detalhe aberto ao clicar numa barra: mostra os registros que compõem aquele
  // total, cada um clicável pra abrir direto na tela/formulário de origem.
  abrirDetalheLinha(titulo, linhas) {
    if (!linhas.length) { Utils.toast('Nenhum registro encontrado para essa barra.'); return; }
    const box = UI.abrirInfo({ titulo, html: '<div id="relDetalheLista"></div>' });
    UI.renderList(box.querySelector('#relDetalheLista'), {
      data: linhas,
      emptyText: 'Nenhum registro encontrado.',
      onCardClick: (l) => { if (l.onAbrir) l.onAbrir(); },
      renderCard: (l) => `
        <div class="rec-title">${Utils.escapeHtml(l.titulo || '-')}</div>
        <div class="rec-row">
          <span>${l.data ? Utils.fmtData(l.data) : '-'}</span>
          ${l.sub ? `<span>${Utils.escapeHtml(l.sub)}</span>` : ''}
          <span><b>${l.valorFmt != null ? l.valorFmt : ''}</b></span>
        </div>`
    });
  },

  // Igual abrirDetalheLinha, mas separa os registros em grupos (ex: Receitas / Despesas),
  // cada um recolhido por padrão — pra clicar e expandir só o que interessa, em vez de uma
  // lista única enorme com tudo misturado. grupos: [{ titulo, linhas, totalFmt? }].
  abrirDetalheAgrupado(titulo, grupos) {
    const comDados = grupos.filter(g => g.linhas.length);
    if (!comDados.length) { Utils.toast('Nenhum registro encontrado.'); return; }
    const html = comDados.map((g, i) => `
      <details class="categoria-produtos">
        <summary class="section-title">${Utils.escapeHtml(g.titulo)} (${g.linhas.length})${g.totalFmt ? ' · ' + g.totalFmt : ''}</summary>
        <div class="rec-list" data-grupo-detalhe="${i}"></div>
      </details>`).join('');
    const box = UI.abrirInfo({ titulo, html });
    comDados.forEach((g, i) => {
      UI.renderList(box.querySelector(`[data-grupo-detalhe="${i}"]`), {
        data: g.linhas,
        onCardClick: (l) => { if (l.onAbrir) l.onAbrir(); },
        renderCard: (l) => `
          <div class="rec-title">${Utils.escapeHtml(l.titulo || '-')}</div>
          <div class="rec-row">
            <span>${l.data ? Utils.fmtData(l.data) : '-'}</span>
            ${l.sub ? `<span>${Utils.escapeHtml(l.sub)}</span>` : ''}
            <span><b>${l.valorFmt != null ? l.valorFmt : ''}</b></span>
          </div>`
      });
    });
  },

  // Gráfico de colunas duplas (R$ e US$ lado a lado, cada moeda na sua própria escala — os
  // valores não são comparáveis em altura entre si, só a evolução de cada um ao longo dos anos).
  // US$ de cada venda é derivado na hora (valor_total / cotacao_dolar do próprio registro); vendas
  // sem cotação de dólar lançada só entram no total em R$, não têm como virar US$.
  graficoEvolucaoVendas(vendas, anoDestaque) {
    const porAno = {};
    vendas.forEach(v => {
      const ano = (v.data_venda || '').slice(0, 4);
      if (!ano) return;
      porAno[ano] = porAno[ano] || { brl: 0, usd: 0, temUsd: false };
      porAno[ano].brl += Number(v.valor_total || 0);
      if (v.cotacao_dolar) { porAno[ano].usd += Number(v.valor_total || 0) / Number(v.cotacao_dolar); porAno[ano].temUsd = true; }
    });
    const anos = Object.keys(porAno).sort();
    const idBase = 'graficoVendas_' + Math.random().toString(36).slice(2, 8);
    if (!anos.length) {
      return `<div class="chart-card"><h3 class="section-title">Evolução das vendas (R$ e US$)</h3><div class="bar-chart"><div class="empty-state">Nenhuma venda lançada ainda.</div></div></div>`;
    }
    const maxBrl = Math.max(...anos.map(a => porAno[a].brl), 1);
    const maxUsd = Math.max(...anos.map(a => porAno[a].usd), 1);

    setTimeout(() => {
      const el = document.getElementById(idBase);
      if (!el) return;
      el.querySelectorAll('[data-ano-venda]').forEach(col => {
        col.addEventListener('click', () => {
          const ano = col.dataset.anoVenda;
          this.abrirDetalheLinha('Vendas em ' + ano, vendas.filter(v => (v.data_venda || '').slice(0, 4) === ano).map(v => ({
            titulo: v.comprador || v.produto || '(venda)',
            sub: v.produto || '-',
            data: v.data_venda,
            valorFmt: Utils.fmtMoeda(v.valor_total) + (v.cotacao_dolar ? ' · US$ ' + Utils.fmtNum(Number(v.valor_total || 0) / Number(v.cotacao_dolar), 2) : ''),
            onAbrir: () => Compras.abrirFormVenda(v)
          })));
        });
      });
    }, 0);

    return `
      <div class="chart-card chart-card-full">
        <h3 class="section-title">Evolução das vendas (R$ e US$)</h3>
        <div class="bar-chart" id="${idBase}">
          <div class="grafico-vendas-legenda">
            <span><span class="legenda-dot brl"></span>Reais (R$)</span>
            <span><span class="legenda-dot usd"></span>Dólares (US$)</span>
          </div>
          <div class="grafico-vendas-anual">
            ${anos.map(a => `
              <div class="grafico-vendas-col ${anoDestaque && a === anoDestaque ? 'selecionado' : ''}" data-ano-venda="${a}">
                <div class="grafico-vendas-valores">
                  <span class="brl">${Utils.fmtMoeda(porAno[a].brl)}</span>
                  ${porAno[a].temUsd ? `<span class="usd">US$ ${Utils.fmtNum(porAno[a].usd, 0)}</span>` : ''}
                </div>
                <div class="grafico-vendas-barras">
                  <div class="grafico-vendas-barra brl" style="height:${(porAno[a].brl / maxBrl * 100).toFixed(1)}%"></div>
                  <div class="grafico-vendas-barra usd" style="height:${porAno[a].temUsd ? (porAno[a].usd / maxUsd * 100).toFixed(1) : 0}%"></div>
                </div>
                <div class="grafico-vendas-ano">${a}</div>
              </div>`).join('')}
          </div>
        </div>
      </div>`;
  },

  // Colunas duplas de receita/despesa por ano OU por mês, com o saldo (receita - despesa)
  // escrito em cima de cada par — verde quando positivo, vermelho quando negativo.
  // `chaves` são as chaves reais usadas pra buscar nos dois objetos (ex: "2024" ou "2024-03");
  // `labelFn` (opcional) formata o que aparece embaixo da coluna (ex: "Mar/24"), sem mudar a
  // chave usada no clique. onColClick(chave) abre o detalhe dos lançamentos daquele período.
  graficoReceitaDespesaSaldo(titulo, chaves, receitaPorChave, despesaPorChave, onColClick, labelFn, chaveDestaque) {
    if (!chaves.length) return '';
    const max = Math.max(...chaves.map(c => Math.max(receitaPorChave[c] || 0, despesaPorChave[c] || 0)), 1);
    const idBase = 'graficoRxD_' + Math.random().toString(36).slice(2, 8);

    setTimeout(() => {
      const el = document.getElementById(idBase);
      if (!el) return;
      if (onColClick) {
        el.querySelectorAll('[data-chave-rxd]').forEach(col => {
          col.addEventListener('click', () => onColClick(col.dataset.chaveRxd));
        });
      }
      // Saldo (receita - despesa) também como linha contínua sobre as barras — dá pra ver a
      // tendência do resultado de um olhar só, em vez de ter que comparar barra a barra.
      this._desenharLinha(el, chaves.map(c => (Number(receitaPorChave[c]) || 0) - (Number(despesaPorChave[c]) || 0)), { zerada: true });
    }, 0);

    return `
      <div class="chart-card chart-card-full">
        <h3 class="section-title">${Utils.escapeHtml(titulo)}</h3>
        <div class="bar-chart" id="${idBase}">
          <div class="grafico-vendas-legenda">
            <span><span class="legenda-dot receita"></span>Receita</span>
            <span><span class="legenda-dot despesa"></span>Despesa</span>
            <span><span class="legenda-dot linha-saldo"></span>Saldo</span>
          </div>
          <div class="grafico-vendas-anual">
            ${chaves.map(c => {
              const receita = receitaPorChave[c] || 0;
              const despesa = despesaPorChave[c] || 0;
              const saldo = receita - despesa;
              return `
              <div class="grafico-vendas-col ${chaveDestaque && c === chaveDestaque ? 'selecionado' : ''}" ${onColClick ? `data-chave-rxd="${c}"` : ''}>
                <div class="grafico-vendas-valores">
                  <span class="saldo ${saldo >= 0 ? 'pos' : 'neg'}">${Utils.fmtMoeda(saldo)}</span>
                </div>
                <div class="grafico-vendas-barras">
                  <div class="grafico-vendas-barra receita" style="height:${(receita / max * 100).toFixed(1)}%" title="Receita: ${Utils.fmtMoeda(receita)}"></div>
                  <div class="grafico-vendas-barra despesa" style="height:${(despesa / max * 100).toFixed(1)}%" title="Despesa: ${Utils.fmtMoeda(despesa)}"></div>
                </div>
                <div class="grafico-vendas-ano">${Utils.escapeHtml(labelFn ? labelFn(c) : c)}</div>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>`;
  },

  // Desenha uma linha (reta contínua) sobre um gráfico de colunas já renderizado (ex: o saldo
  // por cima das barras de receita/despesa, ou a própria linha de um lineChart). Mede a posição
  // real de cada coluna no DOM em vez de calcular por CSS, então funciona igual não importa a
  // largura de cada coluna ou quantas cabem na tela. zerada=true centraliza no meio (valores
  // negativos descem, positivos sobem — caso do saldo); zerada=false parte da base (caso de uma
  // série só positiva, como "nascimentos por mês").
  _desenharLinha(elChart, valores, opts) {
    opts = opts || {};
    const wrap = elChart.querySelector('.grafico-vendas-anual');
    if (!wrap || valores.length < 2) return;
    // Precisa virar o offsetParent ANTES de medir offsetTop/offsetLeft das colunas — senão a
    // medida sai relativa a um ancestral posicionado lá em cima na página (ex: o <body>), bem
    // longe da posição real do gráfico, e a linha aparece desenhada fora do lugar.
    wrap.style.position = 'relative';
    const cols = Array.from(wrap.querySelectorAll('.grafico-vendas-col'));
    const barrasRef = cols[0] && cols[0].querySelector('.grafico-vendas-barras');
    if (!barrasRef) return;
    const topRel = barrasRef.offsetTop;
    const heightRel = barrasRef.offsetHeight;
    const totalW = wrap.scrollWidth;
    const pad = 8;

    let pontosY;
    if (opts.zerada) {
      const maxAbs = Math.max(...valores.map(v => Math.abs(v)), 1);
      pontosY = valores.map(v => heightRel / 2 - (v / maxAbs) * (heightRel / 2 - pad));
    } else {
      const max = Math.max(...valores, 1);
      pontosY = valores.map(v => heightRel - pad - (v / max) * (heightRel - pad * 2));
    }
    const pontosX = cols.map(col => col.offsetLeft + col.offsetWidth / 2);

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'grafico-linha-overlay');
    svg.setAttribute('width', totalW);
    svg.setAttribute('height', heightRel);
    svg.style.top = topRel + 'px';

    if (opts.zerada) {
      const zero = document.createElementNS(svgNS, 'line');
      zero.setAttribute('x1', 0); zero.setAttribute('x2', totalW);
      zero.setAttribute('y1', heightRel / 2); zero.setAttribute('y2', heightRel / 2);
      zero.setAttribute('class', 'linha-zero');
      svg.appendChild(zero);
    } else if (opts.preencher !== false) {
      const poly = document.createElementNS(svgNS, 'polygon');
      const pts = pontosX.map((x, i) => x + ',' + pontosY[i]).join(' ');
      poly.setAttribute('points', `${pontosX[0]},${heightRel} ${pts} ${pontosX[pontosX.length - 1]},${heightRel}`);
      poly.setAttribute('class', 'linha-area');
      svg.appendChild(poly);
    }

    const poly = document.createElementNS(svgNS, 'polyline');
    poly.setAttribute('points', pontosX.map((x, i) => x + ',' + pontosY[i]).join(' '));
    poly.setAttribute('class', opts.zerada ? 'linha-saldo-traco' : 'linha-traco');
    svg.appendChild(poly);

    pontosX.forEach((x, i) => {
      const c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', pontosY[i]); c.setAttribute('r', 3.5);
      c.setAttribute('class', opts.zerada ? 'linha-saldo-ponto' : 'linha-ponto');
      svg.appendChild(c);
    });

    wrap.appendChild(svg);
  },

  // Gráfico de linha/área: uma série ao longo do tempo (ex: nascimentos por mês, gasto por
  // ano) — reaproveita a mesma grade de colunas dos gráficos de barra (mesmo espaçamento,
  // mesmo scroll horizontal), só que sem barra nenhuma: a "evolução" vira uma linha contínua,
  // desenhada depois que a grade entra no DOM (ver _desenharLinha).
  lineChart(titulo, entries, fmt, onPointClick) {
    const idBase = 'linha_' + Math.random().toString(36).slice(2, 8);
    if (!entries.length) {
      return `<div class="chart-card"><h3 class="section-title">${Utils.escapeHtml(titulo)}</h3><div class="bar-chart"><div class="empty-state">Sem dados ainda.</div></div></div>`;
    }
    setTimeout(() => {
      const el = document.getElementById(idBase);
      if (!el) return;
      if (onPointClick) {
        el.querySelectorAll('[data-ponto-idx]').forEach(it => {
          it.addEventListener('click', () => onPointClick(entries[Number(it.dataset.pontoIdx)][0], Number(it.dataset.pontoIdx)));
        });
      }
      this._desenharLinha(el, entries.map(([, v]) => Number(v) || 0), { zerada: false });
    }, 0);

    return `
      <div class="chart-card">
        <h3 class="section-title">${Utils.escapeHtml(titulo)}</h3>
        <div class="bar-chart" id="${idBase}">
          <div class="grafico-vendas-anual">
            ${entries.map(([label, val], i) => `
              <div class="grafico-vendas-col" ${onPointClick ? `data-ponto-idx="${i}" style="cursor:pointer;"` : ''}>
                <div class="grafico-vendas-valores"><span class="brl">${fmt ? fmt(val) : val}</span></div>
                <div class="grafico-vendas-barras"></div>
                <div class="grafico-vendas-ano">${Utils.escapeHtml(label)}</div>
              </div>`).join('')}
          </div>
        </div>
      </div>`;
  },

  // Gráfico de rosca (donut): composição de um total em partes (ex: rebanho por espécie,
  // gasto por categoria) — mais direto que barras pra mostrar "fatia do todo", com o total no
  // centro e a legenda já trazendo o percentual de cada parte.
  donutChart(titulo, entries, fmt, onSliceClick) {
    const idBase = 'donut_' + Math.random().toString(36).slice(2, 8);
    const total = entries.reduce((s, [, v]) => s + (Number(v) || 0), 0);
    if (!entries.length || !total) {
      return `<div class="chart-card"><h3 class="section-title">${Utils.escapeHtml(titulo)}</h3><div class="bar-chart"><div class="empty-state">Sem dados ainda.</div></div></div>`;
    }
    const cores = ['var(--green-600)', 'var(--blue-600)', 'var(--orange-600)', 'var(--purple-600)', 'var(--red-600)', 'var(--brown-700)', 'var(--green-900)', '#a3c9ad'];
    const raio = 54, espessura = 24;
    const circunferencia = 2 * Math.PI * raio;
    let acumulado = 0;
    const fatias = entries.map(([label, val], i) => {
      const fracao = (Number(val) || 0) / total;
      const comprimento = Math.max(fracao * circunferencia, 0);
      const dashoffset = -acumulado;
      acumulado += comprimento;
      return { label, val, fracao, comprimento, dashoffset, cor: cores[i % cores.length] };
    });

    if (onSliceClick) {
      setTimeout(() => {
        const el = document.getElementById(idBase);
        if (!el) return;
        el.querySelectorAll('[data-fatia-idx]').forEach(it => {
          it.addEventListener('click', () => onSliceClick(entries[Number(it.dataset.fatiaIdx)][0]));
        });
      }, 0);
    }

    // O valor total escrito no centro precisa caber no "buraco" da rosca (diâmetro = 2 ×
    // raio interno) — um total em R$ formatado (ex: "R$ 4.259.915,10") é bem mais largo que uma
    // contagem simples (ex: "25"), então a fonte encolhe quando o texto não cabe no espaço
    // disponível, em vez de vazar por cima do anel colorido.
    const totalFmt = fmt ? fmt(total) : String(total);
    const larguraDisponivel = (raio - espessura / 2) * 2 * 0.82;
    const larguraEstimada = totalFmt.length * 7.5;
    const fonteValor = larguraEstimada > larguraDisponivel ? Math.max(7, 13 * (larguraDisponivel / larguraEstimada)) : 13;

    return `
      <div class="chart-card">
        <h3 class="section-title">${Utils.escapeHtml(titulo)}</h3>
        <div class="bar-chart donut-chart" id="${idBase}">
          <svg viewBox="-6 -6 140 140" class="donut-svg">
            <circle cx="64" cy="64" r="${raio}" fill="none" stroke="var(--bg)" stroke-width="${espessura}"></circle>
            ${fatias.map((f, i) => `
              <circle cx="64" cy="64" r="${raio}" fill="none" stroke="${f.cor}" stroke-width="${espessura}"
                stroke-dasharray="${f.comprimento.toFixed(1)} ${(circunferencia - f.comprimento).toFixed(1)}"
                stroke-dashoffset="${f.dashoffset.toFixed(1)}"
                transform="rotate(-90 64 64)"
                ${onSliceClick ? `data-fatia-idx="${i}" style="cursor:pointer;"` : ''}>
                <title>${Utils.escapeHtml(f.label)}: ${fmt ? fmt(f.val) : f.val}</title>
              </circle>`).join('')}
            <text x="64" y="60" text-anchor="middle" class="donut-total-label">Total</text>
            <text x="64" y="78" text-anchor="middle" class="donut-total-valor" style="font-size:${fonteValor.toFixed(1)}px">${Utils.escapeHtml(totalFmt)}</text>
          </svg>
          <div class="donut-legenda">
            ${fatias.map((f, i) => `
              <div class="donut-legenda-item" ${onSliceClick ? `data-fatia-idx="${i}" style="cursor:pointer;"` : ''}>
                <span class="donut-dot" style="background:${f.cor}"></span>
                <span class="donut-legenda-label">${Utils.escapeHtml(f.label)}</span>
                <span class="donut-legenda-valor">${fmt ? fmt(f.val) : f.val} · ${(f.fracao * 100).toFixed(1)}%</span>
              </div>`).join('')}
          </div>
        </div>
      </div>`;
  },

  /* ---------- Relatório: Rebanho ---------- */
  renderRebanho(container) {
    const animais = Api.list('animais');
    const ativos = animais.filter(a => (a.situacao || 'Ativo') === 'Ativo');
    const partos = Api.list('partos');
    const movs = Api.list('mov_rebanho');

    const hoje = Utils.hoje();
    const ha12m = Utils.somarDias(hoje, -365);

    const nascimentos12m = partos.filter(p => p.data_parto && p.data_parto >= ha12m);
    const mortes12m = movs.filter(m => m.tipo === 'Saída' && ['Morte', 'Abate'].includes(m.motivo) && m.data >= ha12m);
    const vendas12m = movs.filter(m => m.tipo === 'Saída' && m.motivo === 'Venda' && m.data >= ha12m);

    const femeasBovinas = animais.filter(a => a.especie === 'Bovina' && a.sexo === 'F').length;
    const taxaNatalidade = femeasBovinas ? (nascimentos12m.length / femeasBovinas * 100) : 0;

    const intervalos = Rebanho.intervalosPartos();
    const iepValores = Object.values(intervalos);
    const iepMedioDias = iepValores.length ? Math.round(iepValores.reduce((s, d) => s + d, 0) / iepValores.length) : null;

    const porCategoriaBovina = {};
    ativos.filter(a => a.especie === 'Bovina').forEach(a => {
      const c = a.categoria || 'Sem categoria';
      porCategoriaBovina[c] = (porCategoriaBovina[c] || 0) + 1;
    });

    const porEspecie = {};
    ativos.forEach(a => { const e = a.especie || 'Sem espécie'; porEspecie[e] = (porEspecie[e] || 0) + 1; });

    const porFazenda = {};
    ativos.forEach(a => { const f = a.fazenda || 'Sem fazenda'; porFazenda[f] = (porFazenda[f] || 0) + 1; });

    const meses = this.ultimosMeses(12);
    const nascPorMes = {};
    meses.forEach(m => nascPorMes[m] = 0);
    partos.forEach(p => {
      const m = (p.data_parto || '').slice(0, 7);
      if (m in nascPorMes) nascPorMes[m]++;
    });

    const motivosSaida = {};
    movs.filter(m => m.tipo === 'Saída' && m.data >= ha12m).forEach(m => {
      const mo = m.motivo || 'Outro';
      motivosSaida[mo] = (motivosSaida[mo] || 0) + 1;
    });

    const linhaAnimal = (a) => ({
      titulo: a.nome,
      sub: `${a.especie || '-'} · ${a.categoria || '-'} · ${a.sexo || '-'}`,
      data: a.nascimento,
      valorFmt: a.situacao || 'Ativo',
      onAbrir: () => Rebanho.abrirFormAnimal(a)
    });

    container.innerHTML = `
      <div class="cards-grid">
        <div class="stat-card"><div class="stat-label">Rebanho ativo</div><div class="stat-value">${ativos.length}</div></div>
        <div class="stat-card"><div class="stat-label">Nascimentos (12 meses)</div><div class="stat-value green">${nascimentos12m.length}</div></div>
        <div class="stat-card"><div class="stat-label">Mortes/Abates (12 meses)</div><div class="stat-value red">${mortes12m.length}</div></div>
        <div class="stat-card"><div class="stat-label">Vendas (12 meses)</div><div class="stat-value">${vendas12m.length}</div></div>
        <div class="stat-card"><div class="stat-label">Taxa de natalidade (12m)</div><div class="stat-value">${Utils.fmtNum(taxaNatalidade, 1)}%</div></div>
        <div class="stat-card"><div class="stat-label">IEP médio do rebanho</div><div class="stat-value">${iepMedioDias !== null ? (iepMedioDias / 30).toFixed(1) + ' meses' : '-'}</div></div>
      </div>

      <div class="charts-grid">
        ${this.donutChart('Rebanho por espécie', Object.entries(porEspecie).sort((a, b) => b[1] - a[1]), null, (esp) =>
          this.abrirDetalheLinha('Rebanho por espécie — ' + esp, ativos.filter(a => (a.especie || 'Sem espécie') === esp).map(linhaAnimal)))}
        ${Object.keys(porCategoriaBovina).length ? this.donutChart('Bovinos por categoria', Object.entries(porCategoriaBovina).sort((a, b) => b[1] - a[1]), null, (cat) =>
          this.abrirDetalheLinha('Bovinos por categoria — ' + cat, ativos.filter(a => a.especie === 'Bovina' && (a.categoria || 'Sem categoria') === cat).map(linhaAnimal))) : ''}
        ${this.barChart('Rebanho por fazenda', Object.entries(porFazenda).sort((a, b) => b[1] - a[1]), null, (faz) =>
          this.abrirDetalheLinha('Rebanho por fazenda — ' + faz, ativos.filter(a => (a.fazenda || 'Sem fazenda') === faz).map(linhaAnimal)))}
        ${this.lineChart('Nascimentos por mês (últimos 12 meses)', meses.map(m => [this.labelMes(m), nascPorMes[m]]), null, (label, idx) => {
          const mesIso = meses[idx];
          this.abrirDetalheLinha('Nascimentos em ' + this.labelMes(mesIso), partos.filter(p => (p.data_parto || '').slice(0, 7) === mesIso).map(p => ({
            titulo: Rebanho.nomeBezerro(p),
            sub: 'Mãe: ' + Rebanho.nomeAnimal(p.mae_id),
            data: p.data_parto,
            valorFmt: p.sexo_bezerro || '-',
            onAbrir: () => Rebanho.abrirFormParto(p)
          })));
        })}
        ${Object.keys(motivosSaida).length ? this.barChart('Saídas do rebanho por motivo (12 meses)', Object.entries(motivosSaida).sort((a, b) => b[1] - a[1]), null, (motivo) =>
          this.abrirDetalheLinha('Saídas por motivo — ' + motivo, movs.filter(m => m.tipo === 'Saída' && m.data >= ha12m && (m.motivo || 'Outro') === motivo).map(m => ({
            titulo: Rebanho.nomeAnimal(m.animal_id),
            sub: m.motivo || 'Outro',
            data: m.data,
            valorFmt: m.tipo,
            onAbrir: () => Rebanho.abrirFormMovimentacao(m)
          })))) : ''}
      </div>

      <div class="toolbar"><div></div><button class="btn btn-ghost" id="btnExportarRebanhoCsv">Exportar rebanho (CSV)</button></div>
    `;

    container.querySelector('#btnExportarRebanhoCsv').addEventListener('click', () => {
      const csv = Utils.csvDe(animais, [
        { label: 'Nome/Brinco', value: 'nome' },
        { label: 'Espécie', value: 'especie' },
        { label: 'Categoria', value: 'categoria' },
        { label: 'Sexo', value: 'sexo' },
        { label: 'Situação', value: r => r.situacao || 'Ativo' },
        { label: 'Fazenda', value: 'fazenda' },
        { label: 'Nascimento', value: 'nascimento' }
      ]);
      Utils.downloadArquivo('relatorio_rebanho.csv', csv, 'text/csv');
    });
  },

  /* ---------- Relatório: Compras ---------- */
  renderCompras(container) {
    // Compra com "Lançar no Financeiro" desmarcado (ex: duplicada de uma GTA de compra do
    // Rebanho) é só histórico — não entra em nenhum total/gráfico financeiro.
    const compras = Api.list('compras').filter(c => c.considerar_saida !== false);
    const itens = Api.list('itens_compra');
    const produtos = Api.list('produtos');
    const fornecedores = Api.list('fornecedores');
    const produtoById = {}; produtos.forEach(p => produtoById[p.id] = p);
    const fornecedorById = {}; fornecedores.forEach(f => fornecedorById[f.id] = f);

    const anos = Array.from(new Set(compras.map(c => (c.data || '').slice(0, 4)).filter(Boolean))).sort((a, b) => b.localeCompare(a));

    container.innerHTML = `
      <div class="filter-chips" id="filtroAnoRelComp">
        <button class="chip active" data-ano="todos">Todos os anos</button>
        ${anos.map(a => `<button class="chip" data-ano="${a}">${a}</button>`).join('')}
      </div>
      <div id="corpoRelComp"></div>`;

    let anoAtivo = 'todos';
    const corpo = container.querySelector('#corpoRelComp');

    const desenhar = () => {
      const comprasFiltradas = anoAtivo === 'todos' ? compras : compras.filter(c => (c.data || '').slice(0, 4) === anoAtivo);
      const idsFiltrados = new Set(comprasFiltradas.map(c => c.id));
      const itensFiltrados = itens.filter(i => idsFiltrados.has(i.compra_id));

      const totalPeriodo = comprasFiltradas.reduce((s, c) => s + Number(c.valor_total || 0), 0);
      const ticketMedio = comprasFiltradas.length ? totalPeriodo / comprasFiltradas.length : 0;
      const fornecedoresUsados = new Set(comprasFiltradas.map(c => c.fornecedor_id).filter(Boolean)).size;

      const porAno = {};
      compras.forEach(c => { const a = (c.data || '').slice(0, 4) || 'Sem data'; porAno[a] = (porAno[a] || 0) + Number(c.valor_total || 0); });
      const anosOrdenadosAsc = Object.keys(porAno).sort();

      const porCentro = {};
      comprasFiltradas.forEach(c => { const f = c.fazenda || 'Sem centro de custo'; porCentro[f] = (porCentro[f] || 0) + Number(c.valor_total || 0); });

      const porFornecedor = {};
      comprasFiltradas.forEach(c => {
        const nome = (fornecedorById[c.fornecedor_id] && fornecedorById[c.fornecedor_id].nome) || '(sem fornecedor)';
        porFornecedor[nome] = (porFornecedor[nome] || 0) + Number(c.valor_total || 0);
      });
      const topFornecedores = Object.entries(porFornecedor).sort((a, b) => b[1] - a[1]).slice(0, 10);

      const porProdutoValor = {};
      const porProdutoQtd = {};
      itensFiltrados.forEach(i => {
        const nome = (produtoById[i.produto_id] && produtoById[i.produto_id].nome) || '(sem produto)';
        const valor = Number(i.quantidade || 0) * Number(i.valor_unitario || 0);
        porProdutoValor[nome] = (porProdutoValor[nome] || 0) + valor;
        porProdutoQtd[nome] = (porProdutoQtd[nome] || 0) + Number(i.quantidade || 0);
      });
      const topProdutosValor = Object.entries(porProdutoValor).sort((a, b) => b[1] - a[1]).slice(0, 10);

      const porCategoria = {};
      itensFiltrados.forEach(i => {
        const p = produtoById[i.produto_id];
        const cat = (p && p.categoria) || 'Sem categoria';
        const valor = Number(i.quantidade || 0) * Number(i.valor_unitario || 0);
        porCategoria[cat] = (porCategoria[cat] || 0) + valor;
      });
      const topCategorias = Object.entries(porCategoria).sort((a, b) => b[1] - a[1]);

      corpo.innerHTML = `
        <div class="cards-grid">
          <div class="stat-card"><div class="stat-label">Total comprado (${anoAtivo === 'todos' ? 'todos os anos' : anoAtivo})</div><div class="stat-value">${Utils.fmtMoeda(totalPeriodo)}</div></div>
          <div class="stat-card"><div class="stat-label">Nº de compras</div><div class="stat-value">${comprasFiltradas.length}</div></div>
          <div class="stat-card"><div class="stat-label">Ticket médio por compra</div><div class="stat-value">${Utils.fmtMoeda(ticketMedio)}</div></div>
          <div class="stat-card"><div class="stat-label">Fornecedores no período</div><div class="stat-value">${fornecedoresUsados}</div></div>
        </div>

        ${(() => {
          const linhaCompra = (c) => ({
            titulo: (fornecedorById[c.fornecedor_id] && fornecedorById[c.fornecedor_id].nome) || '(sem fornecedor)',
            sub: c.tipo || '-',
            data: c.data,
            valorFmt: Utils.fmtMoeda(c.valor_total),
            onAbrir: () => Compras.abrirFormCompra(c)
          });
          const linhaItemCompra = (i) => {
            const c = Api.get('compras', i.compra_id);
            return {
              titulo: (produtoById[i.produto_id] && produtoById[i.produto_id].nome) || '(sem produto)',
              sub: c ? ((fornecedorById[c.fornecedor_id] && fornecedorById[c.fornecedor_id].nome) || '(sem fornecedor)') : '-',
              data: c ? c.data : null,
              valorFmt: Utils.fmtMoeda(Number(i.quantidade || 0) * Number(i.valor_unitario || 0)),
              onAbrir: () => c && Compras.abrirFormCompra(c)
            };
          };
          return `
            <div class="charts-grid">
              ${anosOrdenadosAsc.length > 1 ? this.lineChart('Gasto por ano', anosOrdenadosAsc.map(a => [a, porAno[a]]), Utils.fmtMoeda, (ano) =>
                this.abrirDetalheLinha('Gasto por ano — ' + ano, compras.filter(c => ((c.data || '').slice(0, 4) || 'Sem data') === ano).map(linhaCompra))) : ''}
              ${this.donutChart('Gasto por centro de custo', Object.entries(porCentro).sort((a, b) => b[1] - a[1]), Utils.fmtMoeda, (faz) =>
                this.abrirDetalheLinha('Gasto por centro de custo — ' + faz, comprasFiltradas.filter(c => (c.fazenda || 'Sem centro de custo') === faz).map(linhaCompra)))}
              ${this.barChart('Top 10 fornecedores (valor comprado)', topFornecedores, Utils.fmtMoeda, (nome) =>
                this.abrirDetalheLinha('Compras — ' + nome, comprasFiltradas.filter(c => ((fornecedorById[c.fornecedor_id] && fornecedorById[c.fornecedor_id].nome) || '(sem fornecedor)') === nome).map(linhaCompra)))}
              ${this.barChart('Top 10 produtos (valor comprado)', topProdutosValor, Utils.fmtMoeda, (nome) =>
                this.abrirDetalheLinha('Compras do produto — ' + nome, itensFiltrados.filter(i => ((produtoById[i.produto_id] && produtoById[i.produto_id].nome) || '(sem produto)') === nome).map(linhaItemCompra)))}
              ${topCategorias.length ? this.donutChart('Gasto por categoria de produto', topCategorias, Utils.fmtMoeda, (cat) =>
                this.abrirDetalheLinha('Gasto por categoria — ' + cat, itensFiltrados.filter(i => ((produtoById[i.produto_id] && produtoById[i.produto_id].categoria) || 'Sem categoria') === cat).map(linhaItemCompra))) : ''}
            </div>
          `;
        })()}

        <div class="toolbar"><div></div><button class="btn btn-ghost" id="btnExportarComprasCsv">Exportar compras do período (CSV)</button></div>
      `;

      corpo.querySelector('#btnExportarComprasCsv').addEventListener('click', () => {
        const csv = Utils.csvDe(comprasFiltradas, [
          { label: 'Data', value: 'data' },
          { label: 'Fornecedor', value: r => (fornecedorById[r.fornecedor_id] && fornecedorById[r.fornecedor_id].nome) || '' },
          { label: 'Centro de custo', value: 'fazenda' },
          { label: 'Tipo', value: 'tipo' },
          { label: 'NF', value: 'nf' },
          { label: 'Valor total', value: 'valor_total' }
        ]);
        Utils.downloadArquivo(`relatorio_compras_${anoAtivo}.csv`, csv, 'text/csv');
      });
    };

    container.querySelectorAll('#filtroAnoRelComp .chip').forEach(chip => {
      chip.addEventListener('click', () => {
        container.querySelectorAll('#filtroAnoRelComp .chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        anoAtivo = chip.dataset.ano;
        desenhar();
      });
    });

    desenhar();
  },

  /* ---------- Relatório: Financeiro (Receitas x Despesas, visão geral) ----------
     Receita = Produção + Vendas; Despesa = Compras + Despesas (status Planejado/Cancelado
     ficam de fora — ainda não viraram gasto de verdade). Mesmas contas já usadas no resumo
     das 4 abas do Financeiro (Compras._resumoReceitaDespesa/_somaPeriodo), só que aqui dá
     pra olhar qualquer ano (ou todos) com mais detalhe: por mês, por fazenda, por categoria. */
  renderFinanceiro(container) {
    const producao = Api.list('producao');
    const vendas = Api.list('vendas');
    const compras = Api.list('compras').filter(c => c.considerar_saida !== false);
    const despesas = Api.list('despesas').filter(d => d.status !== 'Planejado' && d.status !== 'Cancelado');

    const anos = Array.from(new Set([
      ...producao.map(r => (r.data || '').slice(0, 4)),
      ...vendas.map(r => (r.data_venda || '').slice(0, 4)),
      ...compras.map(r => (r.data || '').slice(0, 4)),
      ...despesas.map(r => (r.data || '').slice(0, 4))
    ].filter(Boolean))).sort((a, b) => b.localeCompare(a));

    container.innerHTML = `
      <div class="filter-chips" id="filtroAnoRelFin">
        <button class="chip active" data-ano="todos">Todos os anos</button>
        ${anos.map(a => `<button class="chip" data-ano="${a}">${a}</button>`).join('')}
      </div>
      <div id="corpoRelFin"></div>`;

    let anoAtivo = 'todos';
    const corpo = container.querySelector('#corpoRelFin');

    const noPeriodo = (lista, campoData, ano) => ano === 'todos' ? lista : lista.filter(r => (r[campoData] || '').slice(0, 4) === ano);

    const desenhar = () => {
      const producaoP = noPeriodo(producao, 'data', anoAtivo);
      const vendasP = noPeriodo(vendas, 'data_venda', anoAtivo);
      const comprasP = noPeriodo(compras, 'data', anoAtivo);
      const despesasP = noPeriodo(despesas, 'data', anoAtivo);

      const receita = producaoP.reduce((s, r) => s + Number(r.valor_total || 0), 0) + vendasP.reduce((s, r) => s + Number(r.valor_total || 0), 0);
      const despesa = comprasP.reduce((s, r) => s + Number(r.valor_total || 0), 0) + despesasP.reduce((s, r) => s + Number(r.valor || 0), 0);
      const resultado = receita - despesa;
      const margem = receita ? (resultado / receita * 100) : 0;

      // Receita/Despesa por ano (sempre todos os anos conhecidos, pra ver a evolução — não
      // muda com o filtro, que só afeta os cartões e os detalhamentos abaixo).
      const receitaPorAno = {};
      const despesaPorAno = {};
      anos.forEach(a => { receitaPorAno[a] = 0; despesaPorAno[a] = 0; });
      producao.forEach(r => { const a = (r.data || '').slice(0, 4); if (a in receitaPorAno) receitaPorAno[a] += Number(r.valor_total || 0); });
      vendas.forEach(r => { const a = (r.data_venda || '').slice(0, 4); if (a in receitaPorAno) receitaPorAno[a] += Number(r.valor_total || 0); });
      compras.forEach(r => { const a = (r.data || '').slice(0, 4); if (a in despesaPorAno) despesaPorAno[a] += Number(r.valor_total || 0); });
      despesas.forEach(r => { const a = (r.data || '').slice(0, 4); if (a in despesaPorAno) despesaPorAno[a] += Number(r.valor || 0); });
      const anosAsc = anos.slice().sort();

      // Receita/Despesa por mês: com "Todos os anos" mostra os últimos 12 meses corridos;
      // com um ano específico selecionado, mostra Jan–Dez daquele ano — pra esse gráfico
      // também "virar" junto com o filtro, em vez de ficar sempre preso ao mês atual.
      const meses = anoAtivo === 'todos'
        ? this.ultimosMeses(12)
        : Array.from({ length: 12 }, (_, i) => anoAtivo + '-' + String(i + 1).padStart(2, '0'));
      const tituloGraficoMensal = 'Receita, despesa e saldo por mês' + (anoAtivo === 'todos' ? ' (últimos 12 meses)' : ' em ' + anoAtivo);
      const receitaPorMes = {}, despesaPorMes = {};
      meses.forEach(m => { receitaPorMes[m] = 0; despesaPorMes[m] = 0; });
      producao.forEach(r => { const m = (r.data || '').slice(0, 7); if (m in receitaPorMes) receitaPorMes[m] += Number(r.valor_total || 0); });
      vendas.forEach(r => { const m = (r.data_venda || '').slice(0, 7); if (m in receitaPorMes) receitaPorMes[m] += Number(r.valor_total || 0); });
      compras.forEach(r => { const m = (r.data || '').slice(0, 7); if (m in despesaPorMes) despesaPorMes[m] += Number(r.valor_total || 0); });
      despesas.forEach(r => { const m = (r.data || '').slice(0, 7); if (m in despesaPorMes) despesaPorMes[m] += Number(r.valor || 0); });

      // Despesa por categoria (categoria vem da Despesa; cada item de Compra usa a categoria
      // do produto) e por fazenda (receita e despesa), já no período filtrado.
      const produtos = Api.list('produtos');
      const produtoById = {}; produtos.forEach(p => produtoById[p.id] = p);
      const itensCompra = Api.list('itens_compra');
      const idsComprasP = new Set(comprasP.map(c => c.id));
      const porCategoria = {};
      despesasP.forEach(d => { const c = d.categoria || 'Sem categoria'; porCategoria[c] = (porCategoria[c] || 0) + Number(d.valor || 0); });
      itensCompra.filter(i => idsComprasP.has(i.compra_id)).forEach(i => {
        const p = produtoById[i.produto_id];
        const cat = (p && p.categoria) || 'Sem categoria';
        porCategoria[cat] = (porCategoria[cat] || 0) + Number(i.quantidade || 0) * Number(i.valor_unitario || 0);
      });
      const topCategoriasDespesa = Object.entries(porCategoria).sort((a, b) => b[1] - a[1]).slice(0, 10);

      const receitaPorFazenda = {}, despesaPorFazenda = {};
      producaoP.forEach(r => { const f = r.fazenda || 'Sem fazenda'; receitaPorFazenda[f] = (receitaPorFazenda[f] || 0) + Number(r.valor_total || 0); });
      vendasP.forEach(r => { const f = r.fazenda || 'Sem fazenda'; receitaPorFazenda[f] = (receitaPorFazenda[f] || 0) + Number(r.valor_total || 0); });
      comprasP.forEach(r => { const f = r.fazenda || 'Sem fazenda'; despesaPorFazenda[f] = (despesaPorFazenda[f] || 0) + Number(r.valor_total || 0); });
      despesasP.forEach(r => { const f = r.fazenda || 'Sem fazenda'; despesaPorFazenda[f] = (despesaPorFazenda[f] || 0) + Number(r.valor || 0); });

      corpo.innerHTML = `
        <div class="cards-grid">
          <div class="stat-card"><div class="stat-label">Receita (${anoAtivo === 'todos' ? 'todos os anos' : anoAtivo})</div><div class="stat-value green">${Utils.fmtMoeda(receita)}</div></div>
          <div class="stat-card"><div class="stat-label">Despesa (${anoAtivo === 'todos' ? 'todos os anos' : anoAtivo})</div><div class="stat-value red">${Utils.fmtMoeda(despesa)}</div></div>
          <div class="stat-card"><div class="stat-label">Resultado</div><div class="stat-value" style="color:${resultado >= 0 ? 'var(--green-700)' : 'var(--red-700,#c0392b)'}">${Utils.fmtMoeda(resultado)}</div></div>
          <div class="stat-card"><div class="stat-label">Margem</div><div class="stat-value">${Utils.fmtNum(margem, 1)}%</div></div>
        </div>

        ${(() => {
          const linhaProducao = (r) => ({ titulo: r.destinatario || '(produção)', sub: 'Produção', data: r.data, valorFmt: Utils.fmtMoeda(r.valor_total), onAbrir: () => Compras.abrirFormProducao(r) });
          const linhaVenda = (r) => ({ titulo: r.comprador || '(venda)', sub: 'Vendas', data: r.data_venda, valorFmt: Utils.fmtMoeda(r.valor_total), onAbrir: () => Compras.abrirFormVenda(r) });
          const linhaCompraFin = (r) => ({ titulo: this.nomeFornecedorRel(r.fornecedor_id), sub: 'Compras', data: r.data, valorFmt: Utils.fmtMoeda(r.valor_total), onAbrir: () => Compras.abrirFormCompra(r) });
          const linhaDespesaFin = (r) => ({ titulo: r.categoria || '(despesa)', sub: 'Despesas', data: r.data, valorFmt: Utils.fmtMoeda(r.valor), onAbrir: () => Compras.abrirFormDespesa(r) });
          const linhaItemCompraFin = (i) => {
            const c = Api.get('compras', i.compra_id);
            return { titulo: (produtoById[i.produto_id] && produtoById[i.produto_id].nome) || '(sem produto)', sub: 'Compras', data: c ? c.data : null, valorFmt: Utils.fmtMoeda(Number(i.quantidade || 0) * Number(i.valor_unitario || 0)), onAbrir: () => c && Compras.abrirFormCompra(c) };
          };

          return `
            <div class="charts-grid">
            ${anosAsc.length > 1 ? this.graficoReceitaDespesaSaldo('Receita, despesa e saldo por ano', anosAsc, receitaPorAno, despesaPorAno, (ano) =>
              this.abrirDetalheAgrupado('Receita e despesa em ' + ano, [
                {
                  titulo: 'Receitas',
                  totalFmt: Utils.fmtMoeda(receitaPorAno[ano]),
                  linhas: [
                    ...producao.filter(r => (r.data || '').slice(0, 4) === ano).map(linhaProducao),
                    ...vendas.filter(r => (r.data_venda || '').slice(0, 4) === ano).map(linhaVenda)
                  ]
                },
                {
                  titulo: 'Despesas',
                  totalFmt: Utils.fmtMoeda(despesaPorAno[ano]),
                  linhas: [
                    ...compras.filter(r => (r.data || '').slice(0, 4) === ano).map(linhaCompraFin),
                    ...despesas.filter(r => (r.data || '').slice(0, 4) === ano).map(linhaDespesaFin)
                  ]
                }
              ]), undefined, anoAtivo !== 'todos' ? anoAtivo : null) : ''}
            ${this.graficoEvolucaoVendas(vendas, anoAtivo !== 'todos' ? anoAtivo : null)}
            ${this.graficoReceitaDespesaSaldo(tituloGraficoMensal, meses, receitaPorMes, despesaPorMes, (mesIso) =>
              this.abrirDetalheAgrupado('Receita e despesa em ' + this.labelMes(mesIso), [
                {
                  titulo: 'Receitas',
                  totalFmt: Utils.fmtMoeda(receitaPorMes[mesIso]),
                  linhas: [
                    ...producao.filter(r => (r.data || '').slice(0, 7) === mesIso).map(linhaProducao),
                    ...vendas.filter(r => (r.data_venda || '').slice(0, 7) === mesIso).map(linhaVenda)
                  ]
                },
                {
                  titulo: 'Despesas',
                  totalFmt: Utils.fmtMoeda(despesaPorMes[mesIso]),
                  linhas: [
                    ...compras.filter(r => (r.data || '').slice(0, 7) === mesIso).map(linhaCompraFin),
                    ...despesas.filter(r => (r.data || '').slice(0, 7) === mesIso).map(linhaDespesaFin)
                  ]
                }
              ]), (mesIso) => this.labelMes(mesIso))}
            ${this.donutChart('Receita por fazenda', Object.entries(receitaPorFazenda).sort((a, b) => b[1] - a[1]), Utils.fmtMoeda, (faz) =>
              this.abrirDetalheLinha('Receita por fazenda — ' + faz, [
                ...producaoP.filter(r => (r.fazenda || 'Sem fazenda') === faz).map(linhaProducao),
                ...vendasP.filter(r => (r.fazenda || 'Sem fazenda') === faz).map(linhaVenda)
              ]))}
            ${this.donutChart('Despesa por fazenda', Object.entries(despesaPorFazenda).sort((a, b) => b[1] - a[1]), Utils.fmtMoeda, (faz) =>
              this.abrirDetalheLinha('Despesa por fazenda — ' + faz, [
                ...comprasP.filter(r => (r.fazenda || 'Sem fazenda') === faz).map(linhaCompraFin),
                ...despesasP.filter(r => (r.fazenda || 'Sem fazenda') === faz).map(linhaDespesaFin)
              ]))}
            ${topCategoriasDespesa.length ? this.donutChart('Despesa por categoria', topCategoriasDespesa, Utils.fmtMoeda, (cat) =>
              this.abrirDetalheLinha('Despesa por categoria — ' + cat, [
                ...despesasP.filter(d => (d.categoria || 'Sem categoria') === cat).map(linhaDespesaFin),
                ...itensCompra.filter(i => idsComprasP.has(i.compra_id) && ((produtoById[i.produto_id] && produtoById[i.produto_id].categoria) || 'Sem categoria') === cat).map(linhaItemCompraFin)
              ])) : ''}
            </div>
          `;
        })()}

        <div class="toolbar"><div></div><button class="btn btn-ghost" id="btnExportarFinCsv">Exportar resumo financeiro (CSV)</button></div>
      `;

      corpo.querySelector('#btnExportarFinCsv').addEventListener('click', () => {
        const linhas = [
          ...producaoP.map(r => ({ data: r.data, tipo: 'Receita', origem: 'Produção', descricao: r.destinatario || '', fazenda: r.fazenda || '', valor: Number(r.valor_total || 0) })),
          ...vendasP.map(r => ({ data: r.data_venda, tipo: 'Receita', origem: 'Vendas', descricao: r.comprador || '', fazenda: r.fazenda || '', valor: Number(r.valor_total || 0) })),
          ...comprasP.map(r => ({ data: r.data, tipo: 'Despesa', origem: 'Compras', descricao: this.nomeFornecedorRel(r.fornecedor_id), fazenda: r.fazenda || '', valor: -Number(r.valor_total || 0) })),
          ...despesasP.map(r => ({ data: r.data, tipo: 'Despesa', origem: 'Despesas', descricao: r.categoria || '', fazenda: r.fazenda || '', valor: -Number(r.valor || 0) }))
        ].sort((a, b) => (a.data || '').localeCompare(b.data || ''));
        const csv = Utils.csvDe(linhas, [
          { label: 'Data', value: 'data' },
          { label: 'Tipo', value: 'tipo' },
          { label: 'Origem', value: 'origem' },
          { label: 'Descrição', value: 'descricao' },
          { label: 'Fazenda', value: 'fazenda' },
          { label: 'Valor', value: 'valor' }
        ]);
        Utils.downloadArquivo(`relatorio_financeiro_${anoAtivo}.csv`, csv, 'text/csv');
      });
    };

    container.querySelectorAll('#filtroAnoRelFin .chip').forEach(chip => {
      chip.addEventListener('click', () => {
        container.querySelectorAll('#filtroAnoRelFin .chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        anoAtivo = chip.dataset.ano;
        desenhar();
      });
    });

    desenhar();
  },

  nomeFornecedorRel(id) {
    return Compras.nomeFornecedor(id);
  }
};

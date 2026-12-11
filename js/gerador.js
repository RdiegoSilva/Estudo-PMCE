// =====================================================
// GERADOR DE PROVAS EM PDF
// =====================================================
(function () {
  const $ = (id) => document.getElementById(id);

  const SUBJECTS = [
    'LÍNGUA PORTUGUESA', 'PORTUGUÊS', 'RACIOCÍNIO LÓGICO', 'ATUALIDADES', 'HISTÓRIA DO CEARÁ',
    'ATUALIDADES / HISTÓRIA DO CEARÁ', 'ADMINISTRAÇÃO PÚBLICA', 'ADMINISTRAÇÃO PÚBLICA / ÉTICA NO SERVIÇO PÚBLICO',
    'DIREITO CONSTITUCIONAL', 'DIREITOS HUMANOS', 'DIREITO PENAL MILITAR', 'DIREITO PENAL MILITAR / PROCESSO PENAL MILITAR',
    'DIREITO PENAL', 'DIREITO PENAL E PROCESSUAL PENAL', 'DIREITO PROCESSUAL PENAL', 'CRIMINOLOGIA', 'SEGURANÇA PÚBLICA'
  ];

  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/^NOCOES DE\s+/, '').replace(/[:.\-–]+$/, '').replace(/\s+/g, ' ').trim();
  const KNOWN = SUBJECTS.map(norm);

  // Troca caracteres que a fonte padrão do PDF não desenha
  const clean = (s) => s.replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-')
    .replace(/…/g, '...').replace(/[•·]/g, '-').replace(/[\u00a0\u2009\u200b]/g, ' ');

  function heading(line) {
    if (/^#+\s*\S/.test(line)) return line.replace(/^#+\s*/, '').trim();
    if (/^\d/.test(line) || line.length > 80) return null;
    const n = norm(line.replace(/^(mat[eé]ria|disciplina)\s*:\s*/i, ''));
    return KNOWN.includes(n) ? line.replace(/^(mat[eé]ria|disciplina)\s*:\s*/i, '').replace(/[:.\-–]+$/, '').trim().toUpperCase() : null;
  }

  // ---------- Leitura do texto ----------
  function parse(text, defSubject) {
    const secs = [];
    let cur = null, q = null, pending = [], blank = false;
    const newSec = (name) => { cur = { name, qs: [] }; secs.push(cur); q = null; pending = []; };

    text.replace(/\r/g, '').split('\n').forEach((raw) => {
      const line = raw.trim();
      if (!line) { blank = true; return; }
      const wasBlank = blank; blank = false;

      const h = heading(line);
      if (h) { newSec(h); return; }

      const mq = line.match(/^(\d{1,3})\s*[.)\-–]\s*(\S.*)/);
      const ma = line.match(/^\(?([A-Ea-e])\s*[).]\s+(\S.*)/) || line.match(/^\(([A-Ea-e])\)\s*(\S.*)/);

      if (mq) {
        if (!cur) newSec(defSubject || 'QUESTÕES GERAIS');
        q = { stem: mq[2], alts: [], ctx: pending.join(' '), orig: mq[1] };
        pending = [];
        cur.qs.push(q);
      } else if (ma && q) {
        q.alts.push({ l: ma[1].toUpperCase(), t: ma[2] });
      } else if (q && q.alts.length >= 2 && wasBlank) {
        pending.push(line);              // texto de apoio da próxima questão
      } else if (q && pending.length === 0) {
        if (q.alts.length) q.alts[q.alts.length - 1].t += ' ' + line;
        else q.stem += ' ' + line;
      } else {
        pending.push(line);              // texto antes da primeira questão
      }
    });
    return secs.filter((s) => s.qs.length);
  }

  const total = (secs) => secs.reduce((n, s) => n + s.qs.length, 0);

  // ---------- Geração do PDF ----------
  function buildPdf(secs, opt) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, H = 297, M = 18, CW = W - 2 * M, TOP = 22, BOTTOM = 20;
    const NAVY = [11, 42, 74], GOLD = [242, 183, 5], GREY = [243, 245, 248], INK = [20, 32, 46], MUTE = [100, 112, 126];
    let y = 0;

    const fill = (c) => doc.setFillColor(c[0], c[1], c[2]);
    const text = (c) => doc.setTextColor(c[0], c[1], c[2]);
    const newPage = () => { doc.addPage(); y = TOP; };
    const ensure = (h) => { if (y + h > H - BOTTOM) newPage(); };

    // Renumeração
    let n = 0;
    secs.forEach((s) => s.qs.forEach((q) => { n++; q.num = opt.renum ? n : parseInt(q.orig || n, 10); }));

    // ----- Capa / cabeçalho da página 1 -----
    fill(NAVY); doc.rect(0, 0, W, 44, 'F');
    fill(GOLD); doc.rect(0, 44, W, 2.2, 'F');
    text([255, 255, 255]); doc.setFont('helvetica', 'bold'); doc.setFontSize(22);
    doc.text(doc.splitTextToSize(clean(opt.title), CW)[0], M, 22);
    text(GOLD); doc.setFontSize(11.5); doc.setFont('helvetica', 'normal');
    doc.text(clean(opt.sub), M, 31);
    text([190, 205, 222]); doc.setFontSize(9.5);
    const nq = total(secs);
    doc.text(`${nq} ${nq === 1 ? 'questão' : 'questões'}  |  ${secs.length} ${secs.length === 1 ? 'matéria' : 'matérias'}`, M, 38);

    y = 56;
    // Campos de identificação
    text(INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text('Nome:', M, y);
    doc.text('Nota:', W - M - 40, y);
    doc.setDrawColor(150, 160, 172); doc.setLineWidth(0.3);
    doc.line(M + 13, y + 0.8, W - M - 46, y + 0.8);
    doc.line(W - M - 29, y + 0.8, W - M, y + 0.8);
    y += 11;

    // Sumário por matéria
    fill(GREY); doc.roundedRect(M, y, CW, 8 + secs.length * 6.2, 2, 2, 'F');
    text(NAVY); doc.setFontSize(10.5); doc.text('Matérias desta prova', M + 5, y + 6);
    let ry = y + 13, start = 1;
    doc.setFontSize(9.5);
    secs.forEach((s) => {
      const first = s.qs[0].num, last = s.qs[s.qs.length - 1].num;
      text(INK); doc.setFont('helvetica', 'bold'); doc.text(clean(s.name), M + 5, ry);
      text(MUTE); doc.setFont('helvetica', 'normal');
      doc.text(`${s.qs.length} ${s.qs.length === 1 ? 'questão' : 'questões'}  |  questões ${first} a ${last}`, W - M - 5, ry, { align: 'right' });
      ry += 6.2; start += s.qs.length;
    });
    y = ry + 2;
    text(MUTE); doc.setFont('helvetica', 'italic'); doc.setFontSize(9);
    doc.text('Leia com atenção. Marque apenas uma alternativa por questão.', M, y + 4);
    y += 12;

    // ----- Matérias e questões -----
    secs.forEach((s) => {
      ensure(30);
      fill(NAVY); doc.rect(M, y, CW, 9, 'F');
      fill(GOLD); doc.rect(M, y, 3, 9, 'F');
      text([255, 255, 255]); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5);
      doc.text(clean(s.name), M + 7, y + 6.1);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); text([190, 205, 222]);
      doc.text(`${s.qs.length} ${s.qs.length === 1 ? 'questão' : 'questões'}`, W - M - 4, y + 6, { align: 'right' });
      y += 15;

      s.qs.forEach((q) => {
        const lh = 5, NUMW = 10, ALTX = M + NUMW + 1;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
        const stem = doc.splitTextToSize(clean(q.stem), CW - NUMW);
        const alts = q.alts.map((a) => doc.splitTextToSize(clean(a.t), CW - NUMW - 9));
        doc.setFontSize(9.5);
        const ctx = q.ctx ? doc.splitTextToSize(clean(q.ctx), CW - 8) : [];
        const ctxH = ctx.length * 4.6 + (ctx.length ? 2 : 0);
        const altH = alts.reduce((t, l) => t + l.length * lh + 1.2, 0);
        const blockH = ctxH + stem.length * lh + altH + 4;
        if (blockH < 110) ensure(blockH);      // mantém a questão inteira na mesma página

        // Texto de apoio (quadro cinza)
        if (ctx.length) {
          doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
          ctx.forEach((ln) => {
            ensure(4.6);
            fill(GREY); doc.rect(M, y - 3.4, CW, 4.6, 'F');
            fill(GOLD); doc.rect(M, y - 3.4, 1.4, 4.6, 'F');
            text([60, 72, 86]); doc.text(ln, M + 4, y);
            y += 4.6;
          });
          y += 3;
        }

        // Enunciado
        doc.setFontSize(10.5);
        text(NAVY); doc.setFont('helvetica', 'bold');
        ensure(lh); doc.text(String(q.num).padStart(2, '0') + '.', M, y);
        text(INK); doc.setFont('helvetica', 'normal');
        stem.forEach((ln, i) => { if (i) ensure(lh); doc.text(ln, M + NUMW, y); y += lh; });
        y += 0.8;

        // Alternativas
        q.alts.forEach((a, i) => {
          alts[i].forEach((ln, k) => {
            ensure(lh);
            if (k === 0) { text(NAVY); doc.setFont('helvetica', 'bold'); doc.text(a.l + ')', ALTX, y); }
            text(INK); doc.setFont('helvetica', 'normal'); doc.text(ln, ALTX + 8, y);
            y += lh;
          });
          y += 1.2;
        });
        y += 4.5;
      });
      y += 3;
    });

    // ----- Folha de respostas -----
    if (opt.sheet) {
      newPage();
      fill(NAVY); doc.rect(M, y, CW, 11, 'F'); fill(GOLD); doc.rect(M, y, 3, 11, 'F');
      text([255, 255, 255]); doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
      doc.text('Folha de respostas', M + 7, y + 7.4);
      y += 18;
      text(MUTE); doc.setFont('helvetica', 'italic'); doc.setFontSize(9);
      doc.text('Preencha completamente o círculo da alternativa escolhida.', M, y); y += 8;

      const COLS = 3, colW = CW / COLS, rowH = 8;
      secs.forEach((s) => {
        ensure(22);
        fill(GREY); doc.rect(M, y - 4.5, CW, 7, 'F'); fill(GOLD); doc.rect(M, y - 4.5, 1.4, 7, 'F');
        text(NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
        doc.text(clean(s.name), M + 4, y); y += 8;

        const perCol = Math.ceil(s.qs.length / COLS);
        let rowY = y;
        for (let r = 0; r < perCol; r++) {
          ensure(rowH);
          if (y > rowY) rowY = y; else rowY = y;
          for (let c = 0; c < COLS; c++) {
            const q = s.qs[c * perCol + r];
            if (!q) continue;
            const x = M + c * colW;
            text(INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
            doc.text(String(q.num).padStart(2, '0'), x + 6, y + 0.8, { align: 'right' });
            ['A', 'B', 'C', 'D', 'E'].forEach((L, i) => {
              const cx = x + 12.5 + i * 7.6;
              doc.setDrawColor(NAVY[0], NAVY[1], NAVY[2]); doc.setLineWidth(0.3);
              doc.circle(cx, y - 0.7, 2.5);
              text(MUTE); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
              doc.text(L, cx, y + 0.2, { align: 'center' });
            });
          }
          y += rowH;
        }
        y += 4;
      });
    }

    // ----- Cabeçalho e rodapé das páginas -----
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); text(MUTE);
      if (p > 1) {
        doc.text(clean(opt.title), M, 11);
        doc.setDrawColor(GOLD[0], GOLD[1], GOLD[2]); doc.setLineWidth(0.6); doc.line(M, 13.5, W - M, 13.5);
      }
      doc.setDrawColor(220, 226, 233); doc.setLineWidth(0.2); doc.line(M, H - 13, W - M, H - 13);
      doc.text(clean(opt.sub), M, H - 8);
      doc.text(`Página ${p} de ${pages}`, W - M, H - 8, { align: 'right' });
    }
    return doc;
  }

  // ---------- Interface ----------
  const SAMPLE = `LÍNGUA PORTUGUESA
1. Assinale a alternativa em que a concordância verbal está de acordo com a norma culta.
A) Fazem dois anos que ele partiu.
B) Houve muitos problemas durante a prova.
C) Haviam várias pessoas na fila.
D) Devem haver soluções simples.
E) Fazem muitos anos que não o vejo.

2. A palavra "rapidamente", em "Ele respondeu rapidamente", classifica-se como:
A) adjetivo.
B) advérbio.
C) substantivo.
D) pronome.
E) conjunção.

DIREITO CONSTITUCIONAL
3. Segundo o art. 144 da Constituição Federal, integra a segurança pública:
A) a Agência Brasileira de Inteligência.
B) o Ministério Público.
C) a Polícia Rodoviária Federal.
D) a Defensoria Pública.
E) a Advocacia-Geral da União.

RACIOCÍNIO LÓGICO
Em uma sala há 12 policiais. Cada um cumpre plantão de 6 horas por dia, em revezamento.

4. Quantas horas de policiamento são cumpridas por dia, no total?
A) 48
B) 60
C) 72
D) 84
E) 96`;

  function setMsg(t, kind) { const m = $('genMsg'); m.textContent = t; m.className = 'gen__msg' + (kind ? ' is-' + kind : ''); }

  function updateStats() {
    const secs = parse($('genText').value, $('genDefault').value);
    const st = $('genStats'), q = total(secs);
    if (!q) { st.className = 'gen__stats'; st.textContent = 'Nenhuma questão detectada ainda.'; return; }
    st.className = 'gen__stats is-ok';
    st.innerHTML = `<b>${q}</b> ${q === 1 ? 'questão' : 'questões'} em <b>${secs.length}</b> ${secs.length === 1 ? 'matéria' : 'matérias'}: ` +
      secs.map((s) => `${s.name.toLowerCase()} (${s.qs.length})`).join(', ');
  }

  function generate() {
    if (!window.jspdf) { setMsg('Não foi possível carregar a biblioteca de PDF. Verifique sua conexão e recarregue a página.', 'err'); return; }
    const secs = parse($('genText').value, $('genDefault').value);
    if (!total(secs)) { setMsg('Cole o texto com as questões numeradas (1., 2., 3.) para gerar o PDF.', 'err'); return; }
    try {
      const title = $('genTitle').value.trim() || 'Prova';
      const doc = buildPdf(secs, { title, sub: $('genSub').value.trim() || 'Polícia Militar do Ceará', renum: $('genRenum').checked, sheet: $('genSheet').checked });
      const slug = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'prova';
      doc.save(`${slug}.pdf`);
      setMsg(`PDF gerado com ${total(secs)} questões.`, 'ok');
    } catch (e) {
      console.error(e);
      setMsg('Ocorreu um erro ao gerar o PDF. Confira o texto e tente de novo.', 'err');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!$('genText')) return;
    let t;
    $('genText').addEventListener('input', () => { clearTimeout(t); t = setTimeout(updateStats, 250); });
    $('genDefault').addEventListener('change', updateStats);
    $('genBtn').addEventListener('click', generate);
    $('genSample').addEventListener('click', () => { $('genText').value = SAMPLE; updateStats(); setMsg(''); });
    $('genClear').addEventListener('click', () => { $('genText').value = ''; updateStats(); setMsg(''); $('genText').focus(); });
  });
})();

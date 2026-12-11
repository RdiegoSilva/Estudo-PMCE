// ===== Cronograma (baseado no Cronograma.pdf) =====
const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const schedule = {
  Segunda: { morning: 'Língua Portuguesa / Interpretação de Texto', afternoon: 'Raciocínio Lógico', night: 'Revisão e simulado: Português e Raciocínio Lógico' },
  Terça:   { morning: 'Atualidades / História do Ceará', afternoon: 'Administração Pública / Ética no Serviço Público', night: 'Revisão e simulado: Atualidades, História do Ceará e Administração Pública' },
  Quarta:  { morning: 'Direito Constitucional', afternoon: 'Direitos Humanos', night: 'Revisão e simulado: Direito Constitucional e Direitos Humanos' },
  Quinta:  { morning: 'Direito Penal Militar / Processo Penal Militar', afternoon: 'Direito Penal e Processual Penal', night: 'Revisão e simulado: Direito Penal Militar e Processo Penal' },
  Sexta:   { morning: 'Criminologia', afternoon: 'Segurança Pública', night: 'Revisão e simulado: Criminologia e Segurança Pública' },
  Sábado:  { morning: 'Simulado', afternoon: 'Simulado', night: 'Revisão geral de toda a semana' },
  Domingo: { morning: 'Livre ou revisão do conteúdo mais difícil', afternoon: 'Livre ou revisão do conteúdo mais difícil', night: 'Simulado geral com base nas matérias da semana' }
};

const $ = (id) => document.getElementById(id);
const todayName = () => DAYS[new Date().getDay()];

// ===== Dia selecionado =====
function showDay(name) {
  const d = schedule[name];
  if (!d) return;
  const isToday = name === todayName();
  $('dayTitle').textContent = isToday ? `Hoje, ${name.toLowerCase()}` : name;
  $('morningStudy').textContent = d.morning;
  $('afternoonStudy').textContent = d.afternoon;
  $('nightStudy').textContent = d.night;
  document.querySelectorAll('.week button').forEach((b) => {
    const on = b.dataset.day === name;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', on);
  });
}

function buildWeek() {
  const week = $('week');
  const order = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  order.forEach((name) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.day = name;
    b.setAttribute('role', 'tab');
    if (name === todayName()) b.classList.add('is-today');
    b.innerHTML = `<span>${name.slice(0, 3)}</span><small>${schedule[name].morning.split(' / ')[0].split(':')[0]}</small>`;
    b.addEventListener('click', () => showDay(name));
    week.appendChild(b);
  });
}

// ===== Progresso das matérias (salvo no navegador) =====
const KEY = 'pmce-progresso';
function loadDone() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function saveDone(obj) {
  try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch { /* sem armazenamento */ }
}
function initProgress() {
  const boxes = document.querySelectorAll('.list input[type="checkbox"]');
  const done = loadDone();
  const update = () => {
    const n = [...boxes].filter((b) => b.checked).length;
    $('progressFill').style.width = (n / boxes.length * 100) + '%';
    $('progressText').textContent = `${n} de ${boxes.length} matérias estudadas`;
  };
  boxes.forEach((b) => {
    b.checked = !!done[b.dataset.k];
    b.addEventListener('change', () => {
      done[b.dataset.k] = b.checked;
      saveDone(done);
      update();
    });
  });
  update();
}

document.addEventListener('DOMContentLoaded', () => {
  buildWeek();
  showDay(todayName());
  initProgress();
});

// =====================================================
// ANIMAÇÕES E EFEITOS
// =====================================================
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  document.addEventListener('DOMContentLoaded', () => {
    // 1) Fundo animado do hero
    const hero = document.querySelector('.hero');
    if (hero) {
      const fx = document.createElement('div');
      fx.className = 'hero__fx';
      fx.innerHTML = '<span class="orb orb--1"></span><span class="orb orb--2"></span><span class="orb orb--3"></span>';
      hero.prepend(fx);
    }

    // 2) Barra de rolagem + topbar + link atual do menu
    const bar = document.createElement('div');
    bar.className = 'scrollbar';
    document.body.prepend(bar);
    const topbar = document.querySelector('.topbar');
    const links = [...document.querySelectorAll('.nav a')];
    const sections = links.map((a) => document.querySelector(a.getAttribute('href')));
    let ticking = false;
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      topbar.classList.toggle('is-scrolled', scrollY > 20);
      let cur = -1;
      sections.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.35) cur = i; });
      links.forEach((a, i) => a.classList.toggle('is-current', i === cur));
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();

    // 3) Aparecer ao rolar, com atraso em sequência
    const targets = document.querySelectorAll('.section__head, .week button, .group, .progress, .doc, .tips li, .tools .btn, .section > .btn');
    const groupCount = new Map();
    targets.forEach((el) => {
      const p = el.parentElement;
      const i = groupCount.get(p) || 0;
      groupCount.set(p, i + 1);
      el.style.setProperty('--i', i);
      el.classList.add('reveal');
    });
    if (reduce || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-in'));
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
      }, { threshold: 0.15 });
      targets.forEach((el) => io.observe(el));
    }

    // 4) Animação ao trocar de dia na semana
    const today = document.querySelector('.today');
    const title = document.getElementById('dayTitle');
    document.querySelectorAll('.week button').forEach((b) => {
      b.addEventListener('click', () => {
        [today, title].forEach((el) => { el.classList.remove('is-swapping'); void el.offsetWidth; el.classList.add('is-swapping'); });
        document.getElementById('inicio').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      });
    });

    // 5) Confete ao concluir todas as matérias
    const boxes = [...document.querySelectorAll('.list input[type="checkbox"]')];
    boxes.forEach((b) => b.addEventListener('change', () => {
      if (b.checked && boxes.every((x) => x.checked)) celebrate();
    }));
  });

  function celebrate() {
    if (reduce) return;
    const colors = ['#f2b705', '#1f5fa8', '#ffffff', '#7fb1ea', '#ffd84d'];
    for (let i = 0; i < 90; i++) {
      const c = document.createElement('span');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px');
      c.style.setProperty('--rot', (Math.random() * 900 - 450) + 'deg');
      c.style.animationDuration = 2.2 + Math.random() * 2 + 's';
      c.style.animationDelay = Math.random() * 0.6 + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 5500);
    }
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = 'Parabéns! Você estudou todas as matérias. Agora faça um simulado.';
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 600); }, 4500);
  }
})();

(function () {
  const slides = [...document.querySelectorAll('.slide')];
  const deck = document.getElementById('deck');
  const count = document.getElementById('count');
  const bar = document.getElementById('progress');
  let i = Math.min(Math.max(parseInt(location.hash.slice(1), 10) - 1 || 0, 0), slides.length - 1);
  const show = (n) => {
    i = Math.min(Math.max(n, 0), slides.length - 1);
    slides.forEach((s, k) => s.classList.toggle('active', k === i));
    count.textContent = `${i + 1} / ${slides.length}`;
    bar.style.width = `${((i + 1) / slides.length) * 100}%`;
    history.replaceState(null, '', `#${i + 1}`);
  };
  const fit = () => {
    const s = Math.min((innerWidth - 48) / 1280, (innerHeight - 76) / 720);
    deck.style.transform = `translate(-50%, -50%) scale(${Math.max(s, 0.3)})`;
  };
  document.getElementById('prev').onclick = () => show(i - 1);
  document.getElementById('next').onclick = () => show(i + 1);
  addEventListener('keydown', (e) => {
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); show(i + 1); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); show(i - 1); }
    if (e.key === 'Home') show(0);
    if (e.key === 'End') show(slides.length - 1);
  });
  addEventListener('resize', fit);
  addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1), 10) - 1; if (n !== i && !Number.isNaN(n)) show(n); });
  fit();
  show(i);
})();

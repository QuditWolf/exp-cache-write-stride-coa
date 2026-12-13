(function () {
  const ids = [...document.querySelectorAll('.sec')].map((s) => s.dataset.sec);
  function show() {
    const id = ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'aim';
    document.querySelectorAll('.sec').forEach((s) => s.classList.toggle('active', s.dataset.sec === id));
    document.querySelectorAll('.side a').forEach((a) => a.classList.toggle('active', a.dataset.sec === id));
    document.body.classList.remove('nav-open');
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', show);
  show();
  document.querySelectorAll('[data-quiz]').forEach((qz) => {
    const score = qz.querySelector('[data-score]');
    qz.querySelector('[data-submit]').addEventListener('click', () => {
      let right = 0, total = 0;
      qz.querySelectorAll('.q').forEach((q) => {
        total++;
        const c = q.dataset.correct;
        const sel = q.querySelector('input:checked');
        q.querySelectorAll('.opt').forEach((o) => {
          const v = o.querySelector('input').value;
          o.classList.toggle('correct', v === c);
          o.classList.toggle('wrong', !!sel && sel.value === v && v !== c);
        });
        if (sel && sel.value === c) right++;
      });
      qz.classList.add('done');
      score.textContent = `Score: ${right} / ${total}`;
      score.style.color = right === total ? 'var(--ok)' : right >= total / 2 ? 'var(--ink)' : 'var(--bad)';
    });
    qz.querySelector('[data-reset]').addEventListener('click', () => {
      qz.classList.remove('done'); score.textContent = '';
      qz.querySelectorAll('input').forEach((i) => (i.checked = false));
      qz.querySelectorAll('.opt').forEach((o) => o.classList.remove('correct', 'wrong'));
    });
  });
})();

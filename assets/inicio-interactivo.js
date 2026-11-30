(() => {
  // Both views use the amounts already present in the illustrative reports.
  function readAmount(text) {
    const match = text.trim().match(/^([−-])?\$([\d,]+(?:\.\d+)?)(K)?$/i);
    if (!match) return NaN;
    const [, negative, amount, thousands] = match;
    return Number(amount.replaceAll(',', '')) * (thousands ? 1000 : 1) * (negative ? -1 : 1);
  }

  const utility = document.querySelector('.report-utility');
  const unitControls = document.querySelector('.report-units');
  if (utility && unitControls) {
    const cells = Array.from(utility.querySelectorAll('dd'));
    const amounts = cells.map(cell => cell.textContent.trim());
    const values = amounts.map(readAmount);
    const sales = values[0];
    if (sales > 0 && values.every(Number.isFinite)) {
      const percent = new Intl.NumberFormat('es-MX', { style: 'percent', maximumFractionDigits: 1 });
      const units = unitControls.querySelectorAll('button');
      units.forEach(button => {
        button.addEventListener('click', () => {
          const showShare = button.dataset.utilityUnit === 'share';
          cells.forEach((cell, index) => {
            cell.textContent = showShare ? percent.format(values[index] / sales) : amounts[index];
          });
          units.forEach(unit => unit.setAttribute('aria-pressed', String(unit === button)));
        });
      });
      unitControls.hidden = false;
    }
  }

  const forecast = document.querySelector('.report-forecast');
  const optionTemplate = document.getElementById('projection-option');
  if (forecast && optionTemplate) {
    const months = Array.from(forecast.querySelectorAll('tbody tr'), row => {
      const cells = Array.from(row.cells, cell => cell.textContent.trim());
      const [name, sales, profit, tax] = cells;
      return { name, sales, profit, tax, amount: readAmount(tax || '') };
    });

    if (months.length && months.every(month => month.amount > 0 && Number.isFinite(month.amount))) {
      const max = Math.max(...months.map(month => month.amount));
      const chart = forecast.querySelector('.projection-explorer');
      const bars = chart.querySelector('.projection-bars');
      const detail = chart.querySelector('.projection-detail');

      function selectMonth(month) {
        detail.textContent = `${month.name} · Ventas ${month.sales} · Utilidad ${month.profit}`;
      }

      months.forEach((month, index) => {
        const option = optionTemplate.content.firstElementChild.cloneNode(true);
        const input = option.querySelector('input');
        input.checked = index === 0;
        option.style.setProperty('--bar-height', `${month.amount / max * 100}%`);
        option.querySelector('.projection-month').textContent = month.name;
        option.querySelector('.projection-value').textContent = month.tax;
        input.addEventListener('change', () => {
          if (input.checked) selectMonth(month);
        });
        bars.append(option);
      });
      selectMonth(months[0]);
      chart.hidden = false;
    }
  }

  if (typeof IntersectionObserver === 'function') {
    const enter = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in-view');
        enter.unobserve(entry.target);
      });
    }, { threshold: .16 });

    document.querySelectorAll('.offer-grid, .method-stages, .examples-explorer').forEach(section => enter.observe(section));
  }

  const hero = document.querySelector('.hero-editorial');
  const depth = hero?.querySelector('.hero-depth-stack, .hero-rook-float');
  if (depth && typeof matchMedia === 'function') {
    const tracking = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 920px) and (prefers-reduced-motion: no-preference)');
    let frame = 0;

    function resetDepth() {
      cancelAnimationFrame(frame);
      frame = 0;
      depth.style.removeProperty('--hero-tilt-x');
      depth.style.removeProperty('--hero-tilt-y');
    }

    hero.addEventListener('pointermove', event => {
      if (!tracking.matches || event.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bounds = hero.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width - .5;
        const y = (event.clientY - bounds.top) / bounds.height - .5;
        depth.style.setProperty('--hero-tilt-x', `${(-y * 9).toFixed(2)}deg`);
        depth.style.setProperty('--hero-tilt-y', `${(x * 11).toFixed(2)}deg`);
        frame = 0;
      });
    }, { passive: true });
    hero.addEventListener('pointerleave', resetDepth);
    tracking.addEventListener?.('change', resetDepth);
  }
})();

// Comparador "Sin estructura / Con Finabiz"
(() => {
  const toggle = document.querySelector('.shift-toggle');
  const panel = document.getElementById('shift-panel');
  if (!toggle || !panel) return;
  const tabs = Array.from(toggle.querySelectorAll('[data-shift]'));
  function select(state, focus) {
    toggle.dataset.state = state;
    panel.dataset.state = state;
    tabs.forEach(tab => {
      const on = tab.dataset.shift === state;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on) { panel.setAttribute('aria-labelledby', tab.id); if (focus) tab.focus(); }
    });
  }
  tabs.forEach(tab => {
    tab.addEventListener('click', () => select(tab.dataset.shift));
    tab.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      select(tab.dataset.shift === 'sin' ? 'con' : 'sin', true);
    });
  });
  toggle.dataset.state = 'con';
  select('con');
})();

// Método: la línea de progreso y la etapa activa avanzan mientras la sección está a la vista
(() => {
  const list = document.querySelector('.method-premium .method-stages');
  if (!list) return;
  const stages = Array.from(list.children);
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0, timer = 0, hovering = false;
  function activate(i) {
    index = i;
    stages.forEach((stage, n) => stage.classList.toggle('is-active', n === i));
    list.style.setProperty('--method-progress', String(stages.length > 1 ? i / (stages.length - 1) : 1));
  }
  function start() {
    if (reduce || timer) return;
    timer = setInterval(() => { if (!hovering) activate((index + 1) % stages.length); }, 3200);
  }
  function stop() { clearInterval(timer); timer = 0; }
  stages.forEach((stage, n) => {
    stage.addEventListener('mouseenter', () => { hovering = true; activate(n); });
    stage.addEventListener('mouseleave', () => { hovering = false; });
    stage.addEventListener('focusin', () => activate(n));
    stage.addEventListener('click', () => activate(n));
  });
  activate(0);
  if (reduce) { activate(stages.length - 1); return; }
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver(entries => { entries[0].isIntersecting ? start() : stop(); }, { threshold: 0.35 }).observe(list);
  } else start();
})();

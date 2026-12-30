const importLimits = { fisica: 5_000_000, moral: 50_000_000 };
const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const asCents = value => Math.round(value * 100);
const rate = (base, percentage) => Math.round(base * percentage / 100);

export function compareIva({
  regime, at16, at0, exempt, domesticCredit, importCredit, importPaid,
  priorImports, withheld, specialOperations = false, frontier = false,
}) {
  if (!['fisica', 'moral', 'otro', 'sin-confirmar'].includes(regime)) {
    throw new RangeError('Selecciona el régimen para este escenario.');
  }

  const amounts = [at16, at0, exempt, domesticCredit, importCredit, importPaid, priorImports, withheld];
  if (!amounts.every(value => Number.isFinite(value) && value >= 0 && value <= 999_999_999)) {
    throw new RangeError('Captura importes entre $0 y $999,999,999 MXN.');
  }

  // Estímulo de la región fronteriza: crédito de 50% de la tasa, se traslada 8% en lugar de 16%.
  const transferred = rate(asCents(at16), frontier ? 8 : 16);
  const retention = asCents(withheld);
  if (retention > transferred) {
    throw new RangeError('Revisa el IVA retenido. En esta simulación debe corresponder al IVA trasladado del mismo mes.');
  }
  if (asCents(importCredit) > asCents(importPaid)) {
    throw new RangeError('El IVA acreditable de importación no puede superar el IVA de importación pagado.');
  }

  const credits = asCents(domesticCredit) + asCents(importCredit);
  const importTax = asCents(importPaid);
  const generalNet = transferred - credits;
  const general = generalNet - retention;
  const result = {
    transferred, retention, credits, importTax, generalNet,
    generalDue: Math.max(0, general),
    generalBalance: Math.max(0, -general),
    option: null,
    reason: '',
    frontier: Boolean(frontier),
  };

  if (specialOperations) {
    return { ...result, generalDue: null, generalBalance: null, generalNet: null, reason: 'Las operaciones con otros estímulos, tasas distintas de 16%, 8% fronterizo o 0%, o IVA definitivo de plataformas requieren un cálculo separado.' };
  }

  const limit = importLimits[regime];
  if (!limit) {
    return { ...result, reason: 'La opción del 7% requiere tributar en RESICO como persona física o moral.' };
  }
  if (priorImports > limit) {
    return { ...result, reason: 'Las importaciones acumuladas hasta el mes anterior superan el límite para esta opción.' };
  }

  const eligibleBase = asCents(at16) + asCents(at0);
  const optionTax = rate(eligibleBase, 7);
  const optionDue = Math.max(0, optionTax - retention);
  const excessWithholding = Math.max(0, retention - optionTax);
  // Costo real de IVA del mes, incluido lo que te retienen. En la mecánica general un
  // resultado negativo es saldo a favor; con la opción, el excedente retenido no se recupera.
  const optionNet = Math.max(optionTax, retention);

  return {
    ...result,
    option: {
      eligibleBase, optionTax, optionDue, excessWithholding, optionNet,
      paymentDifference: result.generalDue - optionDue,
      netSavings: generalNet - optionNet,
      breakEvenCredit: Math.max(0, transferred - optionNet),
      includesZeroRate: asCents(at0) > 0,
      // Ni la LIF 2027 ni la RMF 2027 (DOF 29-12-2026) aclaran si el 7% se combina con el estímulo fronterizo.
      frontierUnconfirmed: Boolean(frontier),
    },
  };
}

function mount(form) {
  const $ = selector => document.querySelector(selector);
  const result = $('#iva-result');
  const empty = $('#iva-empty');
  const emptyTitle = empty.querySelector('.empty-v');
  const emptyNote = empty.querySelector('.tiny');
  const announcement = $('#iva-announcement');
  const resultTitle = $('#res-title');
  const status = $('#iva-status');
  const verdict = $('#iva-verdict');
  const set = (selector, text) => { const el = $(selector); if (el) el.textContent = text; };
  const fmt = cents => money.format(cents / 100);
  const render = (field, cents) => set(`[data-iva="${field}"]`, cents === null || cents === undefined ? '—' : fmt(cents));
  const at16 = form.elements.at16;
  const frontier = form.elements.frontier;
  const at16Label = at16.closest('label').querySelector('.lbl');
  const at16Text = at16Label.textContent;
  const credit = form.elements.domesticCredit;
  const withheld = form.elements.withheld;
  const gastos = $('#gastos');
  const chips = [...form.querySelectorAll('.chip')];
  let retentionRate = 0;

  const peek = $('#iva-peek');
  const card = $('.iva-result');
  let cardVisible = false;
  if ('IntersectionObserver' in window && peek) {
    new IntersectionObserver(entries => {
      cardVisible = entries[0].isIntersecting;
      updatePeek();
    }, { threshold: 0.25 }).observe(card);
  }
  let peekText = '';
  const updatePeek = () => {
    if (!peek) return;
    peek.hidden = cardVisible || !peekText;
    peek.querySelector('[data-peek]').textContent = peekText;
  };

  const announce = message => {
    if (announcement.textContent !== message) announcement.textContent = message;
  };

  const showEmpty = (title, note, alert = true) => {
    peekText = '';
    updatePeek();
    result.hidden = true;
    empty.hidden = false;
    emptyTitle.textContent = title;
    emptyNote.textContent = note;
    announce(alert ? title + '. ' + note : '');
  };

  const syncRetention = () => {
    if (!retentionRate) return;
    const base = Number(at16.value) || 0;
    const factor = frontier?.checked ? 0.5 : 1;
    withheld.value = base ? (Math.round(base * retentionRate * factor * 100) / 100).toString() : '';
  };

  const calculate = (submitted = false) => {
    const data = new FormData(form);
    const numeric = name => data.get(name) === '' || data.get(name) === null ? 0 : Number(data.get(name));
    const invalid = [...form.elements].find(field => field.willValidate && !field.validity.valid);
    if (invalid) return showEmpty('Revisa este dato', `${invalid.closest('label')?.querySelector('.lbl')?.textContent || 'Un importe'}: ${invalid.validationMessage}`);
    const enteredSales = ['at16', 'at0', 'exempt'].some(name => {
      const amount = data.get(name);
      return amount !== null && amount !== '';
    });
    if (!enteredSales) {
      return showEmpty('Captura las ventas que cobraste', 'El resultado se actualiza al cambiar tus cifras.', submitted);
    }

    let calc;
    try {
      calc = compareIva({
        regime: data.get('regime'),
        at16: numeric('at16'), at0: numeric('at0'), exempt: numeric('exempt'),
        domesticCredit: numeric('domesticCredit'), importCredit: numeric('importCredit'),
        importPaid: numeric('importPaid'), priorImports: numeric('priorImports'),
        withheld: numeric('withheld'), specialOperations: data.has('specialOperations'),
        frontier: data.has('frontier'),
      });
    } catch (error) {
      return showEmpty('Revisa este dato', error.message);
    }
    if (calc.generalDue === null) return showEmpty('Este caso requiere un cálculo a la medida', calc.reason);

    const { option } = calc;
    empty.hidden = true;
    result.hidden = false;

    for (const cell of result.querySelectorAll('[data-iva]')) cell.textContent = '—';
    render('transferred', calc.transferred);
    render('general-credit', calc.credits);
    render('general-retention', calc.retention);
    render('general-due', calc.generalDue);
    render('general-balance', calc.generalBalance);
    render('import-general', calc.importTax);

    const generalCost = calc.generalNet;
    if (!option) {
      const unknownRegime = data.get('regime') === 'sin-confirmar';
      const message = unknownRegime ? 'Mostramos el cálculo habitual' : 'La opción del 7% no aplica';
      const note = unknownRegime ? 'Si confirmas que estás en RESICO, selecciona tu régimen para ver los dos escenarios.' : calc.reason;
      verdict.dataset.tone = 'neutral';
      set('[data-verdict="value"]', message);
      set('[data-verdict="explanation"]', note);
      set('[data-verdict="annual"]', '');
      set('[data-verdict="note"]', '');
      setBars(generalCost, null);
      status.textContent = '';
      peek.dataset.tone = 'neutral';
      peekText = 'Cálculo habitual';
      updatePeek();
      announce(message + '. ' + note);
      return;
    }

    render('option-base', option.eligibleBase);
    render('option-tax', option.optionTax);
    render('option-credit', 0);
    render('option-retention', calc.retention);
    render('option-due', option.optionDue);
    render('option-excess', option.excessWithholding);
    render('import-option', calc.importTax);

    const savings = option.netSavings;
    const difference = fmt(Math.abs(savings));
    const message = savings > 0 ? `Con el 7% son ${difference} menos` : savings < 0 ? `Con el 7% son ${difference} más` : 'El costo es el mismo';
    verdict.dataset.tone = savings > 0 ? 'good' : savings < 0 ? 'bad' : 'neutral';
    set('[data-verdict="value"]', message);
    set('[data-verdict="explanation"]', savings ? 'Diferencia estimada para este mes.' : 'Esta simulación da el mismo costo en los dos escenarios.');
    set('[data-verdict="annual"]', savings ? `Si las mismas cifras se repitieran 12 meses, la diferencia anual sería de ${fmt(Math.abs(savings) * 12)}.` : '');
    const comparisonHint = option.breakEvenCredit > 0
      ? `Con estas ventas y retenciones, el 7% cuesta menos si puedes descontar menos de ${fmt(option.breakEvenCredit)} de IVA.`
      : '';
    set('[data-verdict="note"]', comparisonHint);
    setBars(generalCost, option.optionNet);
    peek.dataset.tone = verdict.dataset.tone;
    peekText = savings ? `${difference} ${savings > 0 ? 'menos' : 'más'} con el 7%` : 'El costo es el mismo';
    updatePeek();

    const notes = [];
    if (calc.generalBalance > 0) notes.push(`En la mecánica general tendrías ${fmt(calc.generalBalance)} a favor; con la opción se pierde.`);
    if (option.excessWithholding) notes.push(`Te retienen ${fmt(option.excessWithholding)} más que el 7%, y ese excedente no se recupera.`);
    if (option.frontierUnconfirmed) notes.push('Con estímulo fronterizo: ni la ley ni las reglas del SAT para 2027 aclaran si puedes combinarlo con el 7%. Confírmalo antes de optar.');
    if (option.includesZeroRate) notes.push('Incluimos tus cobros a tasa 0% en la base del 7% (lectura literal de la ley).');
    status.textContent = notes.join(' ');
    announce(message + ' este mes.');
  };

  const setBars = (generalCost, optionCost) => {
    const max = Math.max(Math.abs(generalCost), Math.abs(optionCost ?? 0), 1);
    const width = value => `${Math.round(Math.abs(value) / max * 100)}%`;
    $('[data-bar="general"]').style.width = width(generalCost);
    set('[data-bar-v="general"]', generalCost < 0 ? `${fmt(-generalCost)} a favor` : fmt(generalCost));
    const optionRow = $('.bar-row.opt');
    optionRow.hidden = optionCost === null;
    if (optionCost !== null) {
      $('[data-bar="option"]').style.width = width(optionCost);
      set('[data-bar-v="option"]', fmt(optionCost));
    }
  };

  let timer;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(calculate, 150); };

  gastos?.addEventListener('input', () => {
    const value = Number(gastos.value) || 0;
    credit.value = value ? (Math.round(value * 16) / 100).toString() : '';
  });
  at16.addEventListener('input', syncRetention);
  frontier?.addEventListener('change', () => {
    at16Label.textContent = frontier.checked ? 'Ventas con estímulo fronterizo (IVA al 8%), antes de sumar el IVA' : at16Text;
    chips.forEach(chip => {
      const base = Number(chip.dataset.ret);
      if (base) chip.textContent = `Estimar al ${(base * (frontier.checked ? 50 : 100)).toFixed(2).replace(/\.?0+$/, '')}%`;
    });
    syncRetention();
  });
  withheld.addEventListener('input', () => {
    retentionRate = 0;
    chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.ret === '0' && !withheld.value)));
  });
  chips.forEach(chip => chip.addEventListener('click', () => {
    retentionRate = Number(chip.dataset.ret);
    chips.forEach(other => other.setAttribute('aria-pressed', String(other === chip)));
    if (retentionRate) syncRetention(); else withheld.value = '';
    schedule();
  }));
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', event => {
    event.preventDefault();
    clearTimeout(timer);
    calculate(true);
    resultTitle.focus();
  });
  calculate();
}

const form = typeof document === 'undefined' ? null : document.getElementById('iva-form');
if (form) mount(form);

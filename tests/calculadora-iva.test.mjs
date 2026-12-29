import assert from 'node:assert/strict';
import test from 'node:test';
import { compareIva } from '../assets/calculadora-iva.mjs';

const scenario = {
  regime: 'fisica', at16: 100_000, at0: 0, exempt: 0,
  domesticCredit: 0, importCredit: 0, importPaid: 0, priorImports: 0, withheld: 0,
};
const compare = changes => compareIva({ ...scenario, ...changes });

test('compares a full month and preserves IVA transferred to customers', () => {
  const result = compare({ domesticCredit: 5_000, withheld: 2_000 });
  assert.equal(result.transferred, 1_600_000);
  assert.equal(result.generalDue, 900_000);
  assert.equal(result.option.optionDue, 500_000);
  assert.equal(result.option.paymentDifference, 400_000);
});

test('separates input credits, import IVA, general balance and excess withheld under the option', () => {
  const result = compare({ domesticCredit: 5_000, importCredit: 6_000, importPaid: 8_000, withheld: 8_000 });
  assert.equal(result.importTax, 800_000);
  assert.equal(result.generalDue, 0);
  assert.equal(result.generalBalance, 300_000);
  assert.equal(result.option.optionDue, 0);
  assert.equal(result.option.excessWithholding, 100_000);
});

test('includes zero-rated receipts in the literal scenario and excludes exempt receipts', () => {
  const result = compare({ at16: 0, at0: 100_000, exempt: 40_000, domesticCredit: 5_000 });
  assert.equal(result.generalBalance, 500_000);
  assert.equal(result.option.eligibleBase, 10_000_000);
  assert.equal(result.option.optionDue, 700_000);
  assert.equal(result.option.includesZeroRate, true);
});

test('limits the option by regime and prior-month imported value', () => {
  for (const regime of ['otro', 'sin-confirmar']) {
    const habitual = compare({ regime, domesticCredit: 2_000, withheld: 4_000 });
    assert.equal(habitual.option, null);
    assert.equal(habitual.generalNet, 1_400_000);
    assert.equal(habitual.generalDue, 1_000_000);
  }
  assert.ok(compare({ priorImports: 5_000_000 }).option);
  const aboveLimit = compare({ priorImports: 5_000_000.01 });
  assert.equal(aboveLimit.option, null);
  assert.equal(aboveLimit.generalNet, 1_600_000);
  assert.ok(compare({ regime: 'moral', priorImports: 50_000_000 }).option);
  assert.equal(compare({ regime: 'moral', priorImports: 50_000_000.01 }).option, null);
  assert.equal(compare({ specialOperations: true }).generalDue, null);
});

test('rejects incompatible or invalid amounts and rounds in cents', () => {
  assert.throws(() => compare({ at16: -1 }), RangeError);
  assert.throws(() => compare({ at16: NaN }), RangeError);
  assert.throws(() => compare({ importPaid: 10, importCredit: 11 }), RangeError);
  assert.throws(() => compare({ withheld: 16_001 }), RangeError);
  assert.equal(compare({ at16: 0.19 }).transferred, 3);
  assert.equal(compare({ at16: 0.19 }).option.optionDue, 1);
});

test('compares the real IVA cost, including the general balance lost under the option', () => {
  const lowCredits = compare({ domesticCredit: 5_000 });
  assert.equal(lowCredits.option.netSavings, 400_000);
  assert.equal(lowCredits.option.breakEvenCredit, 900_000);
  const withBalance = compare({ domesticCredit: 20_000 });
  assert.equal(withBalance.generalBalance, 400_000);
  assert.equal(withBalance.option.paymentDifference, -700_000);
  assert.equal(withBalance.option.netSavings, -1_100_000);
  const platformRetention = compare({ withheld: 8_000 });
  assert.equal(platformRetention.option.optionNet, 800_000);
  assert.equal(platformRetention.option.netSavings, 800_000);
});

test('frontier mode transfers 8% and flags the unconfirmed combination with the 7% option', () => {
  const result = compare({ frontier: true, domesticCredit: 3_000 });
  assert.equal(result.transferred, 800_000);
  assert.equal(result.generalDue, 500_000);
  assert.equal(result.option.optionTax, 700_000);
  assert.equal(result.option.netSavings, -200_000);
  assert.equal(result.option.frontierUnconfirmed, true);
  const withheld = compare({ frontier: true, withheld: 4_000 });
  assert.equal(withheld.generalDue, 400_000);
  assert.equal(withheld.option.optionDue, 300_000);
  assert.throws(() => compare({ frontier: true, withheld: 8_000.01 }), RangeError);
  assert.equal(compare({}).option.frontierUnconfirmed, false);
  assert.equal(compare({ regime: 'otro', frontier: true }).generalNet, 800_000);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateDueWithinDays, validateRenewal } = require('./renewal');

const validRenewal = {
  name: 'Cloud plan',
  type: 'subscription',
  provider: 'Example',
  identifier: 'cloud-plan@example.com',
  renewalDate: '2027-01-10T00:00:00.000Z',
  cost: { amount: 12.5, currency: 'USD' },
  status: 'active',
  autoRenew: true,
  notes: '',
};

test('renewal validator accepts the designed fields', () => {
  assert.deepEqual(validateRenewal(validRenewal), []);
});

test('renewal validator rejects impossible calendar dates and accepts leap days', () => {
  assert.ok(validateRenewal({ ...validRenewal, renewalDate: '2027-02-30' })
    .some((error) => error.includes('renewalDate must be a valid date')));
  assert.deepEqual(validateRenewal({ ...validRenewal, renewalDate: '2028-02-29' }), []);
});

test('renewal validator rejects invalid enum values, costs, and server-controlled fields', () => {
  const errors = validateRenewal({
    ...validRenewal,
    type: 'hosting',
    status: 'expired',
    cost: { amount: -1, currency: 'USDX', extra: true },
    userId: 'attacker',
  });
  assert.ok(errors.some((error) => error.includes('type must be one of')));
  assert.ok(errors.some((error) => error.includes('status must be one of')));
  assert.ok(errors.some((error) => error.includes('cost.amount')));
  assert.ok(errors.some((error) => error.includes('cost.currency')));
  assert.ok(errors.some((error) => error.includes('Unsupported cost fields')));
  assert.ok(errors.some((error) => error.includes('Unsupported fields: userId')));
});

test('renewal validator rejects fields outside the design', () => {
  const errors = validateRenewal({ ...validRenewal, category: 'software', amount: 12.5 });
  assert.ok(errors.some((error) => error.includes('Unsupported fields: category, amount')));
});

test('partial renewal updates require at least one supported field', () => {
  assert.equal(validateRenewal({}, { partial: true }).length, 1);
  assert.deepEqual(validateRenewal({ status: 'renewed' }, { partial: true }), []);
});

test('dueWithinDays accepts integers within its supported range only', () => {
  assert.equal(validateDueWithinDays('0'), null);
  assert.equal(validateDueWithinDays('3650'), null);
  for (const value of ['', '-1', '1.5', '3651', 'abc']) {
    assert.notEqual(validateDueWithinDays(value), null);
  }
});

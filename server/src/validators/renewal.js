const RENEWAL_TYPES = ['domain', 'ssl', 'subscription'];
const RENEWAL_STATUSES = ['active', 'renewed', 'cancelled'];
const RENEWAL_FIELDS = [
  'name',
  'type',
  'provider',
  'identifier',
  'renewalDate',
  'cost',
  'status',
  'autoRenew',
  'notes',
];

function isValidRenewalDate(value) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    return false;
  }

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth[month - 1];
}

function validateRenewal(body, { partial = false } = {}) {
  const errors = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return ['Request body must be an object'];
  }
  if (partial && !RENEWAL_FIELDS.some((field) => Object.hasOwn(body, field))) {
    errors.push('At least one renewal field must be provided');
  }

  for (const field of ['name', 'provider']) {
    if ((!partial || Object.hasOwn(body, field)) &&
        (typeof body[field] !== 'string' || !body[field].trim() || body[field].trim().length > 120)) {
      errors.push(`${field} must be a non-empty string of at most 120 characters`);
    }
  }
  if ((!partial || Object.hasOwn(body, 'type')) && !RENEWAL_TYPES.includes(body.type)) {
    errors.push(`type must be one of: ${RENEWAL_TYPES.join(', ')}`);
  }
  if (Object.hasOwn(body, 'identifier') &&
      (typeof body.identifier !== 'string' || body.identifier.length > 255)) {
    errors.push('identifier must be a string of at most 255 characters');
  }
  if ((!partial || Object.hasOwn(body, 'renewalDate')) &&
      !isValidRenewalDate(body.renewalDate)) {
    errors.push('renewalDate must be a valid date');
  }
  if ((!partial || Object.hasOwn(body, 'cost'))) {
    if (!body.cost || typeof body.cost !== 'object' || Array.isArray(body.cost)) {
      errors.push('cost must contain an amount and currency');
    } else {
      if (typeof body.cost.amount !== 'number' ||
          !Number.isFinite(body.cost.amount) ||
          body.cost.amount < 0) {
        errors.push('cost.amount must be a non-negative number');
      }
      if (typeof body.cost.currency !== 'string' ||
          !/^[A-Za-z]{3}$/.test(body.cost.currency)) {
        errors.push('cost.currency must be a 3-letter code');
      }
      const unsupportedCostFields = Object.keys(body.cost)
        .filter((field) => !['amount', 'currency'].includes(field));
      if (unsupportedCostFields.length) {
        errors.push(`Unsupported cost fields: ${unsupportedCostFields.join(', ')}`);
      }
    }
  }
  if (Object.hasOwn(body, 'status') && !RENEWAL_STATUSES.includes(body.status)) {
    errors.push(`status must be one of: ${RENEWAL_STATUSES.join(', ')}`);
  }
  if (Object.hasOwn(body, 'autoRenew') && typeof body.autoRenew !== 'boolean') {
    errors.push('autoRenew must be a boolean');
  }
  if (Object.hasOwn(body, 'notes') &&
      (typeof body.notes !== 'string' || body.notes.length > 1000)) {
    errors.push('notes must be a string of at most 1000 characters');
  }

  const unsupported = Object.keys(body).filter((field) => !RENEWAL_FIELDS.includes(field));
  if (unsupported.length) {
    errors.push(`Unsupported fields: ${unsupported.join(', ')}`);
  }
  return errors;
}

function validateDueWithinDays(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return 'dueWithinDays must be a non-negative integer';
  }
  const days = Number(value);
  if (!Number.isSafeInteger(days) || days > 3650) {
    return 'dueWithinDays must be between 0 and 3650';
  }
  return null;
}

module.exports = { validateDueWithinDays, validateRenewal };

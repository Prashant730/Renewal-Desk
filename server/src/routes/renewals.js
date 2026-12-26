const express = require('express');
const mongoose = require('mongoose');
const Renewal = require('../models/Renewal');
const authenticate = require('../middleware/auth');
const HttpError = require('../middleware/httpError');
const { validateDueWithinDays, validateRenewal } = require('../validators/renewal');

const router = express.Router();
router.use(authenticate);

router.post('/', async (req, res) => {
  const errors = validateRenewal(req.body);
  if (errors.length) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'The request contains invalid data', errors);
  }
  const renewal = await Renewal.create({ ...req.body, userId: req.userId });
  res.status(201).json({ renewal });
});

router.get('/', async (req, res) => {
  const filter = { userId: req.userId };
  if (Object.hasOwn(req.query, 'dueWithinDays')) {
    const error = validateDueWithinDays(req.query.dueWithinDays);
    if (error) {
      throw new HttpError(400, 'VALIDATION_ERROR', error);
    }
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const end = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + Number(req.query.dueWithinDays) + 1,
    ) - 1);
    filter.status = 'active';
    filter.renewalDate = { $gte: start, $lte: end };
  }
  const renewals = await Renewal.find(filter).sort({ renewalDate: 1 });
  res.json({ renewals });
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new HttpError(400, 'INVALID_ID', 'The supplied identifier is malformed');
  }
  const renewal = await Renewal.findOne({ _id: req.params.id, userId: req.userId });
  if (!renewal) {
    throw new HttpError(404, 'NOT_FOUND', 'The requested resource was not found');
  }
  res.json({ renewal });
});

async function updateRenewal(req, res, partial) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new HttpError(400, 'INVALID_ID', 'The supplied identifier is malformed');
  }
  const errors = validateRenewal(req.body, { partial });
  if (errors.length) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'The request contains invalid data', errors);
  }
  const renewal = await Renewal.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    req.body,
    { returnDocument: 'after', runValidators: true },
  );
  if (!renewal) {
    throw new HttpError(404, 'NOT_FOUND', 'The requested resource was not found');
  }
  res.json({ renewal });
}

router.put('/:id', (req, res) => updateRenewal(req, res, false));
router.patch('/:id', (req, res) => updateRenewal(req, res, true));

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new HttpError(400, 'INVALID_ID', 'The supplied identifier is malformed');
  }
  const renewal = await Renewal.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!renewal) {
    throw new HttpError(404, 'NOT_FOUND', 'The requested resource was not found');
  }
  res.status(204).end();
});

module.exports = router;

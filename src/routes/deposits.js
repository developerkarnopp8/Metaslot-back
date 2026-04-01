const express = require('express');
const router = express.Router({ mergeParams: true });
const {
  listDeposits,
  createDeposit,
  updateDeposit,
  deleteDeposit,
} = require('../controllers/depositController');

// Note: authentication is applied at the spreadsheet router level.
// mergeParams: true allows access to :spreadsheetId from the parent router.

// GET /api/spreadsheets/:spreadsheetId/deposits
router.get('/', listDeposits);

// POST /api/spreadsheets/:spreadsheetId/deposits
router.post('/', createDeposit);

// PUT /api/spreadsheets/:spreadsheetId/deposits/:depositId
router.put('/:depositId', updateDeposit);

// DELETE /api/spreadsheets/:spreadsheetId/deposits/:depositId
router.delete('/:depositId', deleteDeposit);

module.exports = router;

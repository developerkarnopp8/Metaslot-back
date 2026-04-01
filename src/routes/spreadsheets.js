const express = require('express');
const router = express.Router();
const {
  listSpreadsheets,
  getSpreadsheet,
  createSpreadsheet,
  updateSpreadsheet,
  deleteSpreadsheet,
  joinSpreadsheet,
  getMembers,
  removeMember,
} = require('../controllers/spreadsheetController');
const { authenticate } = require('../middleware/auth');
const depositRoutes = require('./deposits');

// All spreadsheet routes require authentication
router.use(authenticate);

// POST /api/spreadsheets/join - join via shareToken (must be before /:id routes)
router.post('/join', joinSpreadsheet);

// GET /api/spreadsheets
router.get('/', listSpreadsheets);

// POST /api/spreadsheets
router.post('/', createSpreadsheet);

// GET /api/spreadsheets/:id
router.get('/:id', getSpreadsheet);

// PUT /api/spreadsheets/:id
router.put('/:id', updateSpreadsheet);

// DELETE /api/spreadsheets/:id
router.delete('/:id', deleteSpreadsheet);

// GET /api/spreadsheets/:id/members
router.get('/:id/members', getMembers);

// DELETE /api/spreadsheets/:id/members/:userId
router.delete('/:id/members/:userId', removeMember);

// Nest deposit routes: /api/spreadsheets/:spreadsheetId/deposits
router.use('/:spreadsheetId/deposits', depositRoutes);

module.exports = router;

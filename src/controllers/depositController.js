const { Deposit, Spreadsheet, SpreadsheetMember, User } = require('../models');

// Helper: check membership and return role
const getMembership = async (spreadsheetId, userId) => {
  return SpreadsheetMember.findOne({ where: { spreadsheetId, userId } });
};

// GET /api/spreadsheets/:spreadsheetId/deposits - list all deposits with user info
const listDeposits = async (req, res) => {
  try {
    const { spreadsheetId } = req.params;

    const spreadsheet = await Spreadsheet.findOne({ where: { id: spreadsheetId, isActive: true } });
    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const membership = await getMembership(spreadsheetId, req.user.id);
    if (!membership) {
      return res.status(403).json({ error: 'Access denied. You are not a member of this spreadsheet.' });
    }

    const deposits = await Deposit.findAll({
      where: { spreadsheetId },
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'avatar'] },
      ],
      order: [['slotNumber', 'ASC']],
    });

    // Build a full 200-slot map
    const slotMap = {};
    deposits.forEach((d) => {
      slotMap[d.slotNumber] = {
        id: d.id,
        slotNumber: d.slotNumber,
        amount: parseFloat(d.amount),
        note: d.note,
        status: d.status,
        createdAt: d.createdAt,
        user: d.user,
      };
    });

    const totalDeposited = deposits
      .filter((d) => d.status === 'completed')
      .reduce((sum, d) => sum + parseFloat(d.amount), 0);

    return res.status(200).json({
      deposits: deposits.map((d) => ({
        id: d.id,
        slotNumber: d.slotNumber,
        amount: parseFloat(d.amount),
        note: d.note,
        status: d.status,
        createdAt: d.createdAt,
        user: d.user,
      })),
      stats: {
        totalSlots: 200,
        filledSlots: deposits.length,
        remainingSlots: 200 - deposits.length,
        totalDeposited,
        goal: 20100,
        progressPercent: parseFloat(((totalDeposited / 20100) * 100).toFixed(2)),
      },
    });
  } catch (error) {
    console.error('listDeposits error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// POST /api/spreadsheets/:spreadsheetId/deposits - create a new deposit
const createDeposit = async (req, res) => {
  try {
    const { spreadsheetId } = req.params;
    const { slotNumber, note, status } = req.body;

    const spreadsheet = await Spreadsheet.findOne({ where: { id: spreadsheetId, isActive: true } });
    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const membership = await getMembership(spreadsheetId, req.user.id);
    if (!membership) {
      return res.status(403).json({ error: 'Access denied. You are not a member of this spreadsheet.' });
    }

    if (membership.role === 'viewer') {
      return res.status(403).json({ error: 'Viewers cannot create deposits.' });
    }

    if (!slotNumber) {
      return res.status(400).json({ error: 'slotNumber is required.' });
    }

    const parsedSlot = parseInt(slotNumber, 10);
    if (isNaN(parsedSlot) || parsedSlot < 1 || parsedSlot > 200) {
      return res.status(400).json({ error: 'slotNumber must be an integer between 1 and 200.' });
    }

    // Check slot uniqueness per spreadsheet
    const existingDeposit = await Deposit.findOne({
      where: { spreadsheetId, slotNumber: parsedSlot },
    });
    if (existingDeposit) {
      return res.status(409).json({ error: `Slot ${parsedSlot} is already taken in this spreadsheet.` });
    }

    // Amount equals the slot number (slot 50 = R$50)
    const deposit = await Deposit.create({
      spreadsheetId,
      userId: req.user.id,
      slotNumber: parsedSlot,
      amount: parsedSlot,
      note: note ? note.trim() : null,
      status: status || 'completed',
    });

    const depositWithUser = await Deposit.findByPk(deposit.id, {
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email', 'avatar'] }],
    });

    return res.status(201).json({
      message: 'Deposit created successfully.',
      deposit: {
        id: depositWithUser.id,
        slotNumber: depositWithUser.slotNumber,
        amount: parseFloat(depositWithUser.amount),
        note: depositWithUser.note,
        status: depositWithUser.status,
        createdAt: depositWithUser.createdAt,
        user: depositWithUser.user,
      },
    });
  } catch (error) {
    console.error('createDeposit error:', error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'This slot is already taken in this spreadsheet.' });
    }
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ error: error.errors.map((e) => e.message).join(', ') });
    }
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// PUT /api/spreadsheets/:spreadsheetId/deposits/:depositId - update a deposit
const updateDeposit = async (req, res) => {
  try {
    const { spreadsheetId, depositId } = req.params;
    const { note, status } = req.body;

    const spreadsheet = await Spreadsheet.findOne({ where: { id: spreadsheetId, isActive: true } });
    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const membership = await getMembership(spreadsheetId, req.user.id);
    if (!membership) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    if (membership.role === 'viewer') {
      return res.status(403).json({ error: 'Viewers cannot update deposits.' });
    }

    const deposit = await Deposit.findOne({ where: { id: depositId, spreadsheetId } });
    if (!deposit) {
      return res.status(404).json({ error: 'Deposit not found.' });
    }

    if (note !== undefined) deposit.note = note ? note.trim() : null;
    if (status !== undefined) {
      if (!['completed', 'pending'].includes(status)) {
        return res.status(400).json({ error: 'Status must be "completed" or "pending".' });
      }
      deposit.status = status;
    }

    await deposit.save();

    const depositWithUser = await Deposit.findByPk(deposit.id, {
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email', 'avatar'] }],
    });

    return res.status(200).json({
      message: 'Deposit updated successfully.',
      deposit: {
        id: depositWithUser.id,
        slotNumber: depositWithUser.slotNumber,
        amount: parseFloat(depositWithUser.amount),
        note: depositWithUser.note,
        status: depositWithUser.status,
        createdAt: depositWithUser.createdAt,
        user: depositWithUser.user,
      },
    });
  } catch (error) {
    console.error('updateDeposit error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// DELETE /api/spreadsheets/:spreadsheetId/deposits/:depositId - delete a deposit
const deleteDeposit = async (req, res) => {
  try {
    const { spreadsheetId, depositId } = req.params;

    const spreadsheet = await Spreadsheet.findOne({ where: { id: spreadsheetId, isActive: true } });
    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const membership = await getMembership(spreadsheetId, req.user.id);
    if (!membership) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    if (membership.role === 'viewer') {
      return res.status(403).json({ error: 'Viewers cannot delete deposits.' });
    }

    const deposit = await Deposit.findOne({ where: { id: depositId, spreadsheetId } });
    if (!deposit) {
      return res.status(404).json({ error: 'Deposit not found.' });
    }

    await deposit.destroy();

    return res.status(200).json({ message: 'Deposit deleted successfully.' });
  } catch (error) {
    console.error('deleteDeposit error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

module.exports = { listDeposits, createDeposit, updateDeposit, deleteDeposit };

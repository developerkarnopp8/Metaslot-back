const { Spreadsheet, SpreadsheetMember, User, Deposit } = require('../models');
const { v4: uuidv4 } = require('uuid');

// Helper: check if user is a member of a spreadsheet and return their role
const getMembership = async (spreadsheetId, userId) => {
  return SpreadsheetMember.findOne({ where: { spreadsheetId, userId } });
};

// GET /api/spreadsheets - list all spreadsheets the user is a member of
const listSpreadsheets = async (req, res) => {
  try {
    const memberships = await SpreadsheetMember.findAll({
      where: { userId: req.user.id },
      include: [
        {
          model: Spreadsheet,
          as: 'spreadsheet',
          where: { isActive: true },
          include: [
            { model: User, as: 'owner', attributes: ['id', 'name', 'email', 'avatar'] },
          ],
        },
      ],
    });

    const spreadsheets = await Promise.all(
      memberships.map(async (m) => {
        const depositCount = await Deposit.count({
          where: { spreadsheetId: m.spreadsheet.id },
        });
        const totalDeposited = await Deposit.sum('amount', {
          where: { spreadsheetId: m.spreadsheet.id, status: 'completed' },
        });
        return {
          id: m.spreadsheet.id,
          name: m.spreadsheet.name,
          description: m.spreadsheet.description,
          shareToken: m.spreadsheet.shareToken,
          isActive: m.spreadsheet.isActive,
          createdAt: m.spreadsheet.createdAt,
          owner: m.spreadsheet.owner,
          role: m.role,
          joinedAt: m.joinedAt,
          stats: {
            depositCount,
            totalDeposited: totalDeposited || 0,
            goal: 20100,
            slotsRemaining: 200 - depositCount,
          },
        };
      })
    );

    return res.status(200).json({ spreadsheets });
  } catch (error) {
    console.error('listSpreadsheets error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// GET /api/spreadsheets/:id - get a single spreadsheet
const getSpreadsheet = async (req, res) => {
  try {
    const { id } = req.params;

    const spreadsheet = await Spreadsheet.findOne({
      where: { id, isActive: true },
      include: [
        { model: User, as: 'owner', attributes: ['id', 'name', 'email', 'avatar'] },
      ],
    });

    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const membership = await getMembership(id, req.user.id);
    if (!membership) {
      return res.status(403).json({ error: 'Access denied. You are not a member of this spreadsheet.' });
    }

    const depositCount = await Deposit.count({ where: { spreadsheetId: id } });
    const totalDeposited = await Deposit.sum('amount', {
      where: { spreadsheetId: id, status: 'completed' },
    });

    return res.status(200).json({
      spreadsheet: {
        id: spreadsheet.id,
        name: spreadsheet.name,
        description: spreadsheet.description,
        shareToken: spreadsheet.shareToken,
        isActive: spreadsheet.isActive,
        createdAt: spreadsheet.createdAt,
        owner: spreadsheet.owner,
        role: membership.role,
        stats: {
          depositCount,
          totalDeposited: totalDeposited || 0,
          goal: 20100,
          slotsRemaining: 200 - depositCount,
        },
      },
    });
  } catch (error) {
    console.error('getSpreadsheet error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// POST /api/spreadsheets - create a new spreadsheet
const createSpreadsheet = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Spreadsheet name is required.' });
    }

    const spreadsheet = await Spreadsheet.create({
      name: name.trim(),
      description: description ? description.trim() : null,
      ownerId: req.user.id,
      shareToken: uuidv4(),
    });

    // Automatically add owner as a member with role 'owner'
    await SpreadsheetMember.create({
      spreadsheetId: spreadsheet.id,
      userId: req.user.id,
      role: 'owner',
    });

    return res.status(201).json({
      message: 'Spreadsheet created successfully.',
      spreadsheet: {
        id: spreadsheet.id,
        name: spreadsheet.name,
        description: spreadsheet.description,
        shareToken: spreadsheet.shareToken,
        isActive: spreadsheet.isActive,
        createdAt: spreadsheet.createdAt,
        ownerId: spreadsheet.ownerId,
        role: 'owner',
      },
    });
  } catch (error) {
    console.error('createSpreadsheet error:', error);
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ error: error.errors.map((e) => e.message).join(', ') });
    }
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// PUT /api/spreadsheets/:id - update a spreadsheet (owner only)
const updateSpreadsheet = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, isActive } = req.body;

    const spreadsheet = await Spreadsheet.findOne({ where: { id } });
    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const membership = await getMembership(id, req.user.id);
    if (!membership || membership.role !== 'owner') {
      return res.status(403).json({ error: 'Only the owner can update this spreadsheet.' });
    }

    if (name !== undefined) spreadsheet.name = name.trim();
    if (description !== undefined) spreadsheet.description = description ? description.trim() : null;
    if (isActive !== undefined) spreadsheet.isActive = isActive;

    await spreadsheet.save();

    return res.status(200).json({
      message: 'Spreadsheet updated successfully.',
      spreadsheet: {
        id: spreadsheet.id,
        name: spreadsheet.name,
        description: spreadsheet.description,
        shareToken: spreadsheet.shareToken,
        isActive: spreadsheet.isActive,
        createdAt: spreadsheet.createdAt,
      },
    });
  } catch (error) {
    console.error('updateSpreadsheet error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// DELETE /api/spreadsheets/:id - soft-delete a spreadsheet (owner only)
const deleteSpreadsheet = async (req, res) => {
  try {
    const { id } = req.params;

    const spreadsheet = await Spreadsheet.findOne({ where: { id } });
    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const membership = await getMembership(id, req.user.id);
    if (!membership || membership.role !== 'owner') {
      return res.status(403).json({ error: 'Only the owner can delete this spreadsheet.' });
    }

    spreadsheet.isActive = false;
    await spreadsheet.save();

    return res.status(200).json({ message: 'Spreadsheet deleted successfully.' });
  } catch (error) {
    console.error('deleteSpreadsheet error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// POST /api/spreadsheets/join - join a spreadsheet via shareToken
const joinSpreadsheet = async (req, res) => {
  try {
    const { shareToken } = req.body;

    if (!shareToken) {
      return res.status(400).json({ error: 'Share token is required.' });
    }

    const spreadsheet = await Spreadsheet.findOne({
      where: { shareToken, isActive: true },
      include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email', 'avatar'] }],
    });

    if (!spreadsheet) {
      return res.status(404).json({ error: 'Invalid or expired share token.' });
    }

    const existingMembership = await getMembership(spreadsheet.id, req.user.id);
    if (existingMembership) {
      return res.status(409).json({
        error: 'You are already a member of this spreadsheet.',
        role: existingMembership.role,
      });
    }

    const membership = await SpreadsheetMember.create({
      spreadsheetId: spreadsheet.id,
      userId: req.user.id,
      role: 'editor',
    });

    return res.status(200).json({
      message: 'Successfully joined the spreadsheet.',
      spreadsheet: {
        id: spreadsheet.id,
        name: spreadsheet.name,
        description: spreadsheet.description,
        isActive: spreadsheet.isActive,
        createdAt: spreadsheet.createdAt,
        owner: spreadsheet.owner,
        role: membership.role,
        joinedAt: membership.joinedAt,
      },
    });
  } catch (error) {
    console.error('joinSpreadsheet error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// GET /api/spreadsheets/:id/members - list members of a spreadsheet
const getMembers = async (req, res) => {
  try {
    const { id } = req.params;

    const spreadsheet = await Spreadsheet.findOne({ where: { id, isActive: true } });
    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const membership = await getMembership(id, req.user.id);
    if (!membership) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const members = await SpreadsheetMember.findAll({
      where: { spreadsheetId: id },
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'avatar'] },
      ],
      order: [['joinedAt', 'ASC']],
    });

    return res.status(200).json({
      members: members.map((m) => ({
        id: m.id,
        role: m.role,
        joinedAt: m.joinedAt,
        user: m.user,
      })),
    });
  } catch (error) {
    console.error('getMembers error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

// DELETE /api/spreadsheets/:id/members/:userId - remove a member (owner only, cannot remove self if owner)
const removeMember = async (req, res) => {
  try {
    const { id, userId } = req.params;

    const spreadsheet = await Spreadsheet.findOne({ where: { id, isActive: true } });
    if (!spreadsheet) {
      return res.status(404).json({ error: 'Spreadsheet not found.' });
    }

    const requesterMembership = await getMembership(id, req.user.id);
    if (!requesterMembership || requesterMembership.role !== 'owner') {
      return res.status(403).json({ error: 'Only the owner can remove members.' });
    }

    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Owner cannot remove themselves from the spreadsheet.' });
    }

    const targetMembership = await getMembership(id, userId);
    if (!targetMembership) {
      return res.status(404).json({ error: 'Member not found in this spreadsheet.' });
    }

    await targetMembership.destroy();

    return res.status(200).json({ message: 'Member removed successfully.' });
  } catch (error) {
    console.error('removeMember error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

module.exports = {
  listSpreadsheets,
  getSpreadsheet,
  createSpreadsheet,
  updateSpreadsheet,
  deleteSpreadsheet,
  joinSpreadsheet,
  getMembers,
  removeMember,
};

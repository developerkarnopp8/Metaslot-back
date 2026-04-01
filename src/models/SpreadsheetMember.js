const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const SpreadsheetMember = sequelize.define('SpreadsheetMember', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  spreadsheetId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  role: {
    type: DataTypes.ENUM('owner', 'editor', 'viewer'),
    allowNull: false,
    defaultValue: 'editor',
    validate: {
      isIn: [['owner', 'editor', 'viewer']],
    },
  },
  joinedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'spreadsheet_members',
  timestamps: false,
  indexes: [
    {
      unique: true,
      fields: ['spreadsheetId', 'userId'],
    },
  ],
});

module.exports = SpreadsheetMember;

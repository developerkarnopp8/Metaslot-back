const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Deposit = sequelize.define('Deposit', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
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
  slotNumber: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      min: 1,
      max: 200,
      isInt: true,
    },
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    validate: {
      min: 1,
    },
  },
  note: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('completed', 'pending'),
    allowNull: false,
    defaultValue: 'completed',
    validate: {
      isIn: [['completed', 'pending']],
    },
  },
}, {
  tableName: 'deposits',
  timestamps: true,
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['spreadsheetId', 'slotNumber'],
    },
  ],
});

module.exports = Deposit;

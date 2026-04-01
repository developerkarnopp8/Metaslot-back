const sequelize = require('../config/database');
const User = require('./User');
const Spreadsheet = require('./Spreadsheet');
const SpreadsheetMember = require('./SpreadsheetMember');
const Deposit = require('./Deposit');

// User <-> Spreadsheet (ownership)
User.hasMany(Spreadsheet, { foreignKey: 'ownerId', as: 'ownedSpreadsheets' });
Spreadsheet.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

// User <-> SpreadsheetMember
User.hasMany(SpreadsheetMember, { foreignKey: 'userId', as: 'memberships' });
SpreadsheetMember.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Spreadsheet <-> SpreadsheetMember
Spreadsheet.hasMany(SpreadsheetMember, { foreignKey: 'spreadsheetId', as: 'members' });
SpreadsheetMember.belongsTo(Spreadsheet, { foreignKey: 'spreadsheetId', as: 'spreadsheet' });

// Spreadsheet <-> Deposit
Spreadsheet.hasMany(Deposit, { foreignKey: 'spreadsheetId', as: 'deposits' });
Deposit.belongsTo(Spreadsheet, { foreignKey: 'spreadsheetId', as: 'spreadsheet' });

// User <-> Deposit
User.hasMany(Deposit, { foreignKey: 'userId', as: 'deposits' });
Deposit.belongsTo(User, { foreignKey: 'userId', as: 'user' });

const syncDatabase = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established.');
    await sequelize.sync({ force: false });
    console.log('Database synchronized.');
  } catch (error) {
    console.error('Database sync error:', error);
    throw error;
  }
};

module.exports = {
  sequelize,
  User,
  Spreadsheet,
  SpreadsheetMember,
  Deposit,
  syncDatabase,
};

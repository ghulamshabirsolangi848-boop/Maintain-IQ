const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_FILE = path.join(__dirname, 'data.json');

// Default initial state
const defaultDB = {
  users: [],
  assets: [],
  issues: [],
  maintenance: [],
  history: []
};

// Atomically write database to file
function saveDB(data) {
  const tempFile = DB_FILE + '.tmp';
  try {
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    console.error('Error saving database:', err);
    if (fs.existsSync(tempFile)) {
      try { fs.unlinkSync(tempFile); } catch (_) {}
    }
  }
}

// Load database from file
function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    saveDB(defaultDB);
    return defaultDB;
  }
  try {
    const content = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error('Error reading database, resetting to default:', err);
    saveDB(defaultDB);
    return defaultDB;
  }
}

// Initialize database with seed data if empty
async function initDB() {
  const data = loadDB();
  let changed = false;

  // 1. Seed Users if empty
  if (data.users.length === 0) {
    console.log('Seeding initial users...');
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    const techPasswordHash = await bcrypt.hash('tech123', 10);

    data.users = [
      {
        id: 'usr_admin',
        username: 'admin',
        password: adminPasswordHash,
        role: 'Admin',
        name: 'System Administrator',
        contact: 'admin@maintainiq.com'
      },
      {
        id: 'usr_tech1',
        username: 'tech1',
        password: techPasswordHash,
        role: 'Technician',
        name: 'John Doe (Electrician)',
        contact: 'john.doe@maintainiq.com'
      },
      {
        id: 'usr_tech2',
        username: 'tech2',
        password: techPasswordHash,
        role: 'Technician',
        name: 'Jane Smith (AC specialist)',
        contact: 'jane.smith@maintainiq.com'
      }
    ];
    changed = true;
  }

  // 2. Seed Assets if empty
  if (data.assets.length === 0) {
    console.log('Seeding initial assets...');
    data.assets = [
      {
        id: 'ast_1',
        code: 'AST-101',
        name: 'Classroom Projector 01',
        category: 'Electronics',
        location: 'Room 204 (Second Floor)',
        condition: 'Good',
        status: 'Operational',
        lastServiceDate: '2026-06-15',
        nextServiceDate: '2026-09-15',
        assignedTechnicianId: 'usr_tech1'
      },
      {
        id: 'ast_2',
        code: 'AST-102',
        name: 'Split Air Conditioner 02',
        category: 'HVAC',
        location: 'Main Exhibition Hall',
        condition: 'Fair',
        status: 'Operational',
        lastServiceDate: '2026-05-10',
        nextServiceDate: '2026-08-10',
        assignedTechnicianId: 'usr_tech2'
      },
      {
        id: 'ast_3',
        code: 'AST-103',
        name: 'Server Rack Switch A',
        category: 'Networking',
        location: 'Server Room (Basement)',
        condition: 'Excellent',
        status: 'Operational',
        lastServiceDate: '2026-07-01',
        nextServiceDate: '2026-10-01',
        assignedTechnicianId: 'usr_tech1'
      },
      {
        id: 'ast_4',
        code: 'AST-104',
        name: 'Water Dispenser F1',
        category: 'Plumbing',
        location: 'Student Cafeteria',
        condition: 'Fair',
        status: 'Operational',
        lastServiceDate: '2026-04-20',
        nextServiceDate: '2026-07-20',
        assignedTechnicianId: ''
      },
      {
        id: 'ast_5',
        code: 'AST-105',
        name: 'Laboratory Microscope 04',
        category: 'Lab Equipment',
        location: 'Biology Lab (Third Floor)',
        condition: 'Good',
        status: 'Operational',
        lastServiceDate: '2026-06-01',
        nextServiceDate: '2026-12-01',
        assignedTechnicianId: ''
      }
    ];

    // Seed initial history entries for these assets
    data.history = data.assets.map(asset => ({
      id: `hist_${Math.random().toString(36).substr(2, 9)}`,
      assetCode: asset.code,
      date: new Date().toISOString().split('T')[0],
      action: 'Asset Registered',
      actorName: 'System Administrator',
      issueId: null
    }));

    changed = true;
  }

  if (changed) {
    saveDB(data);
    console.log('Database seeded successfully!');
  }
}

// Database query helpers
const db = {
  // Read all tables
  read: () => loadDB(),

  // Write database
  write: (data) => saveDB(data),

  // Log asset history helper
  logHistory: (assetCode, action, actorName, issueId = null) => {
    const data = loadDB();
    const newLog = {
      id: `hist_${Math.random().toString(36).substr(2, 9)}`,
      assetCode,
      date: new Date().toISOString().split('T')[0],
      action,
      actorName,
      issueId
    };
    data.history.push(newLog);
    saveDB(data);
    return newLog;
  }
};

module.exports = { db, initDB };

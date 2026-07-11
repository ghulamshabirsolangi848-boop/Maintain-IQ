const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const { db, initDB } = require('./db');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' })); // Support base64 image uploads

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key';

// ----------------------------------------------------
// MIDDLEWARES
// ----------------------------------------------------

// Verify JWT Token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ message: 'Access denied. Token missing.' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid or expired token.' });
    req.user = user;
    next();
  });
};

// Check User Roles
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Unauthorized access.' });
    }
    next();
  };
};

// ----------------------------------------------------
// AUTH ENDPOINTS
// ----------------------------------------------------

app.post('/api/auth/register', async (req, res) => {
  const { username, password, role, name, contact } = req.body;
  if (!username || !password || !role || !name) {
    return res.status(400).json({ message: 'Please provide all required fields.' });
  }

  const data = db.read();
  const existingUser = data.users.find(u => u.username.toLowerCase() === username.toLowerCase());
  if (existingUser) {
    return res.status(400).json({ message: 'Username is already taken.' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = {
      id: `usr_${Math.random().toString(36).substr(2, 9)}`,
      username,
      password: passwordHash,
      role,
      name,
      contact: contact || ''
    };
    data.users.push(newUser);
    db.write(data);

    res.status(201).json({ message: 'User registered successfully!' });
  } catch (error) {
    res.status(500).json({ message: 'Error registering user.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Please provide username and password.' });
  }

  const data = db.read();
  const user = data.users.find(u => u.username.toLowerCase() === username.toLowerCase());
  if (!user) {
    return res.status(400).json({ message: 'Invalid credentials.' });
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return res.status(400).json({ message: 'Invalid credentials.' });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      name: user.name
    }
  });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// ----------------------------------------------------
// ASSET ENDPOINTS (AUTHENTICATED)
// ----------------------------------------------------

// Get All Assets
app.get('/api/assets', authenticateToken, (req, res) => {
  const data = db.read();
  res.json(data.assets);
});

// Create Asset
app.post('/api/assets', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  const { code, name, category, location, condition, status, lastServiceDate, nextServiceDate, assignedTechnicianId } = req.body;

  if (!code || !name || !category || !location) {
    return res.status(400).json({ message: 'Missing required asset fields.' });
  }

  const data = db.read();
  const duplicate = data.assets.find(a => a.code.toUpperCase() === code.toUpperCase());
  if (duplicate) {
    return res.status(400).json({ message: `Asset code '${code}' already exists.` });
  }

  const newAsset = {
    id: `ast_${Math.random().toString(36).substr(2, 9)}`,
    code: code.toUpperCase(),
    name,
    category,
    location,
    condition: condition || 'Good',
    status: status || 'Operational',
    lastServiceDate: lastServiceDate || '',
    nextServiceDate: nextServiceDate || '',
    assignedTechnicianId: assignedTechnicianId || ''
  };

  data.assets.push(newAsset);
  db.write(data);

  db.logHistory(newAsset.code, 'Asset Registered', req.user.name);

  res.status(201).json(newAsset);
});

// Update Asset (Admin / Technician editing fields)
app.put('/api/assets/:code', authenticateToken, async (req, res) => {
  const { name, category, location, condition, status, lastServiceDate, nextServiceDate, assignedTechnicianId } = req.body;
  const assetCode = req.params.code.toUpperCase();

  const data = db.read();
  const assetIndex = data.assets.findIndex(a => a.code === assetCode);
  if (assetIndex === -1) {
    return res.status(404).json({ message: 'Asset not found.' });
  }

  const asset = data.assets[assetIndex];

  // Logic validations
  if (nextServiceDate && lastServiceDate && new Date(nextServiceDate) < new Date(lastServiceDate)) {
    return res.status(400).json({ message: 'Next service date cannot be before the last service date.' });
  }

  // Update fields
  const updatedAsset = {
    ...asset,
    name: name !== undefined ? name : asset.name,
    category: category !== undefined ? category : asset.category,
    location: location !== undefined ? location : asset.location,
    condition: condition !== undefined ? condition : asset.condition,
    status: status !== undefined ? status : asset.status,
    lastServiceDate: lastServiceDate !== undefined ? lastServiceDate : asset.lastServiceDate,
    nextServiceDate: nextServiceDate !== undefined ? nextServiceDate : asset.nextServiceDate,
    assignedTechnicianId: assignedTechnicianId !== undefined ? assignedTechnicianId : asset.assignedTechnicianId
  };

  data.assets[assetIndex] = updatedAsset;
  db.write(data);

  // Log changes in history
  if (status && status !== asset.status) {
    db.logHistory(assetCode, `Status changed to ${status}`, req.user.name);
  } else {
    db.logHistory(assetCode, `Asset details updated`, req.user.name);
  }

  res.json(updatedAsset);
});

// Delete Asset (Admin only)
app.delete('/api/assets/:code', authenticateToken, authorizeRoles('Admin'), (req, res) => {
  const assetCode = req.params.code.toUpperCase();
  const data = db.read();
  
  const assetIndex = data.assets.findIndex(a => a.code === assetCode);
  if (assetIndex === -1) {
    return res.status(404).json({ message: 'Asset not found.' });
  }

  data.assets.splice(assetIndex, 1);
  // Keep history entries for compliance, but update database
  db.write(data);
  res.json({ message: 'Asset deleted successfully.' });
});

// ----------------------------------------------------
// PUBLIC ASSET ENDPOINTS (SECURE & NO AUTH)
// ----------------------------------------------------

// Get safe public asset details
app.get('/api/public/assets/:code', (req, res) => {
  const assetCode = req.params.code.toUpperCase();
  const data = db.read();

  const asset = data.assets.find(a => a.code === assetCode);
  if (!asset) {
    return res.status(404).json({ message: 'Asset not found.' });
  }

  // Expose ONLY safe details
  const publicAsset = {
    code: asset.code,
    name: asset.name,
    category: asset.category,
    location: asset.location,
    condition: asset.condition,
    status: asset.status,
    lastServiceDate: asset.lastServiceDate,
    nextServiceDate: asset.nextServiceDate
  };

  // Safe public timeline activities (e.g. only clean actions, no technician internal cost info)
  const assetHistory = data.history
    .filter(h => h.assetCode === assetCode)
    .map(h => ({
      date: h.date,
      action: h.action
    }));

  res.json({ asset: publicAsset, history: assetHistory });
});

// QR Code generation route
app.get('/api/assets/:code/qr', async (req, res) => {
  const assetCode = req.params.code.toUpperCase();
  const data = db.read();

  const asset = data.assets.find(a => a.code === assetCode);
  if (!asset) {
    return res.status(404).json({ message: 'Asset not found.' });
  }

  // Generate public access URL
  // We can derive a clean client route like http://localhost:5173/asset/AST-101
  const host = req.headers.referer || `http://localhost:5173`;
  const url = new URL(host);
  const publicUrl = `${url.origin}/asset/${assetCode}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(publicUrl, {
      margin: 2,
      width: 300,
      color: {
        dark: '#1e1b4b', // Indigo dark color
        light: '#ffffff'
      }
    });

    res.json({ qrCodeUrl: qrDataUrl, publicUrl });
  } catch (err) {
    res.status(500).json({ message: 'Failed to generate QR code.' });
  }
});

// ----------------------------------------------------
// GENAI AI ISSUE TRIAGE
// ----------------------------------------------------

app.post('/api/issues/triage', async (req, res) => {
  const { assetCode, complaint } = req.body;
  if (!assetCode || !complaint) {
    return res.status(400).json({ message: 'Missing assetCode or complaint.' });
  }

  const data = db.read();
  const asset = data.assets.find(a => a.code === assetCode.toUpperCase());
  if (!asset) {
    return res.status(404).json({ message: 'Asset not found.' });
  }

  // Check for repeated failure patterns in asset history
  const assetIssues = data.issues.filter(i => i.assetCode === asset.code);
  const recurringWarning = assetIssues.length >= 2 
    ? `Warning: This asset has had ${assetIssues.length} previously reported issues. Recurring issues may indicate complete failure risk.` 
    : '';

  // Check if Gemini API key exists
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && geminiKey.trim() !== '') {
    try {
      const genAI = new GoogleGenerativeAI(geminiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

      const prompt = `
You are a professional maintenance triage assistant for MaintainIQ.
Analyze the user's natural-language complaint and the asset details, then suggest structured triage parameters.

Asset Context:
- Name: ${asset.name}
- Category: ${asset.category}
- Location: ${asset.location}
- Condition: ${asset.condition}

User Complaint:
"${complaint}"

You MUST output exactly a JSON object, without code block wrapping. Structure:
{
  "title": "A short, professional title for the issue",
  "category": "Suggested category of the issue (e.g. Electrical, Mechanical, Plumbing, HVAC, Hardware, Software)",
  "priority": "Low, Medium, High, or Critical",
  "possibleCauses": ["cause 1", "cause 2", ...],
  "initialChecks": ["check 1", "check 2", ...],
  "warning": "Safety advice. Do not output anything dangerous."
}
`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      let text = response.text().trim();
      
      // Clean up markdown block wrapping if Gemini returns it
      if (text.startsWith('```json')) {
        text = text.replace(/^```json/, '').replace(/```$/, '').trim();
      } else if (text.startsWith('```')) {
        text = text.replace(/^```/, '').replace(/```$/, '').trim();
      }

      const triaged = JSON.parse(text);
      
      // Append historical recurring warning if applicable
      if (recurringWarning) {
        triaged.warning = `${recurringWarning} ${triaged.warning || ''}`.trim();
      }

      return res.json({ ...triaged, mode: 'AI' });
    } catch (err) {
      console.error('Gemini API Error, falling back to mock:', err);
    }
  }

  // Robust mock/semantic logic for offline / no-key mode
  const normalized = complaint.toLowerCase();
  let triageResult = {
    title: 'General Maintenance Request',
    category: 'General',
    priority: 'Medium',
    possibleCauses: ['Wear and tear', 'Unknown hardware fault'],
    initialChecks: ['Perform visual inspection', 'Verify power supply'],
    warning: recurringWarning || 'Advisory: Please inspect carefully.',
    mode: 'Simulated AI'
  };

  if (normalized.includes('leak') || normalized.includes('water')) {
    triageResult = {
      title: 'Water Leakage Detected',
      category: 'Plumbing / HVAC',
      priority: 'High',
      possibleCauses: ['Blocked drain pipe', 'Loose connector joint', 'Damaged seals or gaskets'],
      initialChecks: [
        'Turn off power immediately if water is close to electrical wiring',
        'Verify if main valve can be shut off to prevent flooding',
        'Place a catch basin underneath to prevent flooring damage'
      ],
      warning: (recurringWarning ? recurringWarning + ' ' : '') + 'CAUTION: Water leak near electrical lines poses a severe shock hazard.',
      mode: 'Simulated AI'
    };
  } else if (normalized.includes('flicker') || normalized.includes('display') || normalized.includes('hdmi')) {
    triageResult = {
      title: 'Display Connection / Flickering Issue',
      category: 'Electronics',
      priority: 'High',
      possibleCauses: ['Loose or damaged HDMI cable', 'Faulty display port on input source', 'Tripped display motherboard controller'],
      initialChecks: [
        'Unplug and firmly re-seat HDMI / connection cables',
        'Try switching display source device to isolate fault',
        'Ensure projector/display vent is not blocked causing overheat shutoffs'
      ],
      warning: recurringWarning || 'Advisory: Verify cable integrity before replacing major boards.',
      mode: 'Simulated AI'
    };
  } else if (normalized.includes('noise') || normalized.includes('sound') || normalized.includes('loud')) {
    triageResult = {
      title: 'Unusual Loud Noise / Vibration',
      category: 'Mechanical',
      priority: 'Medium',
      possibleCauses: ['Loose fan blades or internal mount', 'Worn out mechanical bearing', 'Accumulated dust or blockages'],
      initialChecks: [
        'Observe if noise occurs only during startup or constantly',
        'Inspect air intakes or exhausts for physical debris',
        'Gently check if outer casing screws have vibrated loose'
      ],
      warning: recurringWarning || 'Advisory: Prolonged mechanical vibration can loosen electrical contacts.',
      mode: 'Simulated AI'
    };
  } else if (normalized.includes('cool') || normalized.includes('heat') || normalized.includes('temperature')) {
    triageResult = {
      title: 'Thermoregulation / Weak Performance',
      category: 'HVAC',
      priority: 'High',
      possibleCauses: ['Clogged air filter restricting flow', 'Refrigerant leak or compressor failing', 'Faulty thermostat sensor'],
      initialChecks: [
        'Check filter cleanliness and clean/replace if heavily soiled',
        'Confirm thermostatic controls are adjusted to proper settings',
        'Ensure outdoor exhaust vents are unblocked'
      ],
      warning: recurringWarning || 'Advisory: Check air filters first before requesting gas top-ups.',
      mode: 'Simulated AI'
    };
  } else if (normalized.includes('power') || normalized.includes('dead') || normalized.includes('boot') || normalized.includes('turn on')) {
    triageResult = {
      title: 'Critical Power / Boot Failure',
      category: 'Electrical',
      priority: 'Critical',
      possibleCauses: ['Tripped main electrical fuse/breaker', 'Blown internal power supply board', 'Damaged power cord link'],
      initialChecks: [
        'Confirm if wall outlet has power using another working device',
        'Check main breaker board for tripped switches',
        'Inspect power cord for physical cuts or burns'
      ],
      warning: (recurringWarning ? recurringWarning + ' ' : '') + 'WARNING: Avoid touching frayed wiring. Ensure hands are dry before handling power supply.',
      mode: 'Simulated AI'
    };
  }

  res.json(triageResult);
});

// ----------------------------------------------------
// ISSUE WORKFLOW ENDPOINTS
// ----------------------------------------------------

// Get all issues
app.get('/api/issues', authenticateToken, (req, res) => {
  const data = db.read();
  
  // Enrich issues with technician name and asset name
  const enrichedIssues = data.issues.map(issue => {
    const asset = data.assets.find(a => a.code === issue.assetCode);
    const tech = data.users.find(u => u.id === issue.assignedTechnicianId);
    return {
      ...issue,
      assetName: asset ? asset.name : 'Unknown Asset',
      assignedTechnicianName: tech ? tech.name : 'Unassigned'
    };
  });

  res.json(enrichedIssues);
});

// Public Report Issue (No Auth)
app.post('/api/public/report', async (req, res) => {
  const { assetCode, title, description, priority, category, reporterName, reporterContact, evidence } = req.body;

  if (!assetCode || !title || !description || !priority) {
    return res.status(400).json({ message: 'Missing required report fields.' });
  }

  const data = db.read();
  const assetIndex = data.assets.findIndex(a => a.code === assetCode.toUpperCase());
  if (assetIndex === -1) {
    return res.status(404).json({ message: 'Asset not found.' });
  }

  // Create issue
  const newIssue = {
    id: `iss_${Math.random().toString(36).substr(2, 9)}`,
    issueNumber: `ISS-${Math.floor(1000 + Math.random() * 9000)}`,
    assetCode: assetCode.toUpperCase(),
    title,
    description,
    priority, // Low, Medium, High, Critical
    category,
    reporterName: reporterName || 'Anonymous',
    reporterContact: reporterContact || '',
    status: 'Reported', // Reported, Assigned, Inspection Started, Maintenance In Progress, Resolved, Closed
    assignedTechnicianId: '',
    evidence: evidence || '', // Base64 image
    reportedAt: new Date().toISOString().split('T')[0],
    resolvedAt: ''
  };

  data.issues.push(newIssue);
  
  // Update Asset Status to 'Issue Reported'
  const oldStatus = data.assets[assetIndex].status;
  data.assets[assetIndex].status = 'Issue Reported';

  db.write(data);

  // Logs
  db.logHistory(newIssue.assetCode, `Issue reported: ${title} (${newIssue.issueNumber})`, newIssue.reporterName, newIssue.id);

  res.status(201).json({
    message: 'Issue reported successfully!',
    issueNumber: newIssue.issueNumber,
    issue: newIssue
  });
});

// Update/Assign Issue (Authenticated)
app.put('/api/issues/:id', authenticateToken, (req, res) => {
  const issueId = req.params.id;
  const { status, assignedTechnicianId } = req.body;

  const data = db.read();
  const issueIndex = data.issues.findIndex(i => i.id === issueId);
  if (issueIndex === -1) {
    return res.status(404).json({ message: 'Issue not found.' });
  }

  const issue = data.issues[issueIndex];
  const oldStatus = issue.status;
  
  // Permissions: Technician can only update statuses of issues assigned to them
  if (req.user.role === 'Technician' && issue.assignedTechnicianId !== req.user.id) {
    return res.status(403).json({ message: 'You can only update issues assigned directly to you.' });
  }

  // Enforce workflow transitions
  // Statuses: Reported -> Assigned -> Inspection Started -> Maintenance In Progress -> Resolved -> Closed
  
  if (assignedTechnicianId !== undefined) {
    issue.assignedTechnicianId = assignedTechnicianId;
    if (issue.status === 'Reported' && assignedTechnicianId !== '') {
      issue.status = 'Assigned';
    }
  }

  if (status !== undefined) {
    // If issue is closed, it cannot be modified unless reopened
    if (oldStatus === 'Closed' && status !== 'Reopened' && status !== 'Closed') {
      return res.status(400).json({ message: 'Closed issues cannot be updated without reopening.' });
    }
    
    issue.status = status === 'Reopened' ? 'Reported' : status;
  }

  data.issues[issueIndex] = issue;

  // Sync Asset Status based on Issue Status
  const assetIndex = data.assets.findIndex(a => a.code === issue.assetCode);
  if (assetIndex !== -1) {
    const asset = data.assets[assetIndex];
    if (issue.status === 'Inspection Started') {
      asset.status = 'Under Inspection';
    } else if (issue.status === 'Maintenance In Progress') {
      asset.status = 'Under Maintenance';
    } else if (issue.status === 'Resolved') {
      // Don't auto-set to operational immediately until technician registers maintenance records!
      // This is handled in the maintenance record POST.
    } else if (issue.status === 'Reported') {
      asset.status = 'Issue Reported';
    } else if (issue.priority === 'Critical' && (issue.status === 'Reported' || issue.status === 'Assigned' || issue.status === 'Inspection Started')) {
      asset.status = 'Out of Service';
    }
    data.assets[assetIndex] = asset;
  }

  db.write(data);

  // Logs
  if (assignedTechnicianId && assignedTechnicianId !== issue.assignedTechnicianId) {
    const tech = data.users.find(u => u.id === assignedTechnicianId);
    db.logHistory(issue.assetCode, `Issue assigned to ${tech ? tech.name : 'None'}`, req.user.name, issue.id);
  }
  if (status && status !== oldStatus) {
    db.logHistory(issue.assetCode, `Issue status changed from ${oldStatus} to ${issue.status}`, req.user.name, issue.id);
  }

  res.json(issue);
});

// ----------------------------------------------------
// MAINTENANCE RECORDS ENDPOINTS
// ----------------------------------------------------

// Submit Maintenance Record (Technicians)
app.post('/api/maintenance', authenticateToken, (req, res) => {
  const { issueId, notes, partsUsed, cost, nextServiceDate, finalAssetCondition, evidence } = req.body;

  if (!issueId || !notes || finalAssetCondition === undefined) {
    return res.status(400).json({ message: 'Missing required maintenance record fields.' });
  }

  // Cost validation
  const parsedCost = parseFloat(cost) || 0;
  if (parsedCost < 0) {
    return res.status(400).json({ message: 'Maintenance cost cannot be negative.' });
  }

  const data = db.read();
  const issueIndex = data.issues.findIndex(i => i.id === issueId);
  if (issueIndex === -1) {
    return res.status(404).json({ message: 'Associated issue not found.' });
  }

  const issue = data.issues[issueIndex];
  const assetIndex = data.assets.findIndex(a => a.code === issue.assetCode);
  if (assetIndex === -1) {
    return res.status(404).json({ message: 'Associated asset not found.' });
  }

  const asset = data.assets[assetIndex];

  // Date validation: Next service date cannot be in the past relative to today (completion date)
  const todayStr = new Date().toISOString().split('T')[0];
  if (nextServiceDate && nextServiceDate < todayStr) {
    return res.status(400).json({ message: 'Next service date cannot be in the past.' });
  }

  // Create Maintenance Record
  const record = {
    id: `maint_${Math.random().toString(36).substr(2, 9)}`,
    issueId,
    technicianId: req.user.id,
    technicianName: req.user.name,
    notes,
    partsUsed: partsUsed || [],
    cost: parsedCost,
    serviceDate: todayStr,
    nextServiceDate: nextServiceDate || '',
    finalAssetCondition, // Good, Fair, Poor
    evidence: evidence || '' // Base64
  };

  data.maintenance.push(record);

  // Update issue to Resolved
  issue.status = 'Resolved';
  issue.resolvedAt = todayStr;
  data.issues[issueIndex] = issue;

  // Update Asset details
  asset.status = 'Operational'; // Mark operational upon successful repair resolution
  asset.condition = finalAssetCondition;
  asset.lastServiceDate = todayStr;
  if (nextServiceDate) {
    asset.nextServiceDate = nextServiceDate;
  }
  data.assets[assetIndex] = asset;

  db.write(data);

  // Log in history
  db.logHistory(asset.code, `Maintenance completed by ${req.user.name}. Asset condition: ${finalAssetCondition}. Cost: $${parsedCost}`, req.user.name, issueId);

  res.status(201).json({ message: 'Maintenance record saved and issue resolved.', record });
});

// Get maintenance records for asset
app.get('/api/maintenance/:assetCode', authenticateToken, (req, res) => {
  const assetCode = req.params.assetCode.toUpperCase();
  const data = db.read();
  
  // Find all issues for the asset
  const assetIssueIds = data.issues.filter(i => i.assetCode === assetCode).map(i => i.id);
  const records = data.maintenance.filter(m => assetIssueIds.includes(m.issueId));
  
  res.json(records);
});

// ----------------------------------------------------
// HISTORY TIMELINE LOGS
// ----------------------------------------------------

app.get('/api/history/:assetCode', authenticateToken, (req, res) => {
  const assetCode = req.params.assetCode.toUpperCase();
  const data = db.read();

  const history = data.history.filter(h => h.assetCode === assetCode);
  res.json(history.reverse()); // Show newest first
});

// ----------------------------------------------------
// DB SEED RESET (CRITICAL TEST UTILITY)
// ----------------------------------------------------

app.post('/api/debug/reset', async (req, res) => {
  // Clear all file content and re-seed
  try {
    const fs = require('fs');
    const path = require('path');
    const DB_FILE = path.join(__dirname, 'data.json');
    if (fs.existsSync(DB_FILE)) {
      fs.unlinkSync(DB_FILE);
    }
    await initDB();
    res.json({ message: 'Database reset and re-seeded successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to reset database.' });
  }
});

// Start Express Server
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`MaintainIQ server running on port ${PORT}`);
  });
});

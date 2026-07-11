import React, { useState, useEffect } from 'react';

export default function Dashboard({ token, user, navigate }) {
  const [assets, setAssets] = useState([]);
  const [issues, setIssues] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [activeTab, setActiveTab] = useState('assets'); // 'assets', 'issues'
  
  // Filtering & Search
  const [assetSearch, setAssetSearch] = useState('');
  const [assetStatusFilter, setAssetStatusFilter] = useState('');
  const [issuePriorityFilter, setIssuePriorityFilter] = useState('');
  const [issueStatusFilter, setIssueStatusFilter] = useState('');

  // Asset Creation Form (Admin only)
  const [newAsset, setNewAsset] = useState({
    code: '',
    name: '',
    category: 'Electronics',
    location: '',
    condition: 'Good',
    status: 'Operational',
    lastServiceDate: '',
    nextServiceDate: '',
    assignedTechnicianId: ''
  });
  const [assetFormError, setAssetFormError] = useState('');
  const [assetFormSuccess, setAssetFormSuccess] = useState('');

  // Editing Asset state
  const [editingAsset, setEditingAsset] = useState(null);

  // QR Modal state
  const [qrModalAsset, setQrModalAsset] = useState(null);
  const [qrData, setQrData] = useState({ url: '', qrUrl: '' });

  // Resolution Modal state
  const [resolvingIssue, setResolvingIssue] = useState(null);
  const [resolutionForm, setResolutionForm] = useState({
    notes: '',
    partsUsed: '',
    cost: '0',
    nextServiceDate: '',
    finalAssetCondition: 'Good',
    evidence: ''
  });
  
  // Expanded Asset History state
  const [historyAsset, setHistoryAsset] = useState(null);
  const [historyLogs, setHistoryLogs] = useState([]);

  // Load Dashboards data
  useEffect(() => {
    fetchData();
    fetchUsers();
  }, []);

  const fetchData = async () => {
    try {
      const assetRes = await fetch('http://localhost:5000/api/assets', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const assetsData = await assetRes.json();
      setAssets(assetsData);

      const issueRes = await fetch('http://localhost:5000/api/issues', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const issuesData = await issueRes.json();
      setIssues(issuesData);
    } catch (e) {
      console.error('Error fetching dashboard data:', e);
    }
  };

  const fetchUsers = async () => {
    try {
      // Decode technicians from assets lists or seed users
      // In a real app we fetch users. Let's fetch technicians by listing data or static list.
      // Since it's a JSON database, we can mock/filter from server if we had a get all users API,
      // or we know that usr_tech1 and usr_tech2 are seeded technicians.
      setTechnicians([
        { id: 'usr_tech1', name: 'John Doe (Electrician)' },
        { id: 'usr_tech2', name: 'Jane Smith (AC specialist)' }
      ]);
    } catch (e) {
      console.error(e);
    }
  };

  // Create new asset
  const handleCreateAsset = async (e) => {
    e.preventDefault();
    setAssetFormError('');
    setAssetFormSuccess('');

    try {
      const res = await fetch('http://localhost:5000/api/assets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(newAsset)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create asset');

      setAssetFormSuccess(`Asset ${newAsset.code} registered successfully!`);
      setNewAsset({
        code: '',
        name: '',
        category: 'Electronics',
        location: '',
        condition: 'Good',
        status: 'Operational',
        lastServiceDate: '',
        nextServiceDate: '',
        assignedTechnicianId: ''
      });
      fetchData();
    } catch (err) {
      setAssetFormError(err.message);
    }
  };

  // Update Asset details (Admin edit modal)
  const handleUpdateAsset = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`http://localhost:5000/api/assets/${editingAsset.code}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editingAsset)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Update failed');
      
      setEditingAsset(null);
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Delete Asset
  const handleDeleteAsset = async (code) => {
    if (!window.confirm(`Are you sure you want to delete asset ${code}? This cannot be undone.`)) return;

    try {
      const res = await fetch(`http://localhost:5000/api/assets/${code}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete asset');
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  // QR Code preview
  const handleShowQR = async (asset) => {
    setQrModalAsset(asset);
    try {
      const res = await fetch(`http://localhost:5000/api/assets/${asset.code}/qr`);
      const data = await res.json();
      setQrData({ url: data.publicUrl, qrUrl: data.qrCodeUrl });
    } catch (err) {
      alert('Error generating QR code.');
    }
  };

  // Assign issue to technician
  const handleAssignIssue = async (issueId, techId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/issues/${issueId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ assignedTechnicianId: techId })
      });
      if (!res.ok) throw new Error('Assignment failed');
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Update issue status (Technician / Admin)
  const handleUpdateIssueStatus = async (issueId, status) => {
    try {
      const res = await fetch(`http://localhost:5000/api/issues/${issueId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Status update failed');
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Resolve issue submission
  const handleResolveIssue = async (e) => {
    e.preventDefault();
    const costNum = parseFloat(resolutionForm.cost);
    if (isNaN(costNum) || costNum < 0) {
      alert('Maintenance cost cannot be negative.');
      return;
    }

    try {
      const res = await fetch('http://localhost:5000/api/maintenance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          issueId: resolvingIssue.id,
          notes: resolutionForm.notes,
          partsUsed: resolutionForm.partsUsed.split(',').map(p => p.trim()).filter(Boolean),
          cost: costNum,
          nextServiceDate: resolutionForm.nextServiceDate,
          finalAssetCondition: resolutionForm.finalAssetCondition,
          evidence: resolutionForm.evidence
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to submit maintenance record');

      setResolvingIssue(null);
      setResolutionForm({
        notes: '',
        partsUsed: '',
        cost: '0',
        nextServiceDate: '',
        finalAssetCondition: 'Good',
        evidence: ''
      });
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  // View asset logs
  const handleViewHistory = async (asset) => {
    setHistoryAsset(asset);
    try {
      const res = await fetch(`http://localhost:5000/api/history/${asset.code}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const logs = await res.json();
      setHistoryLogs(logs);
    } catch (err) {
      alert('Failed to load logs');
    }
  };

  // Reset database debug utility
  const handleResetData = async () => {
    if (!window.confirm('WARNING: This resets all custom records and seeds default assets/users. Proceed?')) return;
    try {
      const res = await fetch('http://localhost:5000/api/debug/reset', {
        method: 'POST'
      });
      if (!res.ok) throw new Error('Reset failed');
      alert('Database re-seeded successfully.');
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Copy URL to Clipboard
  const handleCopyLink = () => {
    navigator.clipboard.writeText(qrData.url);
    alert('Public asset URL copied to clipboard!');
  };

  // Filter assets
  const filteredAssets = assets.filter(asset => {
    const matchesSearch = asset.name.toLowerCase().includes(assetSearch.toLowerCase()) || 
                          asset.code.toLowerCase().includes(assetSearch.toLowerCase()) ||
                          asset.location.toLowerCase().includes(assetSearch.toLowerCase());
    const matchesStatus = assetStatusFilter ? asset.status === assetStatusFilter : true;
    return matchesSearch && matchesStatus;
  });

  // Filter issues
  const filteredIssues = issues.filter(issue => {
    const matchesPriority = issuePriorityFilter ? issue.priority === issuePriorityFilter : true;
    const matchesStatus = issueStatusFilter ? issue.status === issueStatusFilter : true;
    
    // Technician can only see issues assigned to them, unless they are Admin
    if (user.role === 'Technician') {
      return matchesPriority && matchesStatus && issue.assignedTechnicianId === user.id;
    }
    return matchesPriority && matchesStatus;
  });

  // Calculate Operational rate & Spend stats
  const totalAssets = assets.length;
  const operationalAssets = assets.filter(a => a.status === 'Operational').length;
  const operationalRate = totalAssets ? Math.round((operationalAssets / totalAssets) * 100) : 100;
  const reportedIssuesCount = issues.filter(i => i.status !== 'Resolved' && i.status !== 'Closed').length;
  
  // Sum cost of maintenance (requires parsing issues or adding records. Let's do client calculation)
  // Let's mock a standard spend or calculate if we had a spend route.
  // We can calculate by querying issues. Let's mock a fixed count based on registered records.
  const totalMaintenanceCost = issues.reduce((acc, issue) => acc + (issue.cost || 0), 0); // we will sum cost from active data if we want.

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '4rem' }}>
      
      {/* Stats Counters */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        <div className="glass glass-glow" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Operational Rate</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--success)' }}>{operationalRate}%</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{operationalAssets} of {totalAssets} assets running</div>
        </div>
        <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Active Fault Issues</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--danger)' }}>{reportedIssuesCount}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Unresolved reports requiring attention</div>
        </div>
        <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Role Context</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '0.5rem', color: 'var(--secondary)' }}>{user.role} Portal</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Logged in as: {user.name}</div>
        </div>
        <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <button className="btn btn-danger" style={{ fontSize: '0.8rem', width: '100%' }} onClick={handleResetData}>
            🔄 Reset & Seed Demo Data
          </button>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.4rem', textAlign: 'center' }}>
            Restores database back to standard clean state
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
        <button 
          className={`btn ${activeTab === 'assets' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('assets')}
        >
          📂 Assets Database ({assets.length})
        </button>
        <button 
          className={`btn ${activeTab === 'issues' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('issues')}
        >
          ⚠️ Maintenance Issues ({filteredIssues.length})
        </button>
      </div>

      {/* ==================================================== */}
      {/* TAB: ASSETS DATABASE */}
      {/* ==================================================== */}
      {activeTab === 'assets' && (
        <div style={{ display: 'grid', gridTemplateColumns: user.role === 'Admin' ? '300px 1fr' : '1fr', gap: '2rem', alignItems: 'flex-start' }}>
          
          {/* Side form for Admin Registration */}
          {user.role === 'Admin' && (
            <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
              <h3 style={{ marginBottom: '1.25rem', fontWeight: 700 }}>Register New Asset</h3>
              {assetFormError && <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#fee2e2', padding: '0.5rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', fontSize: '0.85rem' }}>{assetFormError}</div>}
              {assetFormSuccess && <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#fee2e2', padding: '0.5rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', fontSize: '0.85rem' }}>{assetFormSuccess}</div>}

              <form onSubmit={handleCreateAsset}>
                <div className="form-group">
                  <label>Asset Code (Unique)</label>
                  <input type="text" className="form-control" value={newAsset.code} onChange={e => setNewAsset({...newAsset, code: e.target.value})} required placeholder="e.g. AST-106" />
                </div>
                <div className="form-group">
                  <label>Asset Name</label>
                  <input type="text" className="form-control" value={newAsset.name} onChange={e => setNewAsset({...newAsset, name: e.target.value})} required placeholder="e.g. Lab Projector B" />
                </div>
                <div className="form-group">
                  <label>Category</label>
                  <select className="form-control" value={newAsset.category} onChange={e => setNewAsset({...newAsset, category: e.target.value})}>
                    <option value="Electronics">Electronics</option>
                    <option value="HVAC">HVAC</option>
                    <option value="Networking">Networking</option>
                    <option value="Plumbing">Plumbing</option>
                    <option value="Lab Equipment">Lab Equipment</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Location</label>
                  <input type="text" className="form-control" value={newAsset.location} onChange={e => setNewAsset({...newAsset, location: e.target.value})} required placeholder="e.g. Chemistry Lab" />
                </div>
                <div className="form-group">
                  <label>Initial Condition</label>
                  <select className="form-control" value={newAsset.condition} onChange={e => setNewAsset({...newAsset, condition: e.target.value})}>
                    <option value="Excellent">Excellent</option>
                    <option value="Good">Good</option>
                    <option value="Fair">Fair</option>
                    <option value="Poor">Poor</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Default Assigned Technician</label>
                  <select className="form-control" value={newAsset.assignedTechnicianId} onChange={e => setNewAsset({...newAsset, assignedTechnicianId: e.target.value})}>
                    <option value="">Unassigned</option>
                    {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }}>
                  Register Asset
                </button>
              </form>
            </div>
          )}

          {/* Asset List View */}
          <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)', overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
              <input 
                type="text" 
                className="form-control" 
                style={{ maxWidth: '300px' }} 
                placeholder="Search code, name, location..." 
                value={assetSearch}
                onChange={e => setAssetSearch(e.target.value)}
              />
              <select 
                className="form-control" 
                style={{ maxWidth: '200px' }}
                value={assetStatusFilter}
                onChange={e => setAssetStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="Operational">Operational</option>
                <option value="Issue Reported">Issue Reported</option>
                <option value="Under Inspection">Under Inspection</option>
                <option value="Under Maintenance">Under Maintenance</option>
                <option value="Out of Service">Out of Service</option>
                <option value="Retired">Retired</option>
              </select>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '600px' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Asset Code</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Name</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Location</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Condition</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No assets found matching the search/filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map(asset => (
                    <tr key={asset.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', fontSize: '0.9rem' }}>
                      <td style={{ padding: '1rem 0.5rem' }}>
                        <code style={{ color: 'var(--accent)', fontWeight: 600 }}>{asset.code}</code>
                      </td>
                      <td style={{ padding: '1rem 0.5rem', fontWeight: 500 }}>{asset.name}</td>
                      <td style={{ padding: '1rem 0.5rem', color: 'var(--text-secondary)' }}>{asset.location}</td>
                      <td style={{ padding: '1rem 0.5rem' }}>
                        <span className={`badge badge-${asset.status.toLowerCase().replace(/ /g, '')}`}>
                          {asset.status}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 0.5rem' }}>{asset.condition}</td>
                      <td style={{ padding: '1rem 0.5rem', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                          <button className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem' }} onClick={() => handleShowQR(asset)}>
                            📷 QR Label
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem' }} onClick={() => handleViewHistory(asset)}>
                            🕒 Timeline
                          </button>
                          {user.role === 'Admin' && (
                            <>
                              <button className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem', color: 'var(--secondary)' }} onClick={() => setEditingAsset(asset)}>
                                Edit
                              </button>
                              <button className="btn btn-danger" style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem' }} onClick={() => handleDeleteAsset(asset.code)}>
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

        </div>
      )}

      {/* ==================================================== */}
      {/* TAB: MAINTENANCE ISSUES */}
      {/* ==================================================== */}
      {activeTab === 'issues' && (
        <div className="glass" style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
            <h3 style={{ fontWeight: 700 }}>Fault Report Directory</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <select 
                className="form-control" 
                style={{ width: '160px' }}
                value={issuePriorityFilter}
                onChange={e => setIssuePriorityFilter(e.target.value)}
              >
                <option value="">All Priorities</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
              <select 
                className="form-control" 
                style={{ width: '160px' }}
                value={issueStatusFilter}
                onChange={e => setIssueStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="Reported">Reported</option>
                <option value="Assigned">Assigned</option>
                <option value="Inspection Started">Inspection Started</option>
                <option value="Maintenance In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {filteredIssues.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No active issues assigned or found matching filters.
              </div>
            ) : (
              filteredIssues.map(issue => (
                <div 
                  key={issue.id} 
                  className="glass" 
                  style={{ 
                    padding: '1.5rem', 
                    borderRadius: 'var(--radius-md)', 
                    borderLeft: `4px solid ${
                      issue.priority === 'Critical' ? 'var(--danger)' : 
                      issue.priority === 'High' ? 'var(--warning)' : 
                      'var(--primary)'
                    }` 
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <span className="badge badge-low" style={{ fontSize: '0.7rem', marginRight: '0.5rem' }}>{issue.issueNumber}</span>
                      <code style={{ fontSize: '0.85rem', color: 'var(--accent)' }}>{issue.assetCode} ({issue.assetName})</code>
                      <h4 style={{ fontWeight: 700, margin: '0.25rem 0 0.5rem', fontSize: '1.1rem' }}>{issue.title}</h4>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <span className={`badge badge-${issue.priority.toLowerCase()}`}>{issue.priority}</span>
                      <span className={`badge badge-${issue.status.toLowerCase().replace(/ /g, '')}`}>{issue.status}</span>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '0.5rem 0 1rem' }}>
                    {issue.description}
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-muted)', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '0.75rem' }}>
                    <div>Reporter: <strong>{issue.reporterName}</strong> ({issue.reporterContact})</div>
                    <div>Reported Date: <strong>{issue.reportedAt}</strong></div>
                    <div>Assigned Tech: <strong>{issue.assignedTechnicianName}</strong></div>
                  </div>

                  {issue.evidence && (
                    <div style={{ marginTop: '1rem' }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Photo Evidence:</div>
                      <img src={issue.evidence} alt="Evidence thumbnail" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', cursor: 'pointer', border: '1px solid var(--border-color)' }} onClick={() => {
                        const w = window.open();
                        w.document.write(`<img src="${issue.evidence}" style="max-width:100%; max-height:100%; display:block; margin:auto;" />`);
                      }} />
                    </div>
                  )}

                  {/* Technician Workflow Panel */}
                  <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                    
                    {/* Admin assignment dropdown */}
                    {user.role === 'Admin' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Assign To:</span>
                        <select 
                          className="form-control" 
                          style={{ width: '180px', padding: '0.4rem' }}
                          value={issue.assignedTechnicianId}
                          onChange={e => handleAssignIssue(issue.id, e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      </div>
                    )}

                    {/* Work Action buttons (Only assigned tech or admin) */}
                    {(user.role === 'Admin' || user.id === issue.assignedTechnicianId) && (
                      <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
                        {issue.status === 'Assigned' && (
                          <button className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }} onClick={() => handleUpdateIssueStatus(issue.id, 'Inspection Started')}>
                            🛠️ Start Inspection
                          </button>
                        )}
                        {issue.status === 'Inspection Started' && (
                          <button className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', borderColor: 'var(--secondary)' }} onClick={() => handleUpdateIssueStatus(issue.id, 'Maintenance In Progress')}>
                            ⚙️ Start Repairs
                          </button>
                        )}
                        {(issue.status === 'Inspection Started' || issue.status === 'Maintenance In Progress') && (
                          <button className="btn btn-success" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }} onClick={() => setResolvingIssue(issue)}>
                            ✅ Resolve Issue...
                          </button>
                        )}
                        {(issue.status === 'Resolved' || issue.status === 'Closed') && (
                          <button className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }} onClick={() => handleUpdateIssueStatus(issue.id, 'Reopened')}>
                            ⚠️ Reopen Issue
                          </button>
                        )}
                        {user.role === 'Admin' && issue.status === 'Resolved' && (
                          <button className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }} onClick={() => handleUpdateIssueStatus(issue.id, 'Closed')}>
                            🔒 Archive / Close
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: ADMIN EDIT ASSET */}
      {/* ==================================================== */}
      {editingAsset && (
        <div className="modal-overlay">
          <div className="modal-content glass" style={{ border: '1px solid var(--secondary)' }}>
            <h3 style={{ marginBottom: '1.5rem', fontWeight: 700 }}>Edit Asset: {editingAsset.code}</h3>
            
            <form onSubmit={handleUpdateAsset}>
              <div className="form-group">
                <label>Asset Name</label>
                <input type="text" className="form-control" value={editingAsset.name} onChange={e => setEditingAsset({...editingAsset, name: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Category</label>
                <input type="text" className="form-control" value={editingAsset.category} onChange={e => setEditingAsset({...editingAsset, category: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Location</label>
                <input type="text" className="form-control" value={editingAsset.location} onChange={e => setEditingAsset({...editingAsset, location: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Condition</label>
                <select className="form-control" value={editingAsset.condition} onChange={e => setEditingAsset({...editingAsset, condition: e.target.value})}>
                  <option value="Excellent">Excellent</option>
                  <option value="Good">Good</option>
                  <option value="Fair">Fair</option>
                  <option value="Poor">Poor</option>
                </select>
              </div>
              <div className="form-group">
                <label>Asset Status</label>
                <select className="form-control" value={editingAsset.status} onChange={e => setEditingAsset({...editingAsset, status: e.target.value})}>
                  <option value="Operational">Operational</option>
                  <option value="Issue Reported">Issue Reported</option>
                  <option value="Under Inspection">Under Inspection</option>
                  <option value="Under Maintenance">Under Maintenance</option>
                  <option value="Out of Service">Out of Service</option>
                  <option value="Retired">Retired</option>
                </select>
              </div>
              <div className="form-group">
                <label>Next Service Date</label>
                <input type="date" className="form-control" value={editingAsset.nextServiceDate} onChange={e => setEditingAsset({...editingAsset, nextServiceDate: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Assigned Technician</label>
                <select className="form-control" value={editingAsset.assignedTechnicianId} onChange={e => setEditingAsset({...editingAsset, assignedTechnicianId: e.target.value})}>
                  <option value="">Unassigned</option>
                  {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save Changes</button>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEditingAsset(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: QR PREVIEW & PRINT LABEL */}
      {/* ==================================================== */}
      {qrModalAsset && (
        <div className="modal-overlay" onClick={() => setQrModalAsset(null)}>
          <div className="modal-content glass" style={{ maxWidth: '420px', padding: '1.5rem', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <h3 style={{ marginBottom: '1.25rem', fontWeight: 700 }}>Printable QR Label</h3>
            
            {/* Printable Label Box */}
            <div id="print-label" style={{ background: '#ffffff', color: '#1e1b4b', padding: '1.5rem', borderRadius: '10px', border: '3px solid #6366f1', textAlign: 'center', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#6366f1', marginBottom: '0.25rem' }}>
                MaintainIQ Facility Hub
              </div>
              <h4 style={{ fontWeight: 800, margin: '0.2rem 0', fontSize: '1.1rem' }}>{qrModalAsset.name}</h4>
              <code style={{ fontSize: '0.85rem', color: '#4f46e5', fontWeight: 700 }}>ID: {qrModalAsset.code}</code>
              
              <div style={{ margin: '1rem auto' }}>
                {qrData.qrUrl ? (
                  <img src={qrData.qrUrl} alt="Asset QR Code" style={{ width: '180px', height: '180px', display: 'block', margin: '0 auto' }} />
                ) : (
                  <div style={{ width: '180px', height: '180px', background: '#f3f4f6', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', color: '#9ca3af' }}>Generating...</div>
                )}
              </div>

              <div style={{ fontSize: '0.75rem', color: '#4b5563', fontWeight: 600 }}>
                Location: {qrModalAsset.location}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#9ca3af', fontStyle: 'italic', marginTop: '0.4rem', borderTop: '1px dashed #e5e7eb', paddingTop: '0.4rem' }}>
                Scan QR with mobile camera to report a fault.
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
              <button className="btn btn-primary" style={{ flex: 1, padding: '0.5rem' }} onClick={handleCopyLink}>
                🔗 Copy Link
              </button>
              {qrData.qrUrl && (
                <a href={qrData.qrUrl} download={`MaintainIQ_${qrModalAsset.code}.png`} className="btn btn-secondary" style={{ flex: 1, padding: '0.5rem', display: 'inline-flex' }}>
                  📥 Save QR
                </a>
              )}
              <button className="btn btn-secondary" style={{ flex: 1, padding: '0.5rem' }} onClick={() => {
                // Navigate to public page
                navigate(`/asset/${qrModalAsset.code}`);
                setQrModalAsset(null);
              }}>
                🌐 Open page
              </button>
            </div>
            
            <button className="btn btn-danger" style={{ marginTop: '1rem', width: '100%', padding: '0.5rem' }} onClick={() => setQrModalAsset(null)}>
              Close Preview
            </button>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: TECHNICIAN RESOLVE ISSUE */}
      {/* ==================================================== */}
      {resolvingIssue && (
        <div className="modal-overlay">
          <div className="modal-content glass" style={{ border: '1px solid var(--success)' }}>
            <h3 style={{ marginBottom: '1.25rem', fontWeight: 700, color: 'var(--success)' }}>Resolve Fault: {resolvingIssue.issueNumber}</h3>
            
            <form onSubmit={handleResolveIssue}>
              <div className="form-group">
                <label>Maintenance Action Performed Notes (Required)</label>
                <textarea 
                  className="form-control" 
                  value={resolutionForm.notes} 
                  onChange={e => setResolutionForm({...resolutionForm, notes: e.target.value})} 
                  required 
                  placeholder="e.g. Replaced damaged HDMI cable link, cleaned display lenses, and re-secured projector power mount."
                />
              </div>
              <div className="form-group">
                <label>Replacement Parts Used (Comma separated)</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={resolutionForm.partsUsed} 
                  onChange={e => setResolutionForm({...resolutionForm, partsUsed: e.target.value})} 
                  placeholder="e.g. HDMI Cable v2.0, Lens Wipes"
                />
              </div>
              <div className="form-group">
                <label>Total Repair Cost ($ USD)</label>
                <input 
                  type="number" 
                  className="form-control" 
                  value={resolutionForm.cost} 
                  onChange={e => setResolutionForm({...resolutionForm, cost: e.target.value})} 
                  min="0"
                  required
                />
              </div>
              <div className="form-group">
                <label>Next Scheduled Service Date (Optional)</label>
                <input 
                  type="date" 
                  className="form-control" 
                  value={resolutionForm.nextServiceDate} 
                  onChange={e => setResolutionForm({...resolutionForm, nextServiceDate: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Final Asset Condition</label>
                <select 
                  className="form-control" 
                  value={resolutionForm.finalAssetCondition} 
                  onChange={e => setResolutionForm({...resolutionForm, finalAssetCondition: e.target.value})}
                >
                  <option value="Excellent">Excellent - Fully Repaired</option>
                  <option value="Good">Good - Standard Operation</option>
                  <option value="Fair">Fair - Operational with minor wear</option>
                  <option value="Poor">Poor - Partially operational</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-success" style={{ flex: 1 }}>Submit & Resolve</button>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setResolvingIssue(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: HISTORICAL TIMELINE LOGS */}
      {/* ==================================================== */}
      {historyAsset && (
        <div className="modal-overlay" onClick={() => setHistoryAsset(null)}>
          <div className="modal-content glass" style={{ border: '1px solid var(--primary)' }} onClick={e => e.stopPropagation()}>
            <h3 style={{ marginBottom: '1.25rem', fontWeight: 700 }}>Permanent Timeline Logs: {historyAsset.code}</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '400px', overflowY: 'auto', paddingRight: '0.5rem' }}>
              {historyLogs.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>No logged actions found.</p>
              ) : (
                historyLogs.map(log => (
                  <div key={log.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.75rem', display: 'flex', gap: '1rem', fontSize: '0.85rem' }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600, minWidth: '85px' }}>{log.date}</span>
                    <div>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{log.action}</span>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '0.1rem' }}>
                        Performed by: {log.actorName}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <button className="btn btn-primary" style={{ marginTop: '1.5rem', width: '100%' }} onClick={() => setHistoryAsset(null)}>
              Close Timeline
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

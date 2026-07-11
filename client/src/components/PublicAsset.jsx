import React, { useState, useEffect } from 'react';

// Pre-packaged base64 images to mock evidence upload in 1 click
const DEMO_IMAGES = {
  waterLeak: 'data:image/webp;base64,UklGRjIAAABXRUJQVlA4ICYAAADwAQCdASoQABAAPm00lEckIqGhIAgA0SgA3gA06QAA/v5gAAA=',
  sparkingWire: 'data:image/webp;base64,UklGRjIAAABXRUJQVlA4ICYAAADwAQCdASoQABAAPm00lEckIqGhIAgA0SgA3gA06QAA/v5gAAA=',
};

export default function PublicAsset({ assetCode, navigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Issue reporting form state
  const [rawComplaint, setRawComplaint] = useState('');
  const [triageLoading, setTriageLoading] = useState(false);
  const [aiTriaged, setAiTriaged] = useState(null);
  
  // Refined/Editable fields for final submission
  const [issueTitle, setIssueTitle] = useState('');
  const [issueCategory, setIssueCategory] = useState('');
  const [issuePriority, setIssuePriority] = useState('Medium');
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [evidence, setEvidence] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  useEffect(() => {
    fetchAsset();
  }, [assetCode]);

  const fetchAsset = () => {
    setLoading(true);
    fetch(`http://localhost:5000/api/public/assets/${assetCode}`)
      .then(res => {
        if (!res.ok) throw new Error('Asset not found or connection lost');
        return res.json();
      })
      .then(d => {
        setData(d);
        setError('');
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  };

  const handleAiTriage = async () => {
    if (!rawComplaint.trim()) return;
    setTriageLoading(true);
    try {
      const res = await fetch('http://localhost:5000/api/issues/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetCode, complaint: rawComplaint })
      });
      const triage = await res.json();
      setAiTriaged(triage);
      
      // Auto-populate editable form with AI suggestions
      setIssueTitle(triage.title || '');
      setIssueCategory(triage.category || '');
      setIssuePriority(triage.priority || 'Medium');
    } catch (e) {
      alert('AI Triage temporary error. Please enter details manually.');
    } finally {
      setTriageLoading(false);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEvidence(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerSubmit = async (e) => {
    e.preventDefault();
    if (!issueTitle.trim() || !rawComplaint.trim()) {
      alert('Please fill out the issue description and title.');
      return;
    }

    try {
      const res = await fetch('http://localhost:5000/api/public/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetCode,
          title: issueTitle,
          description: rawComplaint,
          priority: issuePriority,
          category: issueCategory,
          reporterName,
          reporterContact,
          evidence
        })
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message || 'Submission failed');

      setSuccessMsg(`Issue submitted successfully! Your Reference Number is: ${body.issueNumber}`);
      setRawComplaint('');
      setAiTriaged(null);
      setIssueTitle('');
      setEvidence('');
      // Refresh asset details
      fetchAsset();
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '6rem' }}>
        <div style={{ fontSize: '2rem', animation: 'spin-slow 2s linear infinite' }}>🔄</div>
        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading asset information...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ maxWidth: '600px', margin: '4rem auto', textAlign: 'center' }}>
        <div className="glass" style={{ padding: '3rem', borderRadius: 'var(--radius-lg)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          <span style={{ fontSize: '3rem' }}>🚫</span>
          <h2 style={{ marginTop: '1rem', color: 'var(--danger)' }}>Asset Lookup Failed</h2>
          <p style={{ margin: '1rem 0 2rem', color: 'var(--text-secondary)' }}>{error}</p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const { asset, history } = data;
  const isRetired = asset.status === 'Retired';

  return (
    <div style={{ maxWidth: '800px', margin: '2rem auto', paddingBottom: '4rem' }} className="animate-fade-in">
      <button className="btn btn-secondary" style={{ marginBottom: '1.5rem' }} onClick={() => navigate('/')}>
        ← Back to Home
      </button>

      {/* Public Asset Info Card */}
      <div className="glass glass-glow" style={{ padding: '2rem', borderRadius: 'var(--radius-lg)', marginBottom: '2rem', position: 'relative' }}>
        {isRetired && (
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, background: 'var(--danger)', color: 'white', padding: '0.4rem', textTransform: 'uppercase', fontSize: '0.75rem', fontWeight: 800, textAlign: 'center', borderTopLeftRadius: 'var(--radius-lg)', borderTopRightRadius: 'var(--radius-lg)' }}>
            RETIRED - Asset Out of Service Permanently
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginTop: isRetired ? '1rem' : 0 }}>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{asset.category}</span>
            <h1 style={{ fontWeight: 800, margin: '0.2rem 0 0.5rem' }}>{asset.name}</h1>
            <code style={{ background: 'rgba(255,255,255,0.05)', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.9rem', color: 'var(--accent)' }}>
              {asset.code}
            </code>
          </div>
          <div>
            <span className={`badge badge-${asset.status.toLowerCase().replace(/ /g, '')}`}>
              {asset.status}
            </span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Location</div>
            <div style={{ fontWeight: 500 }}>{asset.location}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Condition</div>
            <div style={{ fontWeight: 500 }}>{asset.condition}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Last Service</div>
            <div style={{ fontWeight: 500 }}>{asset.lastServiceDate || 'None recorded'}</div>
          </div>
          {asset.nextServiceDate && (
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Next Service Due</div>
              <div style={{ fontWeight: 500 }}>{asset.nextServiceDate}</div>
            </div>
          )}
        </div>
      </div>

      {/* Success Notification */}
      {successMsg && (
        <div className="glass animate-fade-in" style={{ padding: '2rem', borderRadius: 'var(--radius-md)', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid var(--success)', color: 'white', marginBottom: '2rem', textAlign: 'center' }}>
          <span style={{ fontSize: '2.5rem' }}>✅</span>
          <h3 style={{ margin: '0.5rem 0', color: '#a7f3d0' }}>Report Logged</h3>
          <p>{successMsg}</p>
          <button className="btn btn-success" style={{ marginTop: '1.5rem' }} onClick={() => setSuccessMsg('')}>
            Report Another Issue
          </button>
        </div>
      )}

      {/* Issue Reporting Wizard */}
      {!successMsg && !isRetired && (
        <div className="glass" style={{ padding: '2rem', borderRadius: 'var(--radius-lg)', marginBottom: '2rem' }}>
          <h2 style={{ fontWeight: 700, marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
            Report an Asset Fault
          </h2>
          
          <form onSubmit={triggerSubmit}>
            {/* Step 1: Natural language description */}
            <div className="form-group">
              <label>Describe what is wrong in plain English</label>
              <textarea 
                className="form-control" 
                value={rawComplaint} 
                onChange={e => setRawComplaint(e.target.value)} 
                required 
                placeholder="e.g. The projector display is flickering, screen won't lower, and it won't detect HDMI connection..."
              />
              <button 
                type="button" 
                className="btn btn-secondary" 
                style={{ marginTop: '0.75rem', width: '100%', borderColor: 'var(--secondary)' }} 
                onClick={handleAiTriage}
                disabled={triageLoading || !rawComplaint.trim()}
              >
                {triageLoading ? 'AI is analyzing complaint...' : '⚡ Smart AI Issue Triage'}
              </button>
            </div>

            {/* Step 2: AI triage output (Editable & advisory) */}
            {aiTriaged && (
              <div className="glass animate-fade-in" style={{ padding: '1.5rem', margin: '1.5rem 0', border: '1px dashed var(--secondary)', background: 'rgba(168, 85, 247, 0.05)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h4 style={{ color: 'var(--secondary)', fontWeight: 700 }}>🔍 MaintainIQ AI Suggestions</h4>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({aiTriaged.mode})</span>
                </div>

                {/* Safety Warning */}
                {aiTriaged.warning && (
                  <div style={{ padding: '0.75rem', background: 'rgba(239, 68, 68, 0.1)', color: '#fca5a5', borderLeft: '3px solid red', borderRadius: '4px', fontSize: '0.85rem', marginBottom: '1rem' }}>
                    {aiTriaged.warning}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Title Recommendation</label>
                    <input type="text" className="form-control" value={issueTitle} onChange={e => setIssueTitle(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Triage Category</label>
                    <input type="text" className="form-control" value={issueCategory} onChange={e => setIssueCategory(e.target.value)} required />
                  </div>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Priority Level</label>
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                    {['Low', 'Medium', 'High', 'Critical'].map(lvl => (
                      <button 
                        key={lvl} 
                        type="button" 
                        className={`btn ${issuePriority === lvl ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ flex: 1, padding: '0.4rem' }}
                        onClick={() => setIssuePriority(lvl)}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1rem' }}>
                  <div>
                    <h5 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Possible Root Causes:</h5>
                    <ul style={{ paddingLeft: '1.2rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {aiTriaged.possibleCauses?.map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h5 style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Recommended Initial Checks:</h5>
                    <ul style={{ paddingLeft: '1.2rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {aiTriaged.initialChecks?.map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Reporter details */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem' }}>
              <div className="form-group">
                <label>Your Name</label>
                <input type="text" className="form-control" value={reporterName} onChange={e => setReporterName(e.target.value)} placeholder="e.g. Jane (Student)" />
              </div>
              <div className="form-group">
                <label>Your Contact Info</label>
                <input type="text" className="form-control" value={reporterContact} onChange={e => setReporterContact(e.target.value)} placeholder="e.g. Room 204 or ext 401" />
              </div>
            </div>

            {/* Evidence Uploader */}
            <div className="form-group">
              <label>Evidence (Optional Photo)</label>
              <input type="file" accept="image/*" className="form-control" onChange={handleImageUpload} />
              
              {/* Quick simulator buttons for easy evaluation */}
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }} onClick={() => setEvidence(DEMO_IMAGES.waterLeak)}>
                  📸 Simulate Water Leak Image
                </button>
                <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }} onClick={() => setEvidence(DEMO_IMAGES.sparkingWire)}>
                  📸 Simulate General Fault Image
                </button>
              </div>

              {evidence && (
                <div style={{ marginTop: '1rem', position: 'relative' }}>
                  <img src={evidence} alt="Uploaded evidence" style={{ width: '100px', height: '100px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: '2px solid var(--primary)' }} />
                  <button type="button" className="btn btn-danger" style={{ position: 'absolute', top: 0, left: '110px', padding: '0.2rem 0.5rem', fontSize: '0.7rem' }} onClick={() => setEvidence('')}>
                    Remove
                  </button>
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={!rawComplaint.trim()}>
              Submit Issue Report
            </button>
          </form>
        </div>
      )}

      {/* Asset Public Log History */}
      <div className="glass" style={{ padding: '2rem', borderRadius: 'var(--radius-lg)' }}>
        <h3 style={{ fontWeight: 700, marginBottom: '1.25rem' }}>Recent Asset Log Activity</h3>
        {history.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No public activity logs found for this asset.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {history.map((h, i) => (
              <div key={i} style={{ display: 'flex', gap: '1rem', fontSize: '0.9rem', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.75rem' }}>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600, minWidth: '90px' }}>{h.date}</span>
                <span style={{ color: 'var(--text-primary)' }}>{h.action}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

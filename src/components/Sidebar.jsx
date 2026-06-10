import React, { useState, useEffect } from 'react';
import { Play, Copy, Check } from 'lucide-react';

export default function Sidebar({
  node,
  onUpdateNodeProperties,
  onUpdateNodeName,
  onClose,
  onRunNode
}) {
  const [activeTab, setActiveTab] = useState('params');
  const [localName, setLocalName] = useState(node.name);
  const [copied, setCopied] = useState(false);

  // Sync local name when node changes
  useEffect(() => {
    setLocalName(node.name);
    // Keep 'params' as the default tab when selecting a new node
    setActiveTab('params');
  }, [node.id, node.name]);

  const handleNameChange = (e) => {
    setLocalName(e.target.value);
    onUpdateNodeName(node.id, e.target.value);
  };

  const updateProperty = (key, value) => {
    onUpdateNodeProperties(node.id, {
      ...node.properties,
      [key]: value
    });
  };

  const copyWebhookUrl = () => {
    const url = `https://n8n-clone.api/v1/webhook${node.properties?.path || '/leads'}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderParameters = () => {
    const props = node.properties || {};

    switch (node.type) {
      case 'webhook':
        return (
          <>
            <div className="webhook-trigger-box">
              <span className="form-label" style={{ color: 'var(--accent-color)' }}>Production URL</span>
              <div className="webhook-url-input-group">
                <input
                  type="text"
                  readOnly
                  value={`https://n8n-clone.api/v1/webhook${props.path || '/leads'}`}
                />
                <button className="btn" style={{ padding: '0 8px', height: '28px' }} onClick={copyWebhookUrl}>
                  {copied ? <Check size={14} color="var(--success-color)" /> : <Copy size={14} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Webhook URL Path</label>
              <input
                type="text"
                className="form-input"
                value={props.path || ''}
                onChange={(e) => updateProperty('path', e.target.value)}
                placeholder="/webhook/leads"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Test Trigger Mock Payload (JSON Array or Object)</label>
              <textarea
                className="form-textarea"
                style={{ height: '140px' }}
                value={props.mockPayload || ''}
                onChange={(e) => updateProperty('mockPayload', e.target.value)}
                placeholder={`{\n  "id": 1,\n  "name": "Jane Doe"\n}`}
              />
            </div>

            <div className="info-box">
              Use the payload editor above to simulate post/get requests. Click the "Trigger Webhook" button below or on the node header to test this workflow branch.
            </div>
          </>
        );

      case 'schedule':
        return (
          <>
            <div className="form-group">
              <label className="form-label">Trigger Interval</label>
              <select
                className="form-select"
                value={props.interval || '10'}
                onChange={(e) => updateProperty('interval', e.target.value)}
              >
                <option value="5">Every 5 Seconds</option>
                <option value="10">Every 10 Seconds</option>
                <option value="30">Every 30 Seconds</option>
                <option value="60">Every 1 Minute (60s)</option>
              </select>
            </div>
            <div className="info-box">
              This node automatically triggers the downstream flow repeatedly at the configured interval. Useful for scheduling periodic updates.
            </div>
          </>
        );

      case 'manual':
        return (
          <>
            <div className="form-group">
              <label className="form-label">Mock Start Payload (JSON Array or Object)</label>
              <textarea
                className="form-textarea"
                style={{ height: '180px' }}
                value={props.mockPayload || ''}
                onChange={(e) => updateProperty('mockPayload', e.target.value)}
                placeholder={`[\n  { "name": "Jane", "status": "active" }\n]`}
              />
            </div>
            <div className="info-box">
              Click the "Run Node" button below to initiate manual flow execution with the payload defined above.
            </div>
          </>
        );

      case 'httpRequest':
        return (
          <>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">HTTP Method</label>
                <select
                  className="form-select"
                  value={props.method || 'GET'}
                  onChange={(e) => updateProperty('method', e.target.value)}
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">URL Endpoint</label>
              <input
                type="text"
                className="form-input"
                value={props.url || ''}
                onChange={(e) => updateProperty('url', e.target.value)}
                placeholder="https://api.example.com/data"
              />
            </div>

            <div className="info-box">
              🚀 <strong>Tip:</strong> If the destination API doesn't support CORS (like private endpoints), we will return a highly convincing simulated JSON response based on the URL so your automation logic runs correctly.
            </div>

            <div className="form-group">
              <label className="form-label">Headers (JSON array of key-value pairs)</label>
              <textarea
                className="form-textarea"
                style={{ height: '80px', fontFamily: 'var(--font-mono)' }}
                value={props.headers || '[]'}
                onChange={(e) => updateProperty('headers', e.target.value)}
                placeholder='[{"key": "Authorization", "value": "Bearer token"}]'
              />
            </div>

            <div className="form-group">
              <label className="form-label">Body Payload (for POST/PUT)</label>
              <textarea
                className="form-textarea"
                style={{ height: '100px' }}
                value={props.body || ''}
                onChange={(e) => updateProperty('body', e.target.value)}
                placeholder='{"status": "completed"}'
                disabled={props.method === 'GET' || props.method === 'DELETE'}
              />
            </div>
          </>
        );

      case 'code':
        return (
          <>
            <div className="form-group">
              <label className="form-label">JavaScript Code Execution</label>
              <div className="code-editor-container">
                <div className="code-editor-header">
                  <span>main(items) - returns Array</span>
                </div>
                <textarea
                  className="form-textarea"
                  style={{
                    height: '240px',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    lineHeight: '1.5',
                    backgroundColor: '#121316',
                    border: 'none',
                    borderRadius: '0'
                  }}
                  value={props.code || ''}
                  onChange={(e) => updateProperty('code', e.target.value)}
                  placeholder="// items contains output from preceding node&#10;return items.map(item => {&#10;  return { ...item, updated: true };&#10;});"
                />
              </div>
            </div>
            <div className="info-box" style={{ background: 'rgba(255, 109, 90, 0.03)', borderColor: 'rgba(255, 109, 90, 0.2)' }}>
              ⚡ <strong>Code Context:</strong> The code executes inside a safe browser scope. The parameter `items` represents the array of JSON elements incoming from the previous node.
            </div>
          </>
        );

      case 'ifElse':
        return (
          <>
            <div className="form-group">
              <label className="form-label">JSON Field to Compare</label>
              <input
                type="text"
                className="form-input"
                value={props.field || ''}
                onChange={(e) => updateProperty('field', e.target.value)}
                placeholder="e.g. status, value, user.age"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Comparison Operator</label>
              <select
                className="form-select"
                value={props.operator || 'eq'}
                onChange={(e) => updateProperty('operator', e.target.value)}
              >
                <option value="eq">Equals (=)</option>
                <option value="ne">Not Equals (!=)</option>
                <option value="gt">Greater Than (&gt;)</option>
                <option value="gte">Greater or Equal (&gt;=)</option>
                <option value="lt">Less Than (&lt;)</option>
                <option value="lte">Less or Equal (&lt;=)</option>
                <option value="contains">Contains (String match)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Compare Value (Right Hand Side)</label>
              <input
                type="text"
                className="form-input"
                value={props.value || ''}
                onChange={(e) => updateProperty('value', e.target.value)}
                placeholder="e.g. true, 100, active"
              />
            </div>
            <div className="info-box">
              Routes data to the upper output port (True branch) if the condition matches. Otherwise, routes to the lower port (False branch).
            </div>
          </>
        );

      case 'email':
        return (
          <>
            <div className="form-group">
              <label className="form-label">Recipient Email (To)</label>
              <input
                type="text"
                className="form-input"
                value={props.to || ''}
                onChange={(e) => updateProperty('to', e.target.value)}
                placeholder="customer@domain.com or {{email}}"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Email Subject</label>
              <input
                type="text"
                className="form-input"
                value={props.subject || ''}
                onChange={(e) => updateProperty('subject', e.target.value)}
                placeholder="Hello {{name}}!"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Message Body</label>
              <textarea
                className="form-textarea"
                style={{ height: '120px' }}
                value={props.message || ''}
                onChange={(e) => updateProperty('message', e.target.value)}
                placeholder="Write your email body. Supports variables like {{name}} and {{company}}."
              />
            </div>
            <div className="info-box">
              Emails will trigger a mock transmission message with interpolations rendered from the incoming workflow state.
            </div>
          </>
        );

      case 'slack':
        return (
          <>
            <div className="form-group">
              <label className="form-label">Slack Channel</label>
              <input
                type="text"
                className="form-input"
                value={props.channel || ''}
                onChange={(e) => updateProperty('channel', e.target.value)}
                placeholder="#deals-feed"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Slack Message Template</label>
              <textarea
                className="form-textarea"
                style={{ height: '140px' }}
                value={props.message || ''}
                onChange={(e) => updateProperty('message', e.target.value)}
                placeholder="New Lead Alert! Name: {{name}}, Company: {{company}}"
              />
            </div>
            <div className="info-box">
              Outputs details to the running logs. Double brackets `{{field}}` are automatically replaced by properties of the processed JSON items.
            </div>
          </>
        );

      default:
        return null;
    }
  };

  const renderDataView = () => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left' }}>
        {node.error && (
          <div className="webhook-trigger-box" style={{ borderColor: 'var(--error-color)', backgroundColor: 'rgba(255, 93, 115, 0.05)' }}>
            <span className="form-label" style={{ color: 'var(--error-color)' }}>Execution Error</span>
            <div style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', marginTop: '4px', color: 'var(--text-primary)' }}>
              {node.error}
            </div>
          </div>
        )}

        <div className="form-group">
          <label className="form-label">Input Payload Received</label>
          {node.inputData ? (
            <div className="json-viewer-pane">
              {JSON.stringify(node.inputData, null, 2)}
            </div>
          ) : (
            <div className="json-viewer-empty">No input data received yet. Run the workflow to inspect.</div>
          )}
        </div>

        <div className="form-group">
          <label className="form-label">Output Payload Generated</label>
          {node.outputData ? (
            <div className="json-viewer-pane" style={{ color: '#60a5fa' }}>
              {JSON.stringify(node.outputData, null, 2)}
            </div>
          ) : (
            <div className="json-viewer-empty">No output data generated yet. Run the step to inspect.</div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="sidebar-panel">
      <div className="sidebar-header">
        <div className="sidebar-title-area">
          <input
            type="text"
            className="sidebar-title-input"
            value={localName}
            onChange={handleNameChange}
          />
        </div>
        <button className="btn" style={{ padding: '0 8px', height: '28px' }} onClick={onClose}>Close</button>
      </div>

      <div className="sidebar-tabs">
        <button
          className={`sidebar-tab ${activeTab === 'params' ? 'active' : ''}`}
          onClick={() => setActiveTab('params')}
        >
          Parameters
        </button>
        <button
          className={`sidebar-tab ${activeTab === 'data' ? 'active' : ''}`}
          onClick={() => setActiveTab('data')}
        >
          Data Input/Output
        </button>
      </div>

      <div className="sidebar-content">
        {activeTab === 'params' ? renderParameters() : renderDataView()}
      </div>

      <div className="sidebar-footer">
        {node.category === 'trigger' && (
          <button
            className="btn btn-primary"
            onClick={() => onRunNode(node.id)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Play size={14} /> Run Node
          </button>
        )}
        {node.category === 'action' && node.inputData && (
          <button
            className="btn btn-success"
            onClick={() => onRunNode(node.id)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Play size={14} /> Test Step
          </button>
        )}
      </div>
    </div>
  );
}

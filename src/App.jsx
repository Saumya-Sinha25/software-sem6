import React, { useState, useEffect, useRef } from 'react';
import Canvas from './components/Canvas';
import Sidebar from './components/Sidebar';
import TemplateModal from './components/TemplateModal';
import { Play, Download, Upload, Trash2, BookOpen, Clock, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';

// Default starter node setup
const DEFAULT_NODES = [
  {
    id: 'node-manual-trigger',
    name: 'Manual Trigger',
    type: 'manual',
    category: 'trigger',
    x: 150,
    y: 220,
    properties: {
      mockPayload: JSON.stringify([
        { id: 1, name: 'John Doe', email: 'john@example.com', deal_size: 4500, company: 'Acme Corp' },
        { id: 2, name: 'Sarah Connor', email: 'sarah@skynet.net', deal_size: 9000, company: 'Resistance Tech' }
      ], null, 2)
    },
    status: 'idle'
  }
];

export default function App() {
  const [nodes, setNodes] = useState(() => {
    const saved = localStorage.getItem('n8n_clone_nodes');
    return saved ? JSON.parse(saved) : DEFAULT_NODES;
  });

  const [edges, setEdges] = useState(() => {
    const saved = localStorage.getItem('n8n_clone_edges');
    return saved ? JSON.parse(saved) : [];
  });

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  
  // Simulation Toast logs
  const [simulatedTransmissions, setSimulatedTransmissions] = useState([]);
  
  // Execution Run logs
  const [runHistory, setRunHistory] = useState(() => {
    const saved = localStorage.getItem('n8n_clone_history');
    return saved ? JSON.parse(saved) : [];
  });
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // File input ref for importing JSON
  const fileInputRef = useRef(null);

  // Sync state changes to localStorage
  useEffect(() => {
    localStorage.setItem('n8n_clone_nodes', JSON.stringify(nodes));
  }, [nodes]);

  useEffect(() => {
    localStorage.setItem('n8n_clone_edges', JSON.stringify(edges));
  }, [edges]);

  useEffect(() => {
    localStorage.setItem('n8n_clone_history', JSON.stringify(runHistory));
  }, [runHistory]);

  // Set up scheduling timers for nodes of type 'schedule'
  useEffect(() => {
    const timers = [];

    nodes.forEach(node => {
      if (node.type === 'schedule') {
        const intervalSecs = Number(node.properties?.interval || 10);
        const intervalId = setInterval(() => {
          // Trigger execution automatically
          if (!isRunning) {
            triggerWorkflowFromNode(node.id);
          }
        }, intervalSecs * 1000);
        timers.push({ nodeId: node.id, intervalId });
      }
    });

    return () => {
      timers.forEach(t => clearInterval(t.intervalId));
    };
  }, [nodes, isRunning]);

  // Interpolation helper for subjects/messages (e.g. "Hello {{name}}" -> "Hello Alice")
  const interpolateTemplate = (templateStr, item) => {
    if (!templateStr) return '';
    let result = templateStr;
    
    // Support {{property}}
    const regex = /\{\{([^}]+)\}\}/g;
    let match;
    while ((match = regex.exec(templateStr)) !== null) {
      const path = match[1].trim();
      // Solve nested keys like user.name
      const val = path.split('.').reduce((acc, part) => acc && acc[part], item);
      result = result.replace(match[0], val !== undefined ? String(val) : '');
    }
    return result;
  };

  // Node position updater
  const handleUpdateNodePosition = (id, x, y) => {
    setNodes(prev => prev.map(n => n.id === id ? { ...n, x, y } : n));
  };

  // Node parameters properties updater
  const handleUpdateNodeProperties = (id, properties) => {
    setNodes(prev => prev.map(n => n.id === id ? { ...n, properties } : n));
  };

  // Node rename updater
  const handleUpdateNodeName = (id, name) => {
    setNodes(prev => prev.map(n => n.id === id ? { ...n, name } : n));
  };

  // Add new node to canvas
  const handleAddNode = (type, category, x, y) => {
    const count = nodes.filter(n => n.type === type).length;
    const readableNames = {
      webhook: 'Webhook Trigger',
      schedule: 'Schedule Trigger',
      manual: 'Manual Trigger',
      httpRequest: 'HTTP Request',
      code: 'Code Node',
      ifElse: 'IF Node',
      email: 'Email Action',
      slack: 'Slack Action'
    };
    
    // Default property configurations
    const defaultProperties = {
      webhook: { path: `/webhook-${count + 1}`, mockPayload: '{\n  "name": "Jane Doe",\n  "company": "AppTech Ltd"\n}' },
      schedule: { interval: '10' },
      manual: { mockPayload: '[\n  { "id": 1, "name": "Item A" }\n]' },
      httpRequest: { method: 'GET', url: 'https://jsonplaceholder.typicode.com/todos/1', headers: '[]', queryParams: '[]', body: '' },
      code: { code: `// input items are processed here\nreturn items.map(item => {\n  return {\n    ...item,\n    processedAt: new Date().toLocaleTimeString()\n  };\n});` },
      ifElse: { field: 'value', operator: 'eq', value: '100' },
      email: { to: 'recipient@email.com', subject: 'Report Update', message: 'Hello {{name}}, standard report details here.' },
      slack: { channel: '#general', message: 'Activity log updated for {{name}}.' }
    };

    const newNode = {
      id: `node-${type}-${Date.now()}`,
      name: `${readableNames[type] || 'Custom Node'} ${count + 1}`,
      type,
      category,
      x,
      y,
      properties: defaultProperties[type] || {},
      status: 'idle'
    };

    setNodes(prev => [...prev, newNode]);
    setSelectedNodeId(newNode.id);
  };

  // Delete node and its edges
  const handleDeleteNode = (id) => {
    setNodes(prev => prev.filter(n => n.id !== id));
    setEdges(prev => prev.filter(e => e.source !== id && e.target !== id));
    if (selectedNodeId === id) setSelectedNodeId(null);
  };

  // Create connection edge
  const handleCreateEdge = (source, sourceHandle, target, targetHandle) => {
    // Avoid self connections
    if (source === target) return;

    // Check if connection already exists to avoid duplicates
    const exists = edges.some(e => 
      e.source === source && 
      e.sourceHandle === sourceHandle && 
      e.target === target && 
      e.targetHandle === targetHandle
    );
    if (exists) return;

    // Standard nodes have only one output edge. But conditional IF-Else nodes can have multiple outputs.
    // However, to keep it clean, we allow multiple outbound paths, but only 1 inbound path per node port.
    // If target port already has an inbound edge, remove it first.
    const cleanEdges = edges.filter(e => !(e.target === target && e.targetHandle === targetHandle));

    const newEdge = {
      id: `edge-${Date.now()}`,
      source,
      sourceHandle,
      target,
      targetHandle
    };

    setEdges([...cleanEdges, newEdge]);
  };

  // Delete connection edge
  const handleDeleteEdge = (edgeId) => {
    setEdges(prev => prev.filter(e => e.id !== edgeId));
  };

  // Templates loader
  const handleLoadTemplate = (tplNodes, tplEdges) => {
    setNodes(tplNodes);
    setEdges(tplEdges);
    setSelectedNodeId(null);
    setSimulatedTransmissions([]);
  };

  // Clear canvas
  const handleClearCanvas = () => {
    if (window.confirm('Are you sure you want to clear the workspace?')) {
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
      setSimulatedTransmissions([]);
    }
  };

  // Export workflow as JSON
  const handleExportJSON = () => {
    const data = JSON.stringify({ nodes, edges }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `n8n-workflow-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Import workflow from JSON file
  const handleImportJSON = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          setNodes(parsed.nodes.map(n => ({ ...n, status: 'idle', outputData: null, inputData: null, error: null })));
          setEdges(parsed.edges);
          setSelectedNodeId(null);
          alert('Workflow imported successfully!');
        } else {
          alert('Invalid workflow format. Missing nodes or edges arrays.');
        }
      } catch (err) {
        alert('Failed to parse JSON file.');
      }
    };
    reader.readAsText(file);
    // Reset file input value
    e.target.value = null;
  };

  // Visual simulation helper: add slack/email toast popups
  const logSimulatedTransmission = (type, recipient, title, content) => {
    const id = Date.now() + Math.random().toString(36).substr(2, 5);
    const log = { id, type, recipient, title, content, timestamp: new Date().toLocaleTimeString() };
    setSimulatedTransmissions(prev => [log, ...prev].slice(0, 5)); // Keep last 5
    
    // Automatically fade out after 6 seconds
    setTimeout(() => {
      setSimulatedTransmissions(prev => prev.filter(t => t.id !== id));
    }, 6000);
  };

  // ==========================================
  //      Visual Workflow Simulation Engine
  // ==========================================

  const triggerWorkflowFromNode = async (startNodeId) => {
    if (isRunning) return;
    setIsRunning(true);
    
    // Clear previous execution statuses/errors
    setNodes(prev => prev.map(n => ({
      ...n,
      status: 'idle',
      error: null
    })));

    const startTime = Date.now();
    const runLogs = {}; // node.id -> outputData

    // Find starting node
    const startNode = nodes.find(n => n.id === startNodeId);
    if (!startNode) {
      setIsRunning(false);
      return;
    }

    // Initialize execution queue: [{ nodeId: string, incomingData: array }]
    let queue = [];

    // Evaluate trigger starting payload
    let initialPayload = [{}];
    try {
      if (startNode.type === 'manual' || startNode.type === 'webhook') {
        const payloadText = startNode.properties?.mockPayload || '[{}]';
        const parsed = JSON.parse(payloadText);
        initialPayload = Array.isArray(parsed) ? parsed : [parsed];
      } else if (startNode.type === 'schedule') {
        initialPayload = [{
          timestamp: new Date().toISOString(),
          trigger: 'schedule',
          intervalSeconds: startNode.properties?.interval || 10
        }];
      }
    } catch (err) {
      // If parsing fails, fall back to simple array containing error message
      initialPayload = [{ error: 'Failed to parse trigger JSON payload' }];
    }

    queue.push({ nodeId: startNodeId, incomingData: initialPayload });

    // Track active runs for sequential stepping visualization
    const processedNodes = new Set();

    while (queue.length > 0) {
      const { nodeId, incomingData } = queue.shift();
      
      // Prevent cyclic endless loops in execution
      if (processedNodes.has(nodeId)) continue;
      processedNodes.add(nodeId);

      // 1. Highlight node as Executing
      setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, status: 'executing', inputData: incomingData } : n));
      
      // Delay briefly so user can see visual pulsing
      await new Promise(r => setTimeout(r, 600));

      const currentNode = nodes.find(n => n.id === nodeId);
      if (!currentNode) continue;

      let outputData = null;
      let error = null;

      try {
        const props = currentNode.properties || {};

        switch (currentNode.type) {
          case 'manual':
          case 'webhook':
          case 'schedule':
            // Trigger outputs the formatted initial payload
            outputData = incomingData;
            break;

          case 'httpRequest': {
            if (!props.url) {
              throw new Error("HTTP URL endpoint is required.");
            }
            
            // Perform request or mock
            try {
              if (props.url.startsWith('http')) {
                // Try real fetch
                const headersObj = {};
                if (props.headers) {
                  const arr = JSON.parse(props.headers);
                  if (Array.isArray(arr)) {
                    arr.forEach(h => { if (h.key) headersObj[h.key] = h.value; });
                  }
                }

                const fetchOptions = {
                  method: props.method || 'GET',
                  headers: {
                    'Content-Type': 'application/json',
                    ...headersObj
                  }
                };

                if (props.method !== 'GET' && props.method !== 'DELETE' && props.body) {
                  fetchOptions.body = props.body;
                }

                // Call client fetch
                const res = await fetch(props.url, fetchOptions);
                const text = await res.text();
                try {
                  outputData = JSON.parse(text);
                  outputData = Array.isArray(outputData) ? outputData : [outputData];
                } catch {
                  outputData = [{ response: text }];
                }
              } else {
                throw new Error("Simulation mock fallback");
              }
            } catch (fetchErr) {
              // Fallback Mock data for visual completeness
              if (props.url.includes('open-meteo.com')) {
                outputData = [{
                  current_weather: {
                    temperature: 24.8,
                    windspeed: 15.2,
                    weathercode: 2,
                    time: new Date().toISOString()
                  }
                }];
              } else {
                outputData = [{
                  status: 200,
                  mocked: true,
                  endpoint: props.url,
                  method: props.method,
                  data: {
                    id: Math.floor(Math.random() * 1000) + 100,
                    status: 'success',
                    message: 'Simulated API Response successfully generated client-side.',
                    timestamp: new Date().toISOString()
                  }
                }];
              }
            }
            break;
          }

          case 'code': {
            const codeStr = props.code || 'return items;';
            // Secure Function container evaluation passing 'items'
            const evalFn = new Function('items', `
              try {
                ${codeStr}
              } catch (e) {
                throw new Error(e.message);
              }
            `);
            const itemsCopy = JSON.parse(JSON.stringify(incomingData));
            const result = evalFn(itemsCopy);
            if (!Array.isArray(result)) {
              throw new Error("The custom JS Code node must return an array of objects.");
            }
            outputData = result;
            break;
          }

          case 'ifElse': {
            // Evaluates split logic. Handled downstream inside edge routing!
            // But we evaluate here to check if properties exist
            if (!props.field) {
              throw new Error("Condition field is required.");
            }
            outputData = incomingData; // Passes same data downstream for filtering
            break;
          }

          case 'email': {
            const toEmail = interpolateTemplate(props.to, incomingData[0] || {});
            const subject = interpolateTemplate(props.subject, incomingData[0] || {});
            const message = interpolateTemplate(props.message, incomingData[0] || {});

            if (!toEmail) throw new Error("Recipient email (To) is required.");

            // Log mock email transmission toast
            logSimulatedTransmission('email', toEmail, subject, message);
            outputData = incomingData;
            break;
          }

          case 'slack': {
            const channel = props.channel || '#general';
            const message = interpolateTemplate(props.message, incomingData[0] || {});

            // Log mock Slack transmission toast
            logSimulatedTransmission('slack', channel, 'Slack Message Delivered', message);
            outputData = incomingData;
            break;
          }

          default:
            outputData = incomingData;
        }
      } catch (err) {
        error = err.message;
      }

      // 2. Set node Success or Error badge status
      if (error) {
        setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, status: 'error', error, outputData: null } : n));
        
        // Stop execution flow down this branch
        continue;
      } else {
        setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, status: 'success', outputData } : n));
        runLogs[nodeId] = outputData;

        // 3. Find connected outbound paths to propagate queue
        if (currentNode.type === 'ifElse') {
          // IF node splits records. Route TRUE matches to TRUE edges, FALSE matches to FALSE edges.
          const field = currentNode.properties?.field;
          const op = currentNode.properties?.operator || 'eq';
          const compareVal = currentNode.properties?.value;

          const trueItems = [];
          const falseItems = [];

          const resolveProp = (obj, path) => {
            return path.split('.').reduce((acc, part) => acc && acc[part], obj);
          };

          incomingData.forEach(item => {
            const val = resolveProp(item, field);
            const valStr = String(val !== undefined ? val : '').trim();
            const compStr = String(compareVal !== undefined ? compareVal : '').trim();
            let matched = false;

            if (op === 'eq') matched = valStr === compStr;
            else if (op === 'ne') matched = valStr !== compStr;
            else if (op === 'contains') matched = valStr.toLowerCase().includes(compStr.toLowerCase());
            else {
              const nVal = Number(val);
              const nComp = Number(compareVal);
              if (!isNaN(nVal) && !isNaN(nComp)) {
                if (op === 'gt') matched = nVal > nComp;
                else if (op === 'gte') matched = nVal >= nComp;
                else if (op === 'lt') matched = nVal < nComp;
                else if (op === 'lte') matched = nVal <= nComp;
              } else {
                if (op === 'gt') matched = valStr > compStr;
                else if (op === 'gte') matched = valStr >= compStr;
                else if (op === 'lt') matched = valStr < compStr;
                else if (op === 'lte') matched = valStr <= compStr;
              }
            }

            if (matched) trueItems.push(item);
            else falseItems.push(item);
          });

          // Route to edges
          const trueEdges = edges.filter(e => e.source === nodeId && e.sourceHandle === 'true');
          const falseEdges = edges.filter(e => e.source === nodeId && e.sourceHandle === 'false');

          if (trueItems.length > 0) {
            trueEdges.forEach(e => {
              queue.push({ nodeId: e.target, incomingData: trueItems });
            });
          }
          if (falseItems.length > 0) {
            falseEdges.forEach(e => {
              queue.push({ nodeId: e.target, incomingData: falseItems });
            });
          }
        } else {
          // Standard node: route same output to all downstream target nodes
          const downstreamEdges = edges.filter(e => e.source === nodeId);
          downstreamEdges.forEach(e => {
            queue.push({ nodeId: e.target, incomingData: outputData });
          });
        }
      }
    }

    // Complete workflow run history log
    const duration = Date.now() - startTime;
    const finalStatus = Object.values(runLogs).length > 0 && nodes.every(n => n.status !== 'error') ? 'success' : 'error';
    
    setRunHistory(prev => [
      {
        id: `run-${Date.now()}`,
        triggerNodeName: startNode.name,
        status: finalStatus,
        duration: `${duration}ms`,
        timestamp: new Date().toLocaleString()
      },
      ...prev
    ].slice(0, 15)); // Cap list at 15 runs

    setIsRunning(false);
  };

  // Run a single node (or test execution from this node)
  const handleRunNodeSingle = async (nodeId) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;

    // Trigger starting workflow from this point
    triggerWorkflowFromNode(nodeId);
  };

  return (
    <div className="app-container">
      {/* Header bar */}
      <header className="header-bar">
        <div className="brand-section">
          <div className="brand-logo">N</div>
          <h1 className="brand-name">n8n Automation</h1>
          <span className="brand-badge">Clone IDE</span>
        </div>

        {/* Global Toolbar buttons */}
        <div className="action-controls">
          <button className="btn btn-primary" onClick={() => setIsTemplateModalOpen(true)} disabled={isRunning}>
            <BookOpen size={14} /> Templates
          </button>
          
          <button 
            className="btn btn-success" 
            onClick={() => {
              // Find manual trigger or first trigger node to run workflow
              const triggers = nodes.filter(n => n.category === 'trigger');
              const manual = triggers.find(t => t.type === 'manual') || triggers[0];
              if (manual) {
                triggerWorkflowFromNode(manual.id);
              } else if (nodes.length > 0) {
                triggerWorkflowFromNode(nodes[0].id);
              } else {
                alert('Add a node first to run executions.');
              }
            }}
            disabled={isRunning || nodes.length === 0}
          >
            <Play size={14} /> {isRunning ? 'Running...' : 'Execute Workflow'}
          </button>

          <div style={{ height: '20px', width: '1px', backgroundColor: 'var(--border-color)' }} />

          <button className="btn" onClick={handleExportJSON} title="Export workflow JSON">
            <Download size={14} /> Export
          </button>

          <button className="btn" onClick={() => fileInputRef.current.click()} title="Import workflow JSON">
            <Upload size={14} /> Import
          </button>
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: 'none' }}
            accept=".json"
            onChange={handleImportJSON}
          />

          <button className="btn" onClick={() => setShowHistoryModal(true)} title="View execution logs">
            <Clock size={14} /> Logs
          </button>

          <button className="btn" style={{ color: 'var(--error-color)', borderColor: 'rgba(255, 93, 115, 0.2)' }} onClick={handleClearCanvas}>
            <Trash2 size={14} /> Clear
          </button>
        </div>
      </header>

      {/* Main editor pane */}
      <main className="main-workspace">
        <Canvas
          nodes={nodes}
          edges={edges}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
          onDeleteNode={handleDeleteNode}
          onUpdateNodePosition={handleUpdateNodePosition}
          onAddNode={handleAddNode}
          onCreateEdge={handleCreateEdge}
          onDeleteEdge={handleDeleteEdge}
          onRunNode={handleRunNodeSingle}
        />

        {/* Dynamic slideout parameters drawer */}
        {selectedNodeId && (() => {
          const selectedNode = nodes.find(n => n.id === selectedNodeId);
          if (!selectedNode) return null;
          return (
            <Sidebar
              key={selectedNode.id}
              node={selectedNode}
              onUpdateNodeProperties={handleUpdateNodeProperties}
              onUpdateNodeName={handleUpdateNodeName}
              onClose={() => setSelectedNodeId(null)}
              onRunNode={handleRunNodeSingle}
            />
          );
        })()}
      </main>

      {/* Simulated Email/Slack Delivery Notification Toasts */}
      <div style={{ pointerEvents: 'none' }}>
        {simulatedTransmissions.map((log) => (
          <div key={log.id} className="simulation-overlay">
            <div className="sim-toast-header">
              <span>{log.type.toUpperCase()} TRANSMISSION</span>
              <span className="sim-toast-meta">{log.timestamp}</span>
            </div>
            <div className="sim-toast-body">
              <div><strong>Recipient/Channel:</strong> {log.recipient}</div>
              {log.type === 'email' && <div><strong>Subject:</strong> {log.title}</div>}
              <div style={{
                backgroundColor: 'rgba(0,0,0,0.15)',
                border: '1px solid var(--border-color)',
                borderRadius: '4px',
                padding: '6px',
                marginTop: '4px',
                whiteSpace: 'pre-wrap',
                fontFamily: 'var(--font-mono)',
                fontSize: '10px'
              }}>
                {log.content}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Prebuilt Templates Modal selection overlay */}
      <TemplateModal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        onLoadTemplate={handleLoadTemplate}
      />

      {/* Workflow Run History Log list overlay */}
      {showHistoryModal && (
        <div className="modal-overlay" onClick={() => setShowHistoryModal(false)}>
          <div className="modal-card" style={{ width: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Execution Runs History</h2>
              <button className="btn-close" onClick={() => setShowHistoryModal(false)}>×</button>
            </div>
            <div className="modal-body">
              {runHistory.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center', padding: '30px 0' }}>
                  No workflows have been executed yet. Click "Execute Workflow" to start.
                </div>
              ) : (
                <div className="run-history-list">
                  {runHistory.map((run) => (
                    <div key={run.id} className="history-item">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', textAlign: 'left' }}>
                        <span style={{ fontWeight: 600 }}>{run.triggerNodeName} Run</span>
                        <span className="history-time">{run.timestamp}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span className="history-time" style={{ color: 'var(--text-secondary)' }}>{run.duration}</span>
                        <span className={`history-status ${run.status}`}>
                          {run.status === 'success' ? (
                            <><CheckCircle2 size={14} /> Success</>
                          ) : (
                            <><AlertCircle size={14} /> Failed</>
                          )}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => { setRunHistory([]); localStorage.setItem('n8n_clone_history', '[]'); }}>Clear Logs</button>
              <button className="btn btn-primary" onClick={() => setShowHistoryModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

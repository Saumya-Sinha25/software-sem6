import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { ZoomIn, ZoomOut, Maximize, Plus, Search } from 'lucide-react';
import Node, { NODE_ICONS, NODE_NAMES } from './Node';

export default function Canvas({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  onDeleteNode,
  onUpdateNodePosition,
  onAddNode,
  onCreateEdge,
  onDeleteEdge,
  onRunNode
}) {
  const containerRef = useRef(null);
  const contentRef = useRef(null);

  // Pan and Zoom state
  const [pan, setPan] = useState({ x: 100, y: 100 });
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Dragging Node state
  const [dragNodeId, setDragNodeId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Dragging Connection state
  const [activeConnection, setActiveConnection] = useState(null);

  // Node Library menu open
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Store computed port locations for rendering SVG connections
  const [portCoords, setPortCoords] = useState({});

  // Recalculate port coordinates dynamically from DOM elements
  const updatePortCoordinates = () => {
    if (!containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();
    const newCoords = {};

    nodes.forEach(node => {
      // Inputs
      if (node.category !== 'trigger') {
        const el = containerRef.current.querySelector(`[data-port-id="${node.id}-input"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          newCoords[`${node.id}-input`] = {
            x: (r.left - containerRect.left + r.width / 2 - pan.x) / zoom,
            y: (r.top - containerRect.top + r.height / 2 - pan.y) / zoom
          };
        }
      }

      // Outputs
      if (node.type === 'ifElse') {
        const elTrue = containerRef.current.querySelector(`[data-port-id="${node.id}-true"]`);
        if (elTrue) {
          const r = elTrue.getBoundingClientRect();
          newCoords[`${node.id}-true`] = {
            x: (r.left - containerRect.left + r.width / 2 - pan.x) / zoom,
            y: (r.top - containerRect.top + r.height / 2 - pan.y) / zoom
          };
        }
        const elFalse = containerRef.current.querySelector(`[data-port-id="${node.id}-false"]`);
        if (elFalse) {
          const r = elFalse.getBoundingClientRect();
          newCoords[`${node.id}-false`] = {
            x: (r.left - containerRect.left + r.width / 2 - pan.x) / zoom,
            y: (r.top - containerRect.top + r.height / 2 - pan.y) / zoom
          };
        }
      } else {
        const el = containerRef.current.querySelector(`[data-port-id="${node.id}-output"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          newCoords[`${node.id}-output`] = {
            x: (r.left - containerRect.left + r.width / 2 - pan.x) / zoom,
            y: (r.top - containerRect.top + r.height / 2 - pan.y) / zoom
          };
        }
      }
    });

    setPortCoords(newCoords);
  };

  // Run on layout shifts or node updates
  useLayoutEffect(() => {
    updatePortCoordinates();
  }, [nodes, edges, pan, zoom]);

  // Recalculate on window resize
  useEffect(() => {
    window.addEventListener('resize', updatePortCoordinates);
    return () => window.removeEventListener('resize', updatePortCoordinates);
  }, [nodes, edges, pan, zoom]);

  // Zoom helpers
  const handleZoomIn = () => setZoom(z => Math.min(2, z + 0.1));
  const handleZoomOut = () => setZoom(z => Math.max(0.4, z - 0.1));
  const handleZoomReset = () => {
    setZoom(1);
    setPan({ x: 100, y: 100 });
  };

  // Mouse Wheel Zoom
  const handleWheel = (e) => {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Relative mouse position on workspace scale
    const workX = (mouseX - pan.x) / zoom;
    const workY = (mouseY - pan.y) / zoom;

    const zoomFactor = e.deltaY < 0 ? 1.05 : 0.95;
    const newZoom = Math.min(2, Math.max(0.4, zoom * zoomFactor));

    // Recenter pan around the cursor position
    setZoom(newZoom);
    setPan({
      x: mouseX - workX * newZoom,
      y: mouseY - workY * newZoom
    });
  };

  // Node Drag Handlers
  const handleStartNodeDrag = (e, nodeId) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    
    // Position of cursor relative to node coordinate
    setDragNodeId(nodeId);
    setDragOffset({
      x: (e.clientX / zoom) - node.x,
      y: (e.clientY / zoom) - node.y
    });
  };

  // Connection Drag Handlers
  const handleStartConnect = (e, nodeId, handleId) => {
    e.preventDefault();
    e.stopPropagation();
    
    const containerRect = containerRef.current.getBoundingClientRect();
    const mouseX = (e.clientX - containerRect.left - pan.x) / zoom;
    const mouseY = (e.clientY - containerRect.top - pan.y) / zoom;

    setActiveConnection({
      sourceId: nodeId,
      handleId: handleId,
      currentX: mouseX,
      currentY: mouseY
    });
  };

  // Global mousemove coordinator
  const handleMouseMove = (e) => {
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();

    // 1. Handling Panning of canvas
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
      return;
    }

    // 2. Handling Dragging of nodes
    if (dragNodeId) {
      const newX = Math.round((e.clientX / zoom) - dragOffset.x);
      const newY = Math.round((e.clientY / zoom) - dragOffset.y);
      onUpdateNodePosition(dragNodeId, newX, newY);
      return;
    }

    // 3. Handling Drawing active connecting line
    if (activeConnection) {
      const mouseX = (e.clientX - containerRect.left - pan.x) / zoom;
      const mouseY = (e.clientY - containerRect.top - pan.y) / zoom;
      setActiveConnection(prev => ({
        ...prev,
        currentX: mouseX,
        currentY: mouseY
      }));
    }
  };

  // Global mouseup coordinator
  const handleMouseUp = (e) => {
    if (isPanning) {
      setIsPanning(false);
    }

    if (dragNodeId) {
      setDragNodeId(null);
    }

    if (activeConnection) {
      // Detect if mouse released over an input port
      const targetEl = e.target.closest('.port-input');
      if (targetEl) {
        const targetPortId = targetEl.getAttribute('data-port-id');
        const targetNodeId = targetPortId.replace('-input', '');
        
        onCreateEdge(
          activeConnection.sourceId,
          activeConnection.handleId,
          targetNodeId,
          'input'
        );
      }
      setActiveConnection(null);
    }
  };

  // Start Canvas Pan
  const handleMouseDownCanvas = (e) => {
    if (e.target === containerRef.current || e.target.classList.contains('canvas-grid')) {
      setIsPanning(true);
      setPanStart({
        x: e.clientX - pan.x,
        y: e.clientY - pan.y
      });
      onSelectNode(null); // Deselect active node
    }
  };

  // Library catalog categories
  const categories = {
    trigger: [
      { type: 'manual', name: 'Manual Trigger', desc: 'Trigger workflow run manually' },
      { type: 'webhook', name: 'Webhook', desc: 'Execute on HTTP webhook hit' },
      { type: 'schedule', name: 'Schedule/Cron', desc: 'Execute on standard timer interval' }
    ],
    action: [
      { type: 'httpRequest', name: 'HTTP Request', desc: 'Call external REST endpoints' },
      { type: 'code', name: 'Code (JS)', desc: 'Run custom JS logic in browser' },
      { type: 'ifElse', name: 'IF Router', desc: 'Route logic into true/false tracks' },
      { type: 'email', name: 'Send Email', desc: 'Simulate transactional email triggers' },
      { type: 'slack', name: 'Slack Notification', desc: 'Post simulated message feeds' }
    ]
  };

  const handleAddNewNode = (type, category) => {
    // Generate placement centered on workspace screen
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.round((rect.width / 2 - pan.x - 110) / zoom);
    const y = Math.round((rect.height / 2 - pan.y - 40) / zoom);
    
    onAddNode(type, category, x, y);
    setIsLibraryOpen(false);
    setSearchQuery('');
  };

  // SVG Line path builder - creates smooth cubic bezier curves
  const drawBezierCurve = (x1, y1, x2, y2) => {
    const ctrlDistance = Math.max(50, Math.abs(x2 - x1) * 0.5);
    return `M ${x1} ${y1} C ${x1 + ctrlDistance} ${y1}, ${x2 - ctrlDistance} ${y2}, ${x2} ${y2}`;
  };

  // Filter node items in library
  const filterLibraryItems = (items) => {
    return items.filter(item => 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.desc.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  return (
    <div
      ref={containerRef}
      className="canvas-container"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseDown={handleMouseDownCanvas}
      onWheel={handleWheel}
    >
      {/* Canvas Grid lines overlay */}
      <div
        className="canvas-grid"
        style={{
          backgroundPosition: `${pan.x}px ${pan.y}px`,
          backgroundSize: `${20 * zoom}px ${20 * zoom}px`
        }}
      />

      {/* SVG Connections layer */}
      <svg className="connections-svg">
        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {edges.map(edge => {
            const startPort = `${edge.source}-${edge.sourceHandle}`;
            const endPort = `${edge.target}-${edge.targetHandle}`;
            const start = portCoords[startPort];
            const end = portCoords[endPort];

            if (!start || !end) return null;

            const midX = (start.x + end.x) / 2;
            const midY = (start.y + end.y) / 2;

            const pathData = drawBezierCurve(start.x, start.y, end.x, end.y);
            
            // Map node run statuses to connection lines
            const sourceNode = nodes.find(n => n.id === edge.source);
            let edgeStatus = 'idle';
            if (sourceNode) {
              edgeStatus = sourceNode.status || 'idle';
            }

            return (
              <g key={edge.id}>
                {/* Visual connection path */}
                <path
                  className={`connection-line ${edgeStatus}`}
                  d={pathData}
                />
                
                {/* Trash icon at the midpoint to allow deleting connections easily */}
                <foreignObject
                  x={midX - 10}
                  y={midY - 10}
                  width="20"
                  height="20"
                  style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                >
                  <div
                    style={{
                      width: '20px',
                      height: '20px',
                      backgroundColor: 'var(--bg-node)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-muted)',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteEdge(edge.id);
                    }}
                    title="Delete connection"
                    onMouseEnter={(e) => e.currentTarget.style.color = 'var(--error-color)'}
                    onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                  >
                    ×
                  </div>
                </foreignObject>
              </g>
            );
          })}

          {/* User currently dragging a link line */}
          {activeConnection && portCoords[`${activeConnection.sourceId}-${activeConnection.handleId}`] && (() => {
            const start = portCoords[`${activeConnection.sourceId}-${activeConnection.handleId}`];
            return (
              <path
                className="drag-connection-line"
                d={drawBezierCurve(start.x, start.y, activeConnection.currentX, activeConnection.currentY)}
              />
            );
          })()}
        </g>
      </svg>

      {/* Nodes list rendering layer */}
      <div
        ref={contentRef}
        className="canvas-content"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
        }}
      >
        {nodes.map(node => (
          <Node
            key={node.id}
            node={node}
            isSelected={node.id === selectedNodeId}
            onSelect={onSelectNode}
            onDelete={onDeleteNode}
            onStartDrag={handleStartNodeDrag}
            onStartConnect={handleStartConnect}
            onRunNode={onRunNode}
          />
        ))}
      </div>

      {/* Zoom and Pan Toolbar Panel */}
      <div className="canvas-controls-overlay">
        <button className="btn" style={{ padding: '0 8px', height: '28px' }} onClick={handleZoomIn} title="Zoom In">
          <ZoomIn size={14} />
        </button>
        <button className="btn" style={{ padding: '0 8px', height: '28px' }} onClick={handleZoomOut} title="Zoom Out">
          <ZoomOut size={14} />
        </button>
        <div className="canvas-zoom-badge">{Math.round(zoom * 100)}%</div>
        <button className="btn" style={{ padding: '0 8px', height: '28px' }} onClick={handleZoomReset} title="Reset view">
          <Maximize size={14} />
        </button>
      </div>

      {/* Add Nodes Menu overlay */}
      <div className="add-node-menu">
        <button className="add-node-btn" onClick={() => setIsLibraryOpen(!isLibraryOpen)}>
          <Plus size={20} style={{ transform: isLibraryOpen ? 'rotate(45deg)' : 'none', transition: 'transform 0.15s ease' }} />
        </button>

        {isLibraryOpen && (
          <div className="node-library-panel">
            <div className="node-library-search">
              <input
                type="text"
                placeholder="Search nodes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
            </div>
            <div className="node-library-list">
              {/* Triggers Category */}
              {filterLibraryItems(categories.trigger).length > 0 && (
                <>
                  <div className="node-category-label">Triggers</div>
                  {filterLibraryItems(categories.trigger).map(item => {
                    const Icon = NODE_ICONS[item.type];
                    return (
                      <div
                        key={item.type}
                        className="node-library-item trigger"
                        onClick={() => handleAddNewNode(item.type, 'trigger')}
                      >
                        <div className="node-library-item-icon">
                          <Icon size={12} />
                        </div>
                        <div className="node-library-item-details">
                          <span className="node-library-item-name">{item.name}</span>
                          <span className="node-library-item-desc">{item.desc}</span>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {/* Actions Category */}
              {filterLibraryItems(categories.action).length > 0 && (
                <>
                  <div className="node-category-label">Actions</div>
                  {filterLibraryItems(categories.action).map(item => {
                    const Icon = NODE_ICONS[item.type];
                    return (
                      <div
                        key={item.type}
                        className="node-library-item action"
                        onClick={() => handleAddNewNode(item.type, 'action')}
                      >
                        <div className="node-library-item-icon">
                          <Icon size={12} />
                        </div>
                        <div className="node-library-item-details">
                          <span className="node-library-item-name">{item.name}</span>
                          <span className="node-library-item-desc">{item.desc}</span>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {filterLibraryItems(categories.trigger).length === 0 && filterLibraryItems(categories.action).length === 0 && (
                <div style={{ padding: '20px 12px', fontSize: '11px', color: 'var(--text-muted)' }}>
                  No matching nodes found.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

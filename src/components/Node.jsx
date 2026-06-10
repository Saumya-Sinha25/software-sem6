import React from 'react';
import { Play, Trash2, Cpu, Globe, Calendar, Terminal, Mail, MessageSquare, ToggleLeft, HelpCircle } from 'lucide-react';

// Map node types to icons
export const NODE_ICONS = {
  webhook: Globe,
  schedule: Calendar,
  manual: Play,
  httpRequest: Cpu,
  code: Terminal,
  ifElse: ToggleLeft,
  email: Mail,
  slack: MessageSquare
};

// Map node types to human-readable names
export const NODE_NAMES = {
  webhook: 'Webhook Trigger',
  schedule: 'Schedule Trigger',
  manual: 'Manual Trigger',
  httpRequest: 'HTTP Request',
  code: 'Code Node',
  ifElse: 'IF Node',
  email: 'Email Action',
  slack: 'Slack Action'
};

export default function Node({
  node,
  isSelected,
  onSelect,
  onDelete,
  onStartDrag,
  onStartConnect,
  onRunNode
}) {
  const Icon = NODE_ICONS[node.type] || HelpCircle;
  const isTrigger = node.category === 'trigger';

  // Return helper description of the node properties
  const getNodeSummary = () => {
    const props = node.properties || {};
    switch (node.type) {
      case 'webhook':
        return `Webhook: ${props.path || '/webhook'}`;
      case 'schedule':
        return `Every ${props.interval || '10'} seconds`;
      case 'manual':
        return 'Click "Run" to trigger';
      case 'httpRequest':
        return `${props.method || 'GET'} - ${props.url ? props.url.substring(0, 30) + (props.url.length > 30 ? '...' : '') : 'No URL'}`;
      case 'code':
        return 'Custom JS Sandbox Script';
      case 'ifElse':
        return `IF: ${props.field || 'key'} ${props.operator || 'equals'} ${props.value || 'val'}`;
      case 'email':
        return `Mail to: ${props.to || 'recipient'}`;
      case 'slack':
        return `Post in: ${props.channel || '#channel'}`;
      default:
        return '';
    }
  };

  const handleMouseDown = (e) => {
    // Prevent selections / clicks inside buttons triggering dragging
    if (e.target.closest('button') || e.target.closest('.port')) return;
    
    e.preventDefault();
    e.stopPropagation();
    onStartDrag(e, node.id);
    onSelect(node.id);
  };

  return (
    <div
      className={`node-card ${node.category} ${isSelected ? 'selected' : ''} ${node.status || 'idle'}`}
      style={{ left: node.x, top: node.y }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node.id);
      }}
    >
      {/* Node Header Area */}
      <div className="node-header" onMouseDown={handleMouseDown}>
        <div className="node-icon-wrapper">
          <Icon size={16} />
        </div>
        <span className="node-title" title={node.name}>{node.name}</span>
        
        {/* Status indicator */}
        <div className="node-status-dot" title={`Status: ${node.status || 'Idle'}`} />
      </div>

      {/* Node Body Area */}
      <div className="node-body">
        <div className="node-meta">{getNodeSummary()}</div>
        
        {/* Quick action buttons overlay */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '10px' }}>
          {isTrigger && (
            <button
              className="btn"
              style={{ padding: '2px 6px', height: '22px', fontSize: '10px', display: 'flex', alignItems: 'center', gap: '3px', background: 'rgba(255,109,90,0.1)', borderColor: 'rgba(255,109,90,0.2)', color: 'var(--accent-color)' }}
              onClick={(e) => {
                e.stopPropagation();
                onRunNode(node.id);
              }}
              title="Test Execution from here"
            >
              <Play size={10} /> Run
            </button>
          )}
          <button
            className="btn"
            style={{ padding: '2px 6px', height: '22px', fontSize: '10px', color: 'var(--error-color)', display: 'flex', alignItems: 'center', borderColor: 'transparent', background: 'rgba(255, 93, 115, 0.05)' }}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(node.id);
            }}
            title="Delete Node"
          >
            <Trash2 size={10} />
          </button>
        </div>
      </div>

      {/* Input Port (all action nodes have inputs, triggers don't) */}
      {!isTrigger && (
        <div
          className="port port-input"
          onMouseDown={(e) => {
            e.stopPropagation();
            // Inputs are targets, but for ease of connection, we can connect output -> input
          }}
          data-port-id={`${node.id}-input`}
          title="Input connection port"
        />
      )}

      {/* Output Ports (Triggers and Actions have outputs) */}
      {node.type === 'ifElse' ? (
        <>
          {/* If Node has two branches: True and False */}
          <div
            className="port port-output port-true"
            onMouseDown={(e) => {
              e.stopPropagation();
              onStartConnect(e, node.id, 'true');
            }}
            data-port-id={`${node.id}-true`}
            title="True Branch"
          />
          <span className="port-label" style={{ top: '35%' }}>True</span>

          <div
            className="port port-output port-false"
            onMouseDown={(e) => {
              e.stopPropagation();
              onStartConnect(e, node.id, 'false');
            }}
            data-port-id={`${node.id}-false`}
            title="False Branch"
          />
          <span className="port-label" style={{ top: '65%' }}>False</span>
        </>
      ) : (
        <div
          className="port port-output"
          onMouseDown={(e) => {
            e.stopPropagation();
            onStartConnect(e, node.id, 'output');
          }}
          data-port-id={`${node.id}-output`}
          title="Output connection port"
        />
      )}
    </div>
  );
}

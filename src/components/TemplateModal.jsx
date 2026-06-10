import React from 'react';
import { X, Award, CloudSun, ShoppingBag } from 'lucide-react';

const TEMPLATES = [
  {
    id: 'lead-pipeline',
    name: 'Lead Ingestion & Qualification',
    description: 'A lead pipeline that triggers via a Webhook. Sanitizes the lead payload, routes high-value opportunities (>=$5,000) to a Slack alert, and sends welcome emails to others.',
    icon: Award,
    chips: ['Webhook', 'JavaScript Code', 'IF Router', 'Slack Alert', 'Email Trigger'],
    nodes: [
      {
        id: 'node-webhook-1',
        name: 'Webhook Trigger',
        type: 'webhook',
        category: 'trigger',
        x: 80,
        y: 200,
        properties: {
          path: '/webhook/leads',
          mockPayload: JSON.stringify({ name: '  Alice Johnson ', email: 'Alice@company.com', deal_size: '6500', company: 'Starlight Corp' }, null, 2)
        },
        status: 'idle'
      },
      {
        id: 'node-code-1',
        name: 'Clean Lead Data',
        type: 'code',
        category: 'action',
        x: 350,
        y: 200,
        properties: {
          code: `// Clean whitespace and normalize fields
return items.map(item => {
  return {
    name: item.name ? item.name.trim() : 'Anonymous',
    email: item.email ? item.email.toLowerCase().trim() : '',
    company: item.company || 'N/A',
    value: Number(item.deal_size || 0),
    ingestedAt: new Date().toISOString()
  };
});`
        },
        status: 'idle'
      },
      {
        id: 'node-if-1',
        name: 'Is High Value?',
        type: 'ifElse',
        category: 'action',
        x: 620,
        y: 200,
        properties: {
          field: 'value',
          operator: 'gte',
          value: '5000'
        },
        status: 'idle'
      },
      {
        id: 'node-slack-1',
        name: 'Slack Deal Alert',
        type: 'slack',
        category: 'action',
        x: 890,
        y: 100,
        properties: {
          channel: '#deals-feed',
          message: '🚀 New High-Value Lead! Name: {{name}}, Company: {{company}}, Deal Size: ${{value}}'
        },
        status: 'idle'
      },
      {
        id: 'node-email-1',
        name: 'Send Welcome Email',
        type: 'email',
        category: 'action',
        x: 890,
        y: 320,
        properties: {
          to: '{{email}}',
          subject: 'Welcome to the Star Partnership, {{name}}!',
          message: 'Hello {{name}},\n\nThanks for reaching out from {{company}}! We received your inquiry and will follow up shortly.'
        },
        status: 'idle'
      }
    ],
    edges: [
      { id: 'edge-1', source: 'node-webhook-1', sourceHandle: 'output', target: 'node-code-1', targetHandle: 'input' },
      { id: 'edge-2', source: 'node-code-1', sourceHandle: 'output', target: 'node-if-1', targetHandle: 'input' },
      { id: 'edge-3', source: 'node-if-1', sourceHandle: 'true', target: 'node-slack-1', targetHandle: 'input' },
      { id: 'edge-4', source: 'node-if-1', sourceHandle: 'false', target: 'node-email-1', targetHandle: 'input' }
    ]
  },
  {
    id: 'weather-alerts',
    name: 'Scheduled Weather Analytics',
    description: 'Triggers automatically on an interval, fetches real-time New York weather details from an open API, processes temperatures to Fahrenheit, and emails reports.',
    icon: CloudSun,
    chips: ['Scheduled Cron', 'HTTP Fetch', 'Data Parse', 'Email Simulation'],
    nodes: [
      {
        id: 'node-schedule-1',
        name: 'Schedule Trigger',
        type: 'schedule',
        category: 'trigger',
        x: 80,
        y: 200,
        properties: {
          interval: '10'
        },
        status: 'idle'
      },
      {
        id: 'node-http-1',
        name: 'Fetch Weather API',
        type: 'httpRequest',
        category: 'action',
        x: 350,
        y: 200,
        properties: {
          method: 'GET',
          url: 'https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.0060&current_weather=true',
          headers: '[]',
          queryParams: '[]',
          body: ''
        },
        status: 'idle'
      },
      {
        id: 'node-code-2',
        name: 'Format Weather Report',
        type: 'code',
        category: 'action',
        x: 620,
        y: 200,
        properties: {
          code: `// Convert and bundle API results
return items.map(item => {
  const weather = item.current_weather;
  const tempC = weather.temperature;
  const tempF = (tempC * 9/5 + 32).toFixed(1);
  return {
    city: 'New York City',
    tempC: tempC,
    tempF: Number(tempF),
    windspeed: weather.windspeed + ' km/h',
    weatherCode: weather.weathercode,
    timestamp: new Date().toLocaleTimeString()
  };
});`
        },
        status: 'idle'
      },
      {
        id: 'node-email-2',
        name: 'Email Weather Alert',
        type: 'email',
        category: 'action',
        x: 890,
        y: 200,
        properties: {
          to: 'weather-watcher@alerts.com',
          subject: 'NYC Temperature Report: {{tempC}}°C / {{tempF}}°F',
          message: 'Weather check-in for {{city}}:\n\nTemperature: {{tempC}}°C / {{tempF}}°F\nWind Speed: {{windspeed}}\nWeather Code: {{weatherCode}}\nReport Generated At: {{timestamp}}'
        },
        status: 'idle'
      }
    ],
    edges: [
      { id: 'edge-11', source: 'node-schedule-1', sourceHandle: 'output', target: 'node-http-1', targetHandle: 'input' },
      { id: 'edge-12', source: 'node-http-1', sourceHandle: 'output', target: 'node-code-2', targetHandle: 'input' },
      { id: 'edge-13', source: 'node-code-2', sourceHandle: 'output', target: 'node-email-2', targetHandle: 'input' }
    ]
  },
  {
    id: 'invoice-calculator',
    name: 'E-commerce Invoice & VAT Calculator',
    description: 'Manually run workflow that accepts order details, computes item-by-item subtotal, 15% VAT tax and grand totals in custom Javascript, and updates a Slack notification summary.',
    icon: ShoppingBag,
    chips: ['Manual Execute', 'HTTP Fetch', 'Tax Computations', 'Slack Message'],
    nodes: [
      {
        id: 'node-manual-1',
        name: 'Manual Trigger',
        type: 'manual',
        category: 'trigger',
        x: 80,
        y: 200,
        properties: {
          mockPayload: JSON.stringify([
            { id: 101, name: 'Wireless Headphones', price: 99.99, quantity: 2 },
            { id: 102, name: 'USB-C Cable 2m', price: 19.99, quantity: 3 },
            { id: 103, name: 'Ergonomic Mouse', price: 59.50, quantity: 1 }
          ], null, 2)
        },
        status: 'idle'
      },
      {
        id: 'node-code-3',
        name: 'Calculate Taxes & Total',
        type: 'code',
        category: 'action',
        x: 350,
        y: 200,
        properties: {
          code: `// Calculate VAT (15%) and sum invoice lines
const vatRate = 0.15;
let grandTotal = 0;
let totalVat = 0;

const itemsWithTax = items.map(item => {
  const subtotal = item.price * item.quantity;
  const tax = subtotal * vatRate;
  const total = subtotal + tax;
  
  grandTotal += total;
  totalVat += tax;
  
  return {
    ...item,
    subtotal: Number(subtotal.toFixed(2)),
    tax: Number(tax.toFixed(2)),
    total: Number(total.toFixed(2))
  };
});

// Return order summary and items
return [{
  items: itemsWithTax,
  totalTax: Number(totalVat.toFixed(2)),
  grandTotal: Number(grandTotal.toFixed(2)),
  itemCount: items.length,
  timestamp: new Date().toISOString()
}];`
        },
        status: 'idle'
      },
      {
        id: 'node-slack-2',
        name: 'Post Invoice Summary',
        type: 'slack',
        category: 'action',
        x: 620,
        y: 200,
        properties: {
          channel: '#accounting-logs',
          message: '🧾 Order Invoice Generated: {{itemCount}} item(s) sold.\nGrand Total: ${{grandTotal}} (includes ${{totalTax}} VAT/Tax).\nProcessed: {{timestamp}}'
        },
        status: 'idle'
      }
    ],
    edges: [
      { id: 'edge-21', source: 'node-manual-1', sourceHandle: 'output', target: 'node-code-3', targetHandle: 'input' },
      { id: 'edge-22', source: 'node-code-3', sourceHandle: 'output', target: 'node-slack-2', targetHandle: 'input' }
    ]
  }
];

export default function TemplateModal({ isOpen, onClose, onLoadTemplate }) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Select Workflow Template</h2>
          <button className="btn-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px', lineHeight: 1.4 }}>
            Kickstart your project with a pre-configured automation workflow. Selecting a template will overwrite your current active canvas workspace.
          </p>
          <div className="templates-grid">
            {TEMPLATES.map((tpl) => {
              const Icon = tpl.icon;
              return (
                <div key={tpl.id} className="template-card" onClick={() => {
                  onLoadTemplate(tpl.nodes, tpl.edges);
                  onClose();
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      backgroundColor: 'rgba(255, 109, 90, 0.15)',
                      color: 'var(--accent-color)',
                      width: '32px',
                      height: '32px',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <Icon size={18} />
                    </div>
                    <span className="template-name">{tpl.name}</span>
                  </div>
                  <div className="template-desc">{tpl.description}</div>
                  <div className="template-flow-chips">
                    {tpl.chips.map((chip, idx) => (
                      <span key={idx} className="flow-chip">{chip}</span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

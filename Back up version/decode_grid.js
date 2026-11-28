'use strict';

const http = require('node:http');
const url = require('node:url');

// ============================================================================
// CORE DECODER LOGIC
// ============================================================================

function cellText(html) {
  const entities = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
  };

  return html.replace(/<[^>]*>/g, '').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name) => {
    if (name[0] === '#') {
      const codePoint = name[1].toLowerCase() === 'x'
        ? Number.parseInt(name.slice(2), 16)
        : Number.parseInt(name.slice(1), 10);
      return String.fromCodePoint(codePoint);
    }
    return Object.hasOwn(entities, name) ? entities[name] : entity;
  });
}

function parseCoordinates(html) {
  for (const table of html.matchAll(/<table[^>]*>[\s\S]*?<\/table>/gi)) {
    const rows = Array.from(table[0].matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/gi), row =>
      Array.from(row[0].matchAll(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi), cell => cellText(cell[0]))
    );
    
    if (rows.length === 0 || rows[0].map(cell => cell.trim()).join('|').toLowerCase() !== 'x-coordinate|character|y-coordinate') {
      continue;
    }

    if (rows.length === 1) throw new Error('The coordinate table is empty');
    
    return rows.slice(1).map((cells, index) => {
      if (cells.length !== 3 || !/^\d+$/.test(cells[0].trim()) || !/^\d+$/.test(cells[2].trim()) || !cells[1]) {
        throw new Error(`Invalid coordinate table row ${index + 2}`);
      }
      const x = Number(cells[0]);
      const y = Number(cells[2]);
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
        throw new TypeError(`Coordinate exceeds safe integer range in row ${index + 2}`);
      }
      return { x, y, character: cells[1] };
    });
  }
  throw new Error('Could not find the coordinate table in the document');
}

async function decodeGrid(url, fetchDocument = fetch) {
  const response = await fetchDocument(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const points = parseCoordinates(await response.text());
  const rows = new Map();
  let maxX = 0, maxY = 0;
  
  for (const { x, y, character } of points) {
    if (!rows.has(y)) rows.set(y, new Map());
    rows.get(y).set(x, character);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  const grid = [];
  for (let y = maxY; y >= 0; y--) {
    const row = rows.get(y);
    let line = '';
    for (let x = 0; x <= maxX; x++) line += row?.get(x) ?? ' ';
    grid.push(line);
  }
  
  return grid.join('\n');
}

// ============================================================================
// CLI MODE
// ============================================================================

async function runCLI() {
  const docUrl = process.argv[2];
  if (!docUrl) {
    console.error('Usage: node decode_grid.js <url>');
    process.exitCode = 1;
    return;
  }
  
  try {
    const grid = await decodeGrid(docUrl);
    console.log(grid);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

// ============================================================================
// SERVER MODE
// ============================================================================

async function runServer() {
  const PORT = 3000;
  
  const server = http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;

    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    // Serve HTML
    if (pathname === '/' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(getHTML());
      return;
    }

    // Serve source code
    if (pathname === '/source' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(getSourceCode());
      return;
    }

    // Decode API
    if (pathname === '/api/decode' && req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const { url: docUrl } = JSON.parse(body);
          if (!docUrl) throw new Error('URL is required');
          
          const grid = await decodeGrid(docUrl);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ grid }));
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: error.message }));
        }
      });
      req.on('error', error => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Server error' }));
      });
      return;
    }

    // 404
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  });

  server.listen(PORT, () => {
    console.log(`Server running at http://127.0.0.1:${PORT}/`);
  });
}

// ============================================================================
// HTML TEMPLATE
// ============================================================================

function getHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Decode the Grid</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #f5f5f5;
      color: #333;
      line-height: 1.6;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem;
    }
    h1 { margin-bottom: 0.5rem; }
    .description { color: #666; margin-bottom: 2rem; }
    .form-group {
      margin-bottom: 1.5rem;
    }
    label {
      display: block;
      margin-bottom: 0.5rem;
      font-weight: 500;
    }
    input[type="text"] {
      width: 100%;
      padding: 0.75rem;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 1rem;
    }
    input[type="text"]:focus {
      outline: none;
      border-color: #007bff;
      box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.1);
    }
    .button-group {
      display: flex;
      gap: 1rem;
    }
    button {
      padding: 0.75rem 1.5rem;
      border: none;
      border-radius: 4px;
      font-size: 1rem;
      cursor: pointer;
      transition: background 0.2s;
    }
    button[type="submit"] {
      background: #007bff;
      color: white;
    }
    button[type="submit"]:hover:not(:disabled) {
      background: #0056b3;
    }
    button[type="submit"]:disabled {
      background: #ccc;
      cursor: not-allowed;
    }
    .status {
      padding: 1rem;
      margin-bottom: 1.5rem;
      border-radius: 4px;
      display: none;
    }
    .status:not(:empty) { display: block; }
    .status.error {
      background: #f8d7da;
      color: #721c24;
      border: 1px solid #f5c6cb;
    }
    .status:not(.error) {
      background: #d4edda;
      color: #155724;
      border: 1px solid #c3e6cb;
    }
    .output-section {
      display: none;
      margin-top: 2rem;
    }
    .output-section:not(:empty) { display: block; }
    .output {
      background: white;
      border: 1px solid #ddd;
      border-radius: 4px;
      padding: 1.5rem;
      font-family: 'Courier New', monospace;
      white-space: pre;
      overflow-x: auto;
      line-height: 1.4;
    }
    .source-section {
      margin-top: 3rem;
      padding-top: 2rem;
      border-top: 2px solid #ddd;
    }
    #source {
      background: #f8f8f8;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      padding: 1.5rem;
      overflow-x: auto;
      font-family: 'Courier New', monospace;
      font-size: 0.9rem;
      white-space: pre;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>Decode the Grid</h1>
    <p class="description">Turn a published Google Doc of coordinates and characters into a hidden message.</p>

    <form id="decode-form">
      <div class="form-group">
        <label for="document-url">Published document URL:</label>
        <input type="text" id="document-url" placeholder="https://docs.google.com/document/d/e/.../pub" required>
      </div>
      <div class="button-group">
        <button type="submit" id="submit">Decode message</button>
      </div>
    </form>

    <div id="status" class="status"></div>
    <div id="output" class="output-section"></div>

    <div class="source-section">
      <h2>Solution code</h2>
      <pre id="source">Loading...</pre>
    </div>
  </div>

  <script>
    const form = document.getElementById('decode-form');
    const status = document.getElementById('status');
    const output = document.getElementById('output');
    const button = document.getElementById('submit');

    // Load source code
    fetch('/source')
      .then(response => {
        if (!response.ok) throw new Error('Could not load solution code.');
        return response.text();
      })
      .then(source => {
        document.getElementById('source').textContent = source;
      })
      .catch(error => {
        document.getElementById('source').textContent = \`Error: \${error.message}\`;
      });

    // Handle form submission
    form.addEventListener('submit', async event => {
      event.preventDefault();
      button.disabled = true;
      status.className = 'status';
      status.textContent = 'Fetching and decoding…';
      output.textContent = '';

      try {
        const docUrl = document.getElementById('document-url').value.trim();
        if (!docUrl) throw new Error('Please enter a document URL');

        const response = await fetch('/api/decode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: docUrl }),
        });

        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Failed to decode');

        output.textContent = result.grid;
        status.className = 'status';
        status.textContent = 'Decoded successfully.';
      } catch (error) {
        status.className = 'status error';
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
  </script>
</body>
</html>`;
}

function getSourceCode() {
  return `'use strict';

function cellText(html) {
  const entities = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\\u00a0',
  };

  return html.replace(/<[^>]*>/g, '').replace(/&(#x[\\da-f]+|#\\d+|[a-z]+);/gi, (entity, name) => {
    if (name[0] === '#') {
      const codePoint = name[1].toLowerCase() === 'x'
        ? parseInt(name.slice(2), 16)
        : parseInt(name.slice(1), 10);
      return String.fromCodePoint(codePoint);
    }
    return Object.hasOwn(entities, name) ? entities[name] : entity;
  });
}

function parseCoordinates(html) {
  for (const table of html.matchAll(/<table\\b[^>]*>([\\s\\S]*?)<\\/table\\s*>/gi)) {
    const rows = Array.from(table[1].matchAll(/<tr\\b[^>]*>([\\s\\S]*?)<\\/tr\\s*>/gi), row =>
      Array.from(row[1].matchAll(/<t[dh]\\b[^>]*>([\\s\\S]*?)<\\/t[dh]\\s*>/gi), cell => cellText(cell[1]))
    );
    
    if (rows.length === 0 || rows[0].map(cell => cell.trim()).join('|').toLowerCase() !== 'x-coordinate|character|y-coordinate') {
      continue;
    }

    if (rows.length === 1) throw new Error('The coordinate table is empty');
    
    return rows.slice(1).map((cells, index) => {
      if (cells.length !== 3 || !/^\\d+$/.test(cells[0].trim()) || !/^\\d+$/.test(cells[2].trim()) || !cells[1]) {
        throw new Error(\`Invalid coordinate table row \${index + 2}\`);
      }
      const x = Number(cells[0]);
      const y = Number(cells[2]);
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
        throw new Error(\`Coordinate exceeds safe integer range in row \${index + 2}\`);
      }
      return { x, y, character: cells[1] };
    });
  }
  throw new Error('Could not find the coordinate table in the document');
}

async function decodeGrid(url, fetchDocument = fetch) {
  const response = await fetchDocument(url);
  if (!response.ok) throw new Error(\`HTTP \${response.status}\`);

  const points = parseCoordinates(await response.text());
  const rows = new Map();
  let maxX = 0, maxY = 0;
  
  for (const { x, y, character } of points) {
    if (!rows.has(y)) rows.set(y, new Map());
    rows.get(y).set(x, character);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  const grid = [];
  for (let y = maxY; y >= 0; y--) {
    const row = rows.get(y);
    let line = '';
    for (let x = 0; x <= maxX; x++) line += row?.get(x) ?? ' ';
    grid.push(line);
  }
  
  return grid.join('\\n');
}`;
}

// ============================================================================
// MODULE EXPORTS
// ============================================================================

module.exports = { decodeGrid };

// ============================================================================
// ENTRY POINT
// ============================================================================

if (process.argv[2] === '--serve') {
  runServer();
} else {
  runCLI();
}

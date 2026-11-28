// Decode a published Google Doc of coordinates and characters into a 2D grid.
function cellText(html) {
  const namedEntities = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: "\u00a0",
  };
  const text = [];
  let position = 0;
  let start;
  while ((start = html.indexOf("<", position)) !== -1) {
    const end = html.indexOf(">", start + 1);
    if (end === -1) break;
    text.push(html.slice(position, start));
    position = end + 1;
  }
  text.push(html.slice(position));
  return text
    .join("")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, value) => {
      if (value[0] === "#") {
        const hex = value[1].toLowerCase() === "x";
        const code = Number.parseInt(value.slice(hex ? 2 : 1), hex ? 16 : 10);
        if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) {
          throw new Error(`Invalid HTML entity: ${entity}`);
        }
        return String.fromCodePoint(code);
      }
      const name = value.toLowerCase();
      if (!Object.hasOwn(namedEntities, name)) {
        throw new Error(`Unsupported HTML entity: ${entity}`);
      }
      return namedEntities[name];
    })
    .trim();
}

function findGridRows(html) {
  const header = ["x-coordinate", "character", "y-coordinate"];
  for (const table of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)) {
    const rows = [...table[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map(
      (row) =>
        [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map(
          (cell) => cellText(cell[1]),
        ),
    );

    if (
      rows[0]?.length === 3 &&
      rows[0].every((cell, i) => cell.toLowerCase() === header[i])
    ) {
      return rows.slice(1);
    }
  }
  throw new Error("No character grid table found in the document");
}

async function decodeGrid(url) {
  let response;
  try {
    response = await fetch(url, { redirect: "error" });
  } catch (error) {
    throw new Error(`Could not fetch the published document: ${error.message}`);
  }
  if (!response.ok)
    throw new Error(`Failed to fetch document: HTTP ${response.status}`);

  const gridRows = findGridRows(await response.text());
  const rows = new Map();
  let maxX = -1,
    maxY = -1;

  for (const cells of gridRows) {
    if (cells.length !== 3)
      throw new Error("Expected three cells in each grid row");
    const [xText, character, yText] = cells;
    if (!/^\d+$/.test(xText) || !/^\d+$/.test(yText)) {
      throw new Error("Grid coordinates must be non-negative integers");
    }

    const x = Number(xText),
      y = Number(yText);
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
      throw new TypeError(
        "Grid coordinates exceed JavaScript's safe integer range",
      );
    }
    if ([...character].length > 1) {
      throw new Error(
        `Expected one character, got ${JSON.stringify(character)}`,
      );
    }

    if (!rows.has(y)) rows.set(y, new Map());
    rows.get(y).set(x, character || " ");
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  return Array.from({ length: maxY + 1 }, (_, y) => {
    const row = rows.get(maxY - y);
    return Array.from({ length: maxX + 1 }, (_, x) => row?.get(x) ?? " ").join(
      "",
    );
  }).join("\n");
}

async function printGrid(url) {
  console.log(await decodeGrid(url));
}

function publishedDocumentUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Enter a published Google Docs URL ending in /pub.");
  }
  if (
    url.protocol !== "https:" ||
    url.hostname !== "docs.google.com" ||
    url.port ||
    url.username ||
    url.password ||
    !/^\/document\/d\/e\/[A-Za-z0-9_-]+\/pub\/?$/.test(url.pathname)
  ) {
    throw new Error("Enter a published Google Docs URL ending in /pub.");
  }
  return url.href;
}

function startServer(port = 3000) {
  const http = require("node:http");
  const { readFile } = require("node:fs/promises");
  const path = require("node:path");
  const files = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/decode_grid.js": ["decode_grid.js", "text/javascript; charset=utf-8"],
  };

  return http
    .createServer(async (request, response) => {
      try {
        const requestUrl = new URL(request.url, "http://127.0.0.1");
        if (request.method !== "GET") {
          response.writeHead(405, { Allow: "GET" }).end("Method not allowed");
        } else if (requestUrl.pathname === "/api/grid") {
          const url = publishedDocumentUrl(requestUrl.searchParams.get("url"));
          const grid = await decodeGrid(url);
          response
            .writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            })
            .end(JSON.stringify({ grid }));
        } else if (Object.hasOwn(files, requestUrl.pathname)) {
          const [name, contentType] = files[requestUrl.pathname];
          const content = await readFile(path.join(__dirname, name));
          response.writeHead(200, { "Content-Type": contentType }).end(content);
        } else {
          response.writeHead(404).end("Not found");
        }
      } catch (error) {
        response
          .writeHead(400, { "Content-Type": "application/json; charset=utf-8" })
          .end(JSON.stringify({ error: error.message }));
      }
    })
    .listen(port, "127.0.0.1", function () {
      console.log(
        `Open http://127.0.0.1:${this.address().port} in your browser`,
      );
    });
}

if (typeof module !== "undefined") {
  module.exports = { decodeGrid, printGrid, startServer };
}

async function printGridFromCli(url) {
  try {
    await printGrid(url);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (typeof require !== "undefined" && require.main === module) {
  const url = process.argv[2];
  if (url === "--serve") {
    startServer();
  } else if (!url) {
    console.error("To open the interactive page: node decode_grid.js --serve");
    console.error("Usage: node decode_grid.js <published-google-doc-url>");
    process.exitCode = 1;
  } else {
    // Top-level await is not available in CommonJS.
    void printGridFromCli(url);
  }
}

if (typeof document !== "undefined") {
  const form = document.getElementById("form");
  const button = document.getElementById("submit");
  const status = document.getElementById("status");
  const output = document.getElementById("output");
  const source = document.getElementById("source");
  const scriptUrl = document.currentScript.src;

  document.addEventListener("DOMContentLoaded", async () => {
    try {
      const response = await fetch(scriptUrl, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      source.textContent = await response.text();
    } catch (error) {
      source.textContent = `Unable to load solution code: ${error.message}`;
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.className = "status";
    status.textContent = "Fetching and decoding…";
    output.textContent = "";
    try {
      const url = publishedDocumentUrl(document.getElementById("url").value);
      const grid = await decodeGrid(url);
      output.textContent = grid || "(The grid is empty.)";
      status.textContent = "Decoded successfully.";
    } catch (error) {
      status.className = "status error";
      status.textContent = `Unable to decode: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });
}

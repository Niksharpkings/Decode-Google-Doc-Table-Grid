// Decode a published Google Doc of coordinates and characters into a 2D grid.
function cellText(html) { // function cellText(html) {
  const namedEntities = { // const namedEntities = {
    amp: "&", // amp: "&",
    lt: "<", // lt: "<",
    gt: ">", // gt: ">",
    quot: '"', // quot: '"',
    apos: "'", // apos: "'",
    nbsp: "\u00a0", // nbsp: "\u00a0",
  }; // };
  const text = []; // const text = [];
  let position = 0; // let position = 0;
  let start; // let start;
  while ((start = html.indexOf("<", position)) !== -1) { // while ((start = html.indexOf("<", position)) !== -1) {
    const end = html.indexOf(">", start + 1); // const end = html.indexOf(">", start + 1);
    if (end === -1) break; // if (end === -1) break;
    text.push(html.slice(position, start)); // text.push(html.slice(position, start));
    position = end + 1; // position = end + 1;
  } // }
  text.push(html.slice(position)); // text.push(html.slice(position));
  return text // return text
    .join("") // .join("")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, value) => { // .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, value) => {
      if (value[0] === "#") { // if (value[0] === "#") {
        const hex = value[1].toLowerCase() === "x"; // const hex = value[1].toLowerCase() === "x";
        const code = Number.parseInt(value.slice(hex ? 2 : 1), hex ? 16 : 10); // const code = Number.parseInt(value.slice(hex ? 2 : 1), hex ? 16 : 10);
        if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) { // if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) {
          throw new Error(`Invalid HTML entity: ${entity}`); // throw new Error(`Invalid HTML entity: ${entity}`);
        } // }
        return String.fromCodePoint(code); // return String.fromCodePoint(code);
      } // }
      const name = value.toLowerCase(); // const name = value.toLowerCase();
      if (!Object.hasOwn(namedEntities, name)) { // if (!Object.hasOwn(namedEntities, name)) {
        throw new Error(`Unsupported HTML entity: ${entity}`); // throw new Error(`Unsupported HTML entity: ${entity}`);
      } // }
      return namedEntities[name]; // return namedEntities[name];
    }) // })
    .trim(); // .trim();
} // }

function findGridRows(html) { // function findGridRows(html) {
  const header = ["x-coordinate", "character", "y-coordinate"]; // const header = ["x-coordinate", "character", "y-coordinate"];
  for (const table of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)) { // for (const table of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)) {
    const rows = [...table[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map( // const rows = [...table[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map(
      (row) => // (row) =>
        [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map( // [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map(
          (cell) => cellText(cell[1]), // (cell) => cellText(cell[1]),
        ), // ),
    ); // );

    if ( // if (
      rows[0]?.length === 3 && // rows[0]?.length === 3 &&
      rows[0].every((cell, i) => cell.toLowerCase() === header[i]) // rows[0].every((cell, i) => cell.toLowerCase() === header[i])
    ) { // ) {
      return rows.slice(1); // return rows.slice(1);
    } // }
  } // }
  throw new Error("No character grid table found in the document"); // throw new Error("No character grid table found in the document");
} // }

async function decodeGrid(url) { // async function decodeGrid(url) {
  let response; // let response;
  try { // try {
    response = await fetch(url, { redirect: "error" }); // response = await fetch(url, { redirect: "error" });
  } catch (error) { // } catch (error) {
    throw new Error(`Could not fetch the published document: ${error.message}`); // throw new Error(`Could not fetch the published document: ${error.message}`);
  } // }
  if (!response.ok) // if (!response.ok)
    throw new Error(`Failed to fetch document: HTTP ${response.status}`); // throw new Error(`Failed to fetch document: HTTP ${response.status}`);

  const gridRows = findGridRows(await response.text()); // const gridRows = findGridRows(await response.text());
  const rows = new Map(); // const rows = new Map();
  let maxX = -1, // let maxX = -1,
    maxY = -1; // maxY = -1;

  for (const cells of gridRows) { // for (const cells of gridRows) {
    if (cells.length !== 3) // if (cells.length !== 3)
      throw new Error("Expected three cells in each grid row"); // throw new Error("Expected three cells in each grid row");
    const [xText, character, yText] = cells; // const [xText, character, yText] = cells;
    if (!/^\d+$/.test(xText) || !/^\d+$/.test(yText)) { // if (!/^\d+$/.test(xText) || !/^\d+$/.test(yText)) {
      throw new Error("Grid coordinates must be non-negative integers"); // throw new Error("Grid coordinates must be non-negative integers");
    } // }

    const x = Number(xText), // const x = Number(xText),
      y = Number(yText); // y = Number(yText);
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) { // if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
      throw new TypeError( // throw new TypeError(
        "Grid coordinates exceed JavaScript's safe integer range", // "Grid coordinates exceed JavaScript's safe integer range",
      ); // );
    } // }
    if ([...character].length > 1) { // if ([...character].length > 1) {
      throw new Error( // throw new Error(
        `Expected one character, got ${JSON.stringify(character)}`, // `Expected one character, got ${JSON.stringify(character)}`,
      ); // );
    } // }

    if (!rows.has(y)) rows.set(y, new Map()); // if (!rows.has(y)) rows.set(y, new Map());
    rows.get(y).set(x, character || " "); // rows.get(y).set(x, character || " ");
    maxX = Math.max(maxX, x); // maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y); // maxY = Math.max(maxY, y);
  } // }

  return Array.from({ length: maxY + 1 }, (_, y) => { // return Array.from({ length: maxY + 1 }, (_, y) => {
    const row = rows.get(maxY - y); // const row = rows.get(maxY - y);
    return Array.from({ length: maxX + 1 }, (_, x) => row?.get(x) ?? " ").join( // return Array.from({ length: maxX + 1 }, (_, x) => row?.get(x) ?? " ").join(
      "", // "",
    ); // );
  }).join("\n"); // }).join("\n");
} // }

async function printGrid(url) { // async function printGrid(url) {
  console.log(await decodeGrid(url)); // console.log(await decodeGrid(url));
} // }

function publishedDocumentUrl(value) { // function publishedDocumentUrl(value) {
  let url; // let url;
  try { // try {
    url = new URL(value); // url = new URL(value);
  } catch { // } catch {
    throw new Error("Enter a published Google Docs URL ending in /pub."); // throw new Error("Enter a published Google Docs URL ending in /pub.");
  } // }
  if ( // if (
    url.protocol !== "https:" || // url.protocol !== "https:" ||
    url.hostname !== "docs.google.com" || // url.hostname !== "docs.google.com" ||
    url.port || // url.port ||
    url.username || // url.username ||
    url.password || // url.password ||
    !/^\/document\/d\/e\/[A-Za-z0-9_-]+\/pub\/?$/.test(url.pathname) // !/^\/document\/d\/e\/[A-Za-z0-9_-]+\/pub\/?$/.test(url.pathname)
  ) { // ) {
    throw new Error("Enter a published Google Docs URL ending in /pub."); // throw new Error("Enter a published Google Docs URL ending in /pub.");
  } // }
  return url.href; // return url.href;
} // }

function startServer(port = 3000) { // function startServer(port = 3000) {
  const http = require("node:http"); // const http = require("node:http");
  const { readFile } = require("node:fs/promises"); // const { readFile } = require("node:fs/promises");
  const path = require("node:path"); // const path = require("node:path");
  const files = { // const files = {
    "/": ["index.html", "text/html; charset=utf-8"], // "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"], // "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/decode_grid.js": ["decode_grid.js", "text/javascript; charset=utf-8"], // "/decode_grid.js": ["decode_grid.js", "text/javascript; charset=utf-8"],
  }; // };

  return http // return http
    .createServer(async (request, response) => { // .createServer(async (request, response) => {
      try { // try {
        const requestUrl = new URL(request.url, "http://127.0.0.1"); // const requestUrl = new URL(request.url, "http://127.0.0.1");
        if (request.method !== "GET") { // if (request.method !== "GET") {
          response.writeHead(405, { Allow: "GET" }).end("Method not allowed"); // response.writeHead(405, { Allow: "GET" }).end("Method not allowed");
        } else if (requestUrl.pathname === "/api/grid") { // } else if (requestUrl.pathname === "/api/grid") {
          const url = publishedDocumentUrl(requestUrl.searchParams.get("url")); // const url = publishedDocumentUrl(requestUrl.searchParams.get("url"));
          const grid = await decodeGrid(url); // const grid = await decodeGrid(url);
          response // response
            .writeHead(200, { // .writeHead(200, {
              "Content-Type": "application/json; charset=utf-8", // "Content-Type": "application/json; charset=utf-8",
            }) // })
            .end(JSON.stringify({ grid })); // .end(JSON.stringify({ grid }));
        } else if (Object.hasOwn(files, requestUrl.pathname)) { // } else if (Object.hasOwn(files, requestUrl.pathname)) {
          const [name, contentType] = files[requestUrl.pathname]; // const [name, contentType] = files[requestUrl.pathname];
          const content = await readFile(path.join(__dirname, name)); // const content = await readFile(path.join(__dirname, name));
          response.writeHead(200, { "Content-Type": contentType }).end(content); // response.writeHead(200, { "Content-Type": contentType }).end(content);
        } else { // } else {
          response.writeHead(404).end("Not found"); // response.writeHead(404).end("Not found");
        } // }
      } catch (error) { // } catch (error) {
        response // response
          .writeHead(400, { "Content-Type": "application/json; charset=utf-8" }) // .writeHead(400, { "Content-Type": "application/json; charset=utf-8" })
          .end(JSON.stringify({ error: error.message })); // .end(JSON.stringify({ error: error.message }));
      } // }
    }) // })
    .listen(port, "127.0.0.1", function () { // .listen(port, "127.0.0.1", function () {
      console.log( // console.log(
        `Open http://127.0.0.1:${this.address().port} in your browser`, // `Open http://127.0.0.1:${this.address().port} in your browser`,
      ); // );
    }); // });
} // }

if (typeof module !== "undefined") { // if (typeof module !== "undefined") {
  module.exports = { decodeGrid, printGrid, startServer }; // module.exports = { decodeGrid, printGrid, startServer };
} // }

async function printGridFromCli(url) { // async function printGridFromCli(url) {
  try { // try {
    await printGrid(url); // await printGrid(url);
  } catch (error) { // } catch (error) {
    console.error(error.message); // console.error(error.message);
    process.exitCode = 1; // process.exitCode = 1;
  } // }
} // }

if (typeof require !== "undefined" && require.main === module) { // if (typeof require !== "undefined" && require.main === module) {
  const url = process.argv[2]; // const url = process.argv[2];
  if (url === "--serve") { // if (url === "--serve") {
    startServer(); // startServer();
  } else if (!url) { // } else if (!url) {
    console.error("To open the interactive page: node decode_grid.js --serve"); // console.error("To open the interactive page: node decode_grid.js --serve");
    console.error("Usage: node decode_grid.js <published-google-doc-url>"); // console.error("Usage: node decode_grid.js <published-google-doc-url>");
    process.exitCode = 1; // process.exitCode = 1;
  } else { // } else {
    // Top-level await is not available in CommonJS.
    void printGridFromCli(url); // void printGridFromCli(url);
  } // }
} // }

if (typeof document !== "undefined") { // if (typeof document !== "undefined") {
  const form = document.getElementById("form"); // const form = document.getElementById("form");
  const button = document.getElementById("submit"); // const button = document.getElementById("submit");
  const status = document.getElementById("status"); // const status = document.getElementById("status");
  const output = document.getElementById("output"); // const output = document.getElementById("output");
  const source = document.getElementById("source"); // const source = document.getElementById("source");
  const scriptUrl = document.currentScript.src; // const scriptUrl = document.currentScript.src;

  document.addEventListener("DOMContentLoaded", async () => { // document.addEventListener("DOMContentLoaded", async () => {
    try { // try {
      const response = await fetch(scriptUrl, { cache: "no-store" }); // const response = await fetch(scriptUrl, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`); // if (!response.ok) throw new Error(`HTTP ${response.status}`);
      source.textContent = await response.text(); // source.textContent = await response.text();
    } catch (error) { // } catch (error) {
      source.textContent = `Unable to load solution code: ${error.message}`; // source.textContent = `Unable to load solution code: ${error.message}`;
    } // }
  }); // });

  form.addEventListener("submit", async (event) => { // form.addEventListener("submit", async (event) => {
    event.preventDefault(); // event.preventDefault();
    button.disabled = true; // button.disabled = true;
    status.className = "status"; // status.className = "status";
    status.textContent = "Fetching and decoding…"; // status.textContent = "Fetching and decoding…";
    output.textContent = ""; // output.textContent = "";
    try { // try {
      const url = publishedDocumentUrl(document.getElementById("url").value); // const url = publishedDocumentUrl(document.getElementById("url").value);
      const grid = await decodeGrid(url); // const grid = await decodeGrid(url);
      output.textContent = grid || "(The grid is empty.)"; // output.textContent = grid || "(The grid is empty.)";
      status.textContent = "Decoded successfully."; // status.textContent = "Decoded successfully.";
    } catch (error) { // } catch (error) {
      status.className = "status error"; // status.className = "status error";
      status.textContent = `Unable to decode: ${error.message}`; // status.textContent = `Unable to decode: ${error.message}`;
    } finally { // } finally {
      button.disabled = false; // button.disabled = false;
    } // }
  }); // });
} // }
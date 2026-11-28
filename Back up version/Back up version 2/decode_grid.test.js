const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const vm = require("node:vm");
const { startServer } = require("./decode_grid.js");

const documentUrl = "https://docs.google.com/document/d/e/example/pub";
const fixture = `
  <table>
    <tr><td>x-coordinate</td><td>Character</td><td>y-coordinate</td></tr>
    <tr><td>0</td><td>&#x2588;</td><td>0</td></tr>
    <tr><td>2</td><td>&#x2580;</td><td>1</td></tr>
  </table>`;

function request(port, path, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: "127.0.0.1", port, path, headers }, response => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode, body, headers: response.headers }));
    }).on("error", reject);
  });
}

test("server serves the page and source and decodes the published document", async () => {
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    assert.equal(url, documentUrl);
    assert.equal(options.redirect, "error");
    return { ok: true, text: async () => fixture };
  };
  const server = startServer(0);
  try {
    await once(server, "listening");
    const port = server.address().port;
    const page = await request(port, "/");
    assert.equal(page.status, 200);
    assert.match(page.body, /<script src="\.\/decode_grid\.js" defer><\/script>/);
    assert.equal((await request(port, "/index.html")).status, 200);
    const script = await request(port, "/decode_grid.js");
    assert.equal(script.status, 200);
    assert.match(script.body, /async function decodeGrid/);

    const decoded = await request(port, `/api/grid?url=${encodeURIComponent(documentUrl)}`);
    assert.equal(decoded.status, 200);
    assert.equal(JSON.parse(decoded.body).grid, "  ▀\n█  ");
    const invalid = await request(port, `/api/grid?url=${encodeURIComponent("https://example.com/")}`);
    assert.equal(invalid.status, 400);
    assert.match(JSON.parse(invalid.body).error, /published Google Docs URL/);
  } finally {
    global.fetch = originalFetch;
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test("static browser page fetches the published document without a local API", async () => {
  const elements = {
    form: { addEventListener: (_, handler) => { elements.form.submit = handler; } },
    submit: {},
    status: {},
    output: {},
    source: {},
    url: { value: documentUrl },
  };
  const requests = [];
  const context = {
    URL,
    document: {
      currentScript: { src: "https://example.github.io/project/decode_grid.js" },
      getElementById: id => elements[id],
    },
    fetch: async url => {
      requests.push(url);
      return { ok: true, text: async () => url === documentUrl ? fixture : "source" };
    },
  };
  vm.runInNewContext(readFileSync(require.resolve("./decode_grid.js"), "utf8"), context);
  await elements.form.submit({ preventDefault() {} });
  assert.equal(elements.output.textContent, "  ▀\n█  ");
  assert.equal(elements.status.textContent, "Decoded successfully.");
  assert.deepEqual(requests, [context.document.currentScript.src, documentUrl]);

  elements.url.value = "https://example.com/";
  await elements.form.submit({ preventDefault() {} });
  assert.match(elements.status.textContent, /published Google Docs URL/);
  assert.equal(requests.length, 2);
});

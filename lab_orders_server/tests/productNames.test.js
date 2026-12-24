const assert = require('node:assert/strict');
const { test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { InMemoryTransport } = require('@modelcontextprotocol/sdk/inMemory.js');
const { createProductNamesMcpServer } = require('../dist/src/mcp/productNames.js');
const { shortenProductNames } = require('../dist/src/services/productNameService.js');
const routes = require('../dist/src/routes/productNameRoutes.js').default;

test('matches Gemini results to their input indexes', async () => {
  const result = await shortenProductNames([' long A ', 'long B'], async (names) => {
    assert.deepEqual(names, ['long A', 'long B']);
    return JSON.stringify({ names: [
      { index: 1, shortName: ' B ' },
      { index: 0, shortName: ' A ' },
    ] });
  });
  assert.deepEqual(result, ['A', 'B']);
});

test('rejects invalid input and malformed or incomplete Gemini results', async () => {
  await assert.rejects(shortenProductNames([' '], async () => '{}'));
  await assert.rejects(shortenProductNames(Array(21).fill('product'), async () => '{}'));
  await assert.rejects(shortenProductNames(['a'], async () => 'not json'));
  await assert.rejects(shortenProductNames(['a', 'b'], async () => JSON.stringify({
    names: [{ index: 0, shortName: 'a' }, { index: 0, shortName: 'b' }],
  })));
  await assert.rejects(shortenProductNames(['a'], async () => JSON.stringify({ names: [] })));
});

test('MCP exposes one tool and returns ordered names', async () => {
  const server = createProductNamesMcpServer(async (names) => names.map((name) => `short ${name}`));
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    const tools = await client.listTools();
    assert.deepEqual(tools.tools.map((tool) => tool.name), ['shorten_product_names']);
    const result = await client.callTool({
      name: 'shorten_product_names',
      arguments: { productNames: ['one', 'two'] },
    });
    assert.deepEqual(JSON.parse(result.content[0].text), { shortNames: ['short one', 'short two'] });
    const invalid = await client.callTool({
      name: 'shorten_product_names',
      arguments: { productNames: [] },
    });
    assert.equal(invalid.isError, true);
  } finally {
    await client.close();
    await server.close();
  }
});

test('HTTP endpoints require authentication and MCP lists its tool', async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret';
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  const httpServer = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });

  try {
    const base = `http://127.0.0.1:${httpServer.address().port}/api`;
    const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
    const request = { jsonrpc: '2.0', id: 1, method: 'tools/list' };
    const unauthorized = await fetch(`${base}/mcp`, { method: 'POST', headers, body: JSON.stringify(request) });
    assert.equal(unauthorized.status, 401);
    const token = jwt.sign({ user_id: 1, email: 'test', role: 'user' }, process.env.JWT_SECRET);
    headers.authorization = `Bearer ${token}`;
    const invalid = await fetch(`${base}/product-names/shorten`, {
      method: 'POST', headers, body: JSON.stringify({ productNames: [] }),
    });
    assert.equal(invalid.status, 400);
    const response = await fetch(`${base}/mcp`, { method: 'POST', headers, body: JSON.stringify(request) });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.result.tools.map((tool) => tool.name), ['shorten_product_names']);
  } finally {
    await new Promise((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve()));
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test('HTTP and MCP invoke Gemini and return its shortened names', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousSecret = process.env.JWT_SECRET;
  const previousModel = process.env.PRODUCT_NAME_GEMINI_MODEL;
  const originalFetch = global.fetch;
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.JWT_SECRET = 'test-secret';
  delete process.env.PRODUCT_NAME_GEMINI_MODEL;
  let geminiCalls = 0;
  global.fetch = async (url, options) => {
    if (String(url).startsWith('https://generativelanguage.googleapis.com/')) {
      geminiCalls++;
      assert.match(String(url), /models\/gemini-3\.5-flash-lite:generateContent/);
      const request = JSON.parse(options.body);
      assert.match(JSON.stringify(request), /long product/);
      return new Response(JSON.stringify({
        candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify({
          names: [{ index: 0, shortName: 'product' }],
        }) }] }, finishReason: 'STOP' }],
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return originalFetch(url, options);
  };
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  const httpServer = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  try {
    const base = `http://127.0.0.1:${httpServer.address().port}/api`;
    const token = jwt.sign({ user_id: 1, email: 'test', role: 'user' }, process.env.JWT_SECRET);
    const authorization = `Bearer ${token}`;
    const response = await fetch(`${base}/product-names/shorten`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization },
      body: JSON.stringify({ productNames: ['long product'] }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { shortNames: ['product'] });

    await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
      requestInit: { headers: { authorization } },
    }));
    const result = await client.callTool({
      name: 'shorten_product_names',
      arguments: { productNames: ['long product'] },
    });
    assert.deepEqual(JSON.parse(result.content[0].text), { shortNames: ['product'] });
    assert.equal(geminiCalls, 2);
  } finally {
    await client.close();
    await new Promise((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve()));
    global.fetch = originalFetch;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
    if (previousModel === undefined) delete process.env.PRODUCT_NAME_GEMINI_MODEL;
    else process.env.PRODUCT_NAME_GEMINI_MODEL = previousModel;
  }
});

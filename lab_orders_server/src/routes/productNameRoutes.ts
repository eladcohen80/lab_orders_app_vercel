import { Router } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { authMiddleware } from '../middleware/authMiddleware';
import { createProductNamesMcpServer } from '../mcp/productNames';
import { productNamesSchema, shortenProductNames } from '../services/productNameService';

const router = Router();

router.post('/product-names/shorten', authMiddleware, async (req, res) => {
  const parsed = productNamesSchema.safeParse(req.body?.productNames);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Provide 1 to 20 non-empty product names, each up to 2000 characters.' });
  }

  try {
    const shortNames = await shortenProductNames(parsed.data);
    return res.json({ shortNames });
  } catch (error) {
    console.error('Product name shortening failed:', error);
    return res.status(502).json({ error: 'Failed to shorten product names.' });
  }
});

router.all('/mcp', authMiddleware, async (req, res) => {
  const server = createProductNamesMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on('close', () => {
    void server.close().catch((error: unknown) => console.error('Failed to close MCP server:', error));
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error('MCP request failed:', error);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
    }
  }
});

export default router;

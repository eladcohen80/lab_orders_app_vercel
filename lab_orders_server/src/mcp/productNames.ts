import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { productNamesSchema, shortenProductNames } from '../services/productNameService';

export function createProductNamesMcpServer(
  shorten: typeof shortenProductNames = shortenProductNames
): McpServer {
  const server = new McpServer({ name: 'lab-product-names', version: '1.0.0' });
  server.registerTool(
    'shorten_product_names',
    {
      description: 'Shorten laboratory product descriptions for display, preserving distinguishing details.',
      inputSchema: { productNames: productNamesSchema },
    },
    async ({ productNames }) => {
      try {
        const shortNames = await shorten(productNames);
        return { content: [{ type: 'text', text: JSON.stringify({ shortNames }) }] };
      } catch (error) {
        console.error('Product name shortening failed:', error);
        return { isError: true, content: [{ type: 'text', text: 'Failed to shorten product names.' }] };
      }
    }
  );
  return server;
}

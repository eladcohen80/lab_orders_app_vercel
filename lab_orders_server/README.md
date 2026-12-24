# Product-name MCP server

The existing server exposes a stateless Streamable HTTP MCP endpoint at
`POST /api/mcp`. Authenticate every request with the application's existing
`Authorization: Bearer <JWT>` header. The endpoint exposes one tool,
`shorten_product_names`, whose input is:

```json
{"productNames": ["Long laboratory product description"]}
```

The tool returns JSON text containing `shortNames` in the same order as the
input. It accepts 1–20 non-empty names of at most 2,000 characters each. Use
an MCP client that supports Streamable HTTP and custom authorization headers.

Set `GEMINI_API_KEY` in the server's local `.env` or in its Vercel environment
variables. Optionally set `PRODUCT_NAME_GEMINI_MODEL` (default:
`gemini-3.5-flash-lite`). Restart or redeploy after changing environment variables.
The key is never sent to the browser.

The home page calls the authenticated `POST /api/product-names/shorten`
endpoint with the same input and response format. It sends pending order
descriptions to Gemini, in batches of up to 20, each time the page loads.
Only descriptions are sent, not complete orders. Short names are used only for
display and are not saved to the database. If shortening fails, the original
descriptions remain visible and the page displays a warning. Hover over a
shortened name to see its original description. Generated names may omit
important details; consult the original when precision is required.

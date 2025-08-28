"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
const mcp_stream_http_server_js_1 = require("./server/mcp-stream-http-server.js");
const server = new mcp_stream_http_server_js_1.MCPStreamHTTP(new mcp_js_1.McpServer({
    name: 'example-mcp-server',
    version: '1.0.0',
}, {
    capabilities: {
        tools: {},
        resources: {},
        prompts: {},
    },
}));
// Example: Initialize stdio transport for command-line usage
// Uncomment the following line if you want to support stdio transport
// await server.initializeStdioTransport()
const app = (0, express_1.default)();
app.use(express_1.default.json());
app.use((0, cors_1.default)({
    origin: '*',
    exposedHeaders: ['Mcp-Session-Id'],
    allowedHeaders: ['Content-Type', 'mcp-session-id'],
}));
const router = express_1.default.Router();
// endpoint for the client to use for sending messages
const MCP_ENDPOINT = '/mcp';
// handler
router.post(MCP_ENDPOINT, async (req, res) => {
    await server.handlePostRequest(req, res);
});
// Handle GET requests for SSE streams (using built-in support from StreamableHTTP)
router.get(MCP_ENDPOINT, async (req, res) => {
    await server.handleGetRequest(req, res);
});
app.use('/', router);
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`MCP Streamable HTTP Server listening on port ${PORT}`);
});
process.on('SIGINT', async () => {
    console.log('Shutting down server...');
    await server.cleanup();
    process.exit(0);
});

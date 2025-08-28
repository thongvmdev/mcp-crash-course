"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.McpStdioServer = void 0;
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const mcp_primitives_js_1 = require("../mcp-primitives.js");
class McpStdioServer {
    server;
    primitives;
    transport;
    constructor() {
        this.server = new mcp_js_1.McpServer({
            name: 'mcp-server-stdio',
            version: '1.0.0',
        }, {
            capabilities: {
                tools: {},
                resources: {},
                prompts: {},
            },
        });
        this.primitives = new mcp_primitives_js_1.MCPPrimitives(this.server);
        this.setupPrimitives();
    }
    setupPrimitives() {
        this.primitives.setupAll();
    }
    async start() {
        this.transport = new stdio_js_1.StdioServerTransport();
        await this.server.connect(this.transport);
        console.log('MCP Server with Stdio transport is running...');
        // Handle graceful shutdown
        this.setupShutdownHandlers();
    }
    setupShutdownHandlers() {
        process.on('SIGINT', async () => {
            console.log('Shutting down stdio server...');
            await this.shutdown();
        });
        process.on('SIGTERM', async () => {
            console.log('Shutting down stdio server...');
            await this.shutdown();
        });
    }
    async shutdown() {
        await this.server.close();
        process.exit(0);
    }
    // Getter for server instance if needed externally
    getServer() {
        return this.server;
    }
}
exports.McpStdioServer = McpStdioServer;
async function main() {
    try {
        const server = new McpStdioServer();
        await server.start();
    }
    catch (error) {
        console.error('Failed to start stdio server:', error);
        process.exit(1);
    }
}
main();

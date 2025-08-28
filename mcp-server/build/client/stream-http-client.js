"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_js_1 = require("@modelcontextprotocol/sdk/client/index.js");
const url_1 = require("url");
const streamableHttp_js_1 = require("@modelcontextprotocol/sdk/client/streamableHttp.js");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
class MCPClient {
    tools = [];
    client;
    transport = null;
    isCompleted = false;
    sessionId = undefined;
    constructor(serverName) {
        this.client = new index_js_1.Client({
            name: `mcp-client-for-${serverName}`,
            version: '1.0.0',
        });
    }
    async connectToServer(serverUrl) {
        const url = new url_1.URL(serverUrl);
        try {
            this.transport = new streamableHttp_js_1.StreamableHTTPClientTransport(url);
            await this.client.connect(this.transport);
            console.log('Connected to server');
            this.sessionId = this.transport.sessionId;
            this.setUpTransport();
            this.setUpNotifications();
            // Start data streaming after successful connection
            await this.startDataStreaming();
        }
        catch (e) {
            console.log('Failed to connect to MCP server: ', e);
            throw e;
        }
    }
    // Call startDataStream tool after successful connection
    async startDataStreaming() {
        try {
            console.log('Starting data stream...');
            const result = await this.client.callTool({
                name: 'startDataStream',
                arguments: {
                    batchSize: 3,
                    intervalMs: 2000,
                    sessionId: this.sessionId,
                },
            });
            if (result.isError) {
                console.error('Error starting data stream:', result.content);
            }
            else {
                console.log('Data stream started successfully:', result.content);
            }
        }
        catch (error) {
            console.error('Failed to start data stream:', error);
        }
    }
    // Set up notification handlers for server-initiated messages
    setUpNotifications() {
        this.client.setNotificationHandler(types_js_1.LoggingMessageNotificationSchema, (notification) => {
            console.log('========== Log users data received:  ==========', notification);
        });
    }
    setUpTransport() {
        if (this.transport === null) {
            return;
        }
        this.transport.onclose = () => {
            console.log('SSE transport closed.');
            this.isCompleted = true;
        };
        this.transport.onerror = async (error) => {
            console.log('SSE transport error: ', error);
            await this.cleanup();
        };
    }
    async waitForCompletion() {
        while (!this.isCompleted) {
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
    }
    async cleanup() {
        await this.client.close();
    }
}
async function main() {
    const client = new MCPClient('stream-http-server');
    try {
        await client.connectToServer('http://localhost:3000/mcp');
        await client.waitForCompletion();
    }
    finally {
        await client.cleanup();
    }
}
main();

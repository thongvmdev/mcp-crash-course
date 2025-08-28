"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MCPStreamHTTP = void 0;
const streamableHttp_js_1 = require("@modelcontextprotocol/sdk/server/streamableHttp.js");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const crypto_1 = require("crypto");
const mcp_primitives_1 = require("../mcp-primitives");
const SESSION_ID_HEADER_NAME = 'mcp-session-id';
const JSON_RPC = '2.0';
class MCPStreamHTTP {
    server;
    primitives;
    // to support multiple simultaneous connections
    httpTransports = {};
    constructor(server) {
        this.server = server;
        this.primitives = new mcp_primitives_1.MCPPrimitives(server);
        // Register streaming callback
        this.primitives.setStreamingCallback(this.handleStreamingRequest.bind(this));
        // Setup all MCP primitives
        this.primitives.setupAll();
    }
    // New method to handle streaming requests from the tool
    async handleStreamingRequest(config) {
        const sessionId = config.sessionId;
        if (!sessionId || !this.httpTransports[sessionId]) {
            throw new Error('Invalid session ID or no transport available');
        }
        // Start new stream with the provided configuration
        await this.streamUsersData(sessionId, config);
    }
    async handleGetRequest(req, res) {
        const sessionId = req.headers['mcp-session-id'];
        console.log('==========GET request received========== > Session ID: ', {
            sessionId,
        });
        if (!sessionId || !this.httpTransports[sessionId]) {
            res
                .status(400)
                .json(this.createErrorResponse('Bad Request: invalid session ID or method.'));
            return;
        }
        console.log(`Establishing HTTP stream for session ${sessionId}`);
        const transport = this.httpTransports[sessionId];
        await transport.handleRequest(req, res);
        // await this.streamUsersData(sessionId)
        return;
    }
    async handlePostRequest(req, res) {
        const sessionId = req.headers[SESSION_ID_HEADER_NAME];
        console.log('==========POST request received========== > Body: ', {
            body: req.body,
        });
        let transport;
        try {
            // reuse existing transport
            if (sessionId && this.httpTransports[sessionId]) {
                transport = this.httpTransports[sessionId];
                await transport.handleRequest(req, res, req.body);
                return;
            }
            // create new transport
            if (!sessionId && this.isInitializeRequest(req.body)) {
                const transport = new streamableHttp_js_1.StreamableHTTPServerTransport({
                    sessionIdGenerator: () => (0, crypto_1.randomUUID)(),
                    // for stateless mode:
                    // sessionIdGenerator: () => '',
                });
                await this.server.connect(transport);
                await transport.handleRequest(req, res, req.body);
                // session ID will only be available (if in not Stateless-Mode)
                // after handling the first request
                const sessionId = transport.sessionId;
                if (sessionId) {
                    this.httpTransports[sessionId] = transport;
                }
                return;
            }
            res
                .status(400)
                .json(this.createErrorResponse('Bad Request: invalid session ID or method.'));
            return;
        }
        catch (error) {
            console.error('Error handling MCP request:', error);
            res.status(500).json(this.createErrorResponse('Internal server error.'));
            return;
        }
    }
    async cleanup() {
        await this.server.close();
    }
    async sendHttpNotification(transport, notification) {
        const rpcNotificaiton = {
            ...notification,
            jsonrpc: JSON_RPC,
        };
        await transport.send(rpcNotificaiton);
    }
    // Example streaming Data
    async streamUsersData(sessionId, config) {
        const transport = this.httpTransports[sessionId];
        if (!transport) {
            throw new Error(`No HTTP transport found for session ${sessionId}`);
        }
        try {
            const method = 'notifications/message';
            const { totalItems, batchSize, intervalMs, data = [] } = config;
            console.log('🚀 ~ MCPStreamHTTP ~ streamUsersData ~ config:', config);
            let currentIndex = 0;
            const interval = setInterval(async () => {
                try {
                    // Get next batch of 2 items
                    const batch = data.slice(currentIndex, currentIndex + batchSize);
                    if (batch.length === 0) {
                        // All items sent, complete streaming
                        clearInterval(interval);
                        const completeMessage = {
                            method,
                            params: {
                                level: 'info',
                                data: `All items streamed successfully! Total: ${totalItems} items in ${Math.ceil(totalItems / batchSize)} batches of ${batchSize}`,
                            },
                        };
                        await this.sendHttpNotification(transport, completeMessage);
                        return;
                    }
                    // Send current batch
                    const batchNumber = Math.floor(currentIndex / batchSize) + 1;
                    const message = {
                        method,
                        params: {
                            level: 'info',
                            data: JSON.stringify({
                                batch: batchNumber,
                                items: batch,
                                remaining: data.length - currentIndex - batch.length,
                            }),
                        },
                    };
                    await this.sendHttpNotification(transport, message);
                    console.log(`Sent batch ${batchNumber}:`, batch);
                    currentIndex += batchSize;
                }
                catch (error) {
                    console.error('Error sending batch:', error);
                    clearInterval(interval);
                }
            }, intervalMs);
        }
        catch (error) {
            console.error('Error in stream setup:', error);
        }
    }
    createErrorResponse(message) {
        return {
            jsonrpc: '2.0',
            error: {
                code: -32000,
                message: message,
            },
            id: (0, crypto_1.randomUUID)(),
        };
    }
    isInitializeRequest(body) {
        const isInitial = (data) => {
            const result = types_js_1.InitializeRequestSchema.safeParse(data);
            return result.success;
        };
        if (Array.isArray(body)) {
            return body.some((request) => isInitial(request));
        }
        return isInitial(body);
    }
}
exports.MCPStreamHTTP = MCPStreamHTTP;

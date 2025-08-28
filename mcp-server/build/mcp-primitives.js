"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MCPPrimitives = void 0;
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
const zod_1 = require("zod");
const crypto_1 = require("crypto");
const axios_1 = __importDefault(require("axios"));
const JSON_SERVER_URL = 'http://localhost:4000';
class MCPPrimitives {
    server;
    streamingCallback;
    constructor(server) {
        this.server = server;
    }
    // Allow external classes to register streaming callback
    setStreamingCallback(callback) {
        this.streamingCallback = callback;
    }
    setupAll() {
        this.setupTools();
        this.setupResources();
        this.setupPromptTemplates();
    }
    setupTools() {
        // Create User Tool
        this.server.registerTool('createUser', {
            title: 'Create User',
            description: 'Create a new user with first_name, last_name, email, and gender',
            inputSchema: {
                first_name: zod_1.z.string().describe("User's first name"),
                last_name: zod_1.z.string().describe("User's last name"),
                email: zod_1.z.string().email().describe('Valid email address'),
                gender: zod_1.z.string().describe("User's gender"),
            },
        }, async ({ first_name, last_name, email, gender }) => {
            try {
                const userData = { first_name, last_name, email, gender };
                const newId = (0, crypto_1.randomUUID)();
                const newUser = { ...userData, id: newId };
                const response = await axios_1.default.post(`${JSON_SERVER_URL}/users`, newUser);
                return {
                    content: [
                        {
                            type: 'text',
                            text: `User created successfully with ID: ${newId}\n${JSON.stringify(response.data, null, 2)}`,
                        },
                    ],
                };
            }
            catch (error) {
                return {
                    content: [
                        {
                            type: 'text',
                            text: `Error creating user: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        },
                    ],
                    isError: true,
                };
            }
        });
        // Update User Tool
        this.server.registerTool('updateUser', {
            title: 'Update User',
            description: 'Update an existing user by ID',
            inputSchema: {
                id: zod_1.z.string().describe('User ID to update'),
                first_name: zod_1.z.string().optional().describe("User's first name"),
                last_name: zod_1.z.string().optional().describe("User's last name"),
                email: zod_1.z.string().email().optional().describe('Valid email address'),
                gender: zod_1.z.string().optional().describe("User's gender"),
            },
        }, async ({ id, first_name, last_name, email, gender }) => {
            try {
                // Remove undefined fields
                const updateFields = Object.fromEntries(Object.entries({ first_name, last_name, email, gender }).filter(([, value]) => value !== undefined));
                const response = await axios_1.default.patch(`${JSON_SERVER_URL}/users/${id}`, updateFields);
                return {
                    content: [
                        {
                            type: 'text',
                            text: `User updated successfully:\n${JSON.stringify(response.data, null, 2)}`,
                        },
                    ],
                };
            }
            catch (error) {
                if (axios_1.default.isAxiosError(error) && error.response?.status === 404) {
                    return {
                        content: [
                            {
                                type: 'text',
                                text: 'User not found',
                            },
                        ],
                        isError: true,
                    };
                }
                return {
                    content: [
                        {
                            type: 'text',
                            text: `Error updating user: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        },
                    ],
                    isError: true,
                };
            }
        });
        // Delete User Tool
        this.server.registerTool('deleteUser', {
            title: 'Delete User',
            description: 'Delete a user by ID',
            inputSchema: {
                id: zod_1.z.string().describe('User ID to delete'),
            },
        }, async ({ id }) => {
            try {
                await axios_1.default.delete(`${JSON_SERVER_URL}/users/${id}`);
                return {
                    content: [
                        {
                            type: 'text',
                            text: `User with ID ${id} deleted successfully`,
                        },
                    ],
                };
            }
            catch (error) {
                if (axios_1.default.isAxiosError(error) && error.response?.status === 404) {
                    return {
                        content: [
                            {
                                type: 'text',
                                text: 'User not found',
                            },
                        ],
                        isError: true,
                    };
                }
                return {
                    content: [
                        {
                            type: 'text',
                            text: `Error deleting user: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        },
                    ],
                    isError: true,
                };
            }
        });
        // SSE Streaming Tool
        this.server.registerTool('startDataStream', {
            title: 'Start Data Stream',
            description: 'Start server-sent events (SSE) data streaming with configurable parameters',
            inputSchema: {
                batchSize: zod_1.z
                    .number()
                    .min(1)
                    .max(10)
                    .default(3)
                    .describe('Number of items per batch'),
                intervalMs: zod_1.z
                    .number()
                    .min(500)
                    .max(10000)
                    .default(3000)
                    .describe('Interval between batches in milliseconds'),
                sessionId: zod_1.z
                    .string()
                    .optional()
                    .describe('Session ID for streaming (if available)'),
            },
        }, async ({ batchSize = 2, intervalMs = 3000, sessionId }) => {
            try {
                const streamConfig = {
                    batchSize,
                    intervalMs,
                    totalItems: 0,
                    sessionId: sessionId,
                };
                const response = await axios_1.default.get(`${JSON_SERVER_URL}/users`);
                const users = response.data;
                streamConfig.data = users;
                streamConfig.totalItems = users?.length || 0;
                // Call the streaming callback if available
                if (this.streamingCallback) {
                    await this.streamingCallback(streamConfig);
                }
                return {
                    content: [
                        {
                            type: 'text',
                            text: `Data streaming started successfully!
Configuration:
- Total Items: ${streamConfig.totalItems}
- Batch Size: ${streamConfig.batchSize}
- Interval: ${streamConfig.intervalMs}ms
- Session ID: ${streamConfig.sessionId || 'Not specified'}

The stream will deliver ${streamConfig.totalItems} items in batches of ${streamConfig.batchSize} every ${streamConfig.intervalMs}ms.
Total estimated duration: ${Math.ceil(streamConfig.totalItems / streamConfig.batchSize) *
                                (streamConfig.intervalMs / 1000)} seconds.`,
                        },
                    ],
                };
            }
            catch (error) {
                return {
                    content: [
                        {
                            type: 'text',
                            text: `Error starting data stream: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        },
                    ],
                    isError: true,
                };
            }
        });
    }
    setupResources() {
        // Get all users resource
        this.server.registerResource('users', 'users://all', {
            title: 'All Users',
            description: 'Retrieve all users from the system',
            mimeType: 'application/json',
        }, async () => {
            try {
                const response = await axios_1.default.get(`${JSON_SERVER_URL}/users`);
                const users = response.data;
                return {
                    contents: [
                        {
                            uri: 'users://all',
                            mimeType: 'application/json',
                            text: JSON.stringify(users, null, 2),
                        },
                    ],
                };
            }
            catch (error) {
                return {
                    contents: [
                        {
                            uri: 'users://all',
                            mimeType: 'text/plain',
                            text: `Error fetching users: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        },
                    ],
                };
            }
        });
        // Get user by ID resource
        this.server.registerResource('user', new mcp_js_1.ResourceTemplate('users://user/{id}', { list: undefined }), {
            title: 'User by ID',
            description: 'Retrieve a specific user by their ID',
            mimeType: 'application/json',
        }, async (uri, { id }) => {
            try {
                const response = await axios_1.default.get(`${JSON_SERVER_URL}/users/${id}`);
                return {
                    contents: [
                        {
                            uri: uri.href,
                            mimeType: 'application/json',
                            text: JSON.stringify(response.data, null, 2),
                        },
                    ],
                };
            }
            catch (error) {
                if (axios_1.default.isAxiosError(error) && error.response?.status === 404) {
                    return {
                        contents: [
                            {
                                uri: uri.href,
                                mimeType: 'text/plain',
                                text: 'User not found',
                            },
                        ],
                    };
                }
                return {
                    contents: [
                        {
                            uri: uri.href,
                            mimeType: 'text/plain',
                            text: `Error fetching user: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        },
                    ],
                };
            }
        });
    }
    setupPromptTemplates() {
        // Generate ready prompt for user creation
        this.server.registerPrompt('generate-user-prompt', {
            title: 'Generate User Creation Prompt',
            description: 'Generate a ready-to-use AI prompt for creating a user',
            argsSchema: {
                first_name: zod_1.z.string().describe("User's first name"),
                last_name: zod_1.z.string().describe("User's last name"),
                email: zod_1.z.string().email().describe('Valid email address'),
                gender: zod_1.z.string().describe("User's gender"),
            },
        }, ({ first_name, last_name, email, gender }) => ({
            messages: [
                {
                    role: 'user',
                    content: {
                        type: 'text',
                        text: `
"Create a new user with the following information:
- First Name: ${first_name}
- Last Name: ${last_name}  
- Email: ${email}
- Gender: ${gender}

Please use the createUser tool to add this user to the system. Then return summary of the user creation."
`,
                    },
                },
            ],
        }));
    }
}
exports.MCPPrimitives = MCPPrimitives;

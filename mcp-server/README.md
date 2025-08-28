I'll help you understand this codebase by exploring its structure and examining the key files. Let me start by reading the main README and examining the project structure.
Read file: README.md
Read file: server/package.json
Read file: client/package.json
Ran tool
Ran tool

Read file: server/src/index.ts
Read file: server/src/server.ts
Read file: client/src/index.ts

Read file: server/src/server.ts
Read file: server/src/server.ts
Read file: client/src/index.ts

# Understanding This MCP Streamable HTTP Codebase

This is a **Model Context Protocol (MCP) demonstration** using **Streamable HTTP transport**. It's a complete client-server implementation showcasing how MCP can work over HTTP with real-time capabilities.

## 🏗️ **Architecture Overview**

```
┌─────────────────┐    HTTP POST/GET    ┌─────────────────┐
│   MCP Client    │ ◄─────────────────► │   MCP Server    │
│                 │                     │                 │
│ - Tool calls    │    SSE streaming    │ - Tool handlers │
│ - Notifications │ ◄─────────────────  │ - Multi-session │
│ - Real-time     │                     │ - Notifications │
└─────────────────┘                     └─────────────────┘
```

## 🔧 **Core Components**

### **Server** (`/server/`)

- **Framework**: Express.js + MCP SDK
- **Transport**: `StreamableHTTPServerTransport`
- **Endpoints**:
  - `POST /mcp` - Main communication
  - `GET /mcp` - SSE streaming
- **Port**: 3000

### **Client** (`/client/`)

- **Transport**: `StreamableHTTPClientTransport`
- **Connection**: HTTP to `localhost:3000/mcp`
- **Capabilities**: Tool calling, notification handling

## 🛠️ **Key Features Demonstrated**

### 1. **Multi-Session Support**

```typescript
// Server maintains multiple simultaneous connections
transports: {[sessionId: string]: StreamableHTTPServerTransport} = {}
```

### 2. **Dynamic Tools**

The server provides two demo tools:

- **`single-greet`**: Returns a simple greeting message
- **`multi-greet`**: Sends multiple notifications with delays

### 3. **Real-time Updates**

- **Tool schema changes**: Every 5 seconds, tools get new UUIDs
- **SSE streaming**: Server pushes messages to clients
- **Notifications**: Bidirectional messaging

### 4. **Notification System**

```typescript
// Client handles server notifications
LoggingMessageNotificationSchema // Real-time messages
ToolListChangedNotificationSchema // Tool updates
```

## 🔄 **Communication Flow**

1. **Initial Connection**:

   ```
   Client → POST /mcp (Initialize request)
   Server → Creates session + transport
   Server → Responds with session ID
   ```

2. **SSE Setup**:

   ```
   Client → GET /mcp (with session ID)
   Server → Establishes SSE stream
   Server → Sends periodic messages
   ```

3. **Tool Operations**:
   ```
   Client → Lists tools
   Client → Calls tools with parameters
   Server → Executes & responds
   Server → May send notifications during execution
   ```

## 📁 **File Structure Breakdown**

```
remote(StreamableHTTP)/
├── server/
│   ├── src/
│   │   ├── index.ts      # Express server setup + routing
│   │   └── server.ts     # MCP server logic + tools
│   └── package.json      # Express + MCP SDK deps
├── client/
│   ├── src/
│   │   └── index.ts      # MCP client implementation
│   └── package.json      # MCP SDK client deps
└── README.md             # Setup instructions
```

## 🎯 **What This Demonstrates**

1. **HTTP-based MCP**: Alternative to stdio/WebSocket transports
2. **Session Management**: Multiple clients, persistent connections
3. **Real-time Capabilities**: SSE for server-initiated messages
4. **Dynamic Tool Registration**: Tools can change at runtime
5. **Notification Patterns**: Bidirectional async messaging

## 🚀 **Running the Demo**

```bash
# Start server (Terminal 1)
cd server && npm run build && node build/index.js

# Start client (Terminal 2)
cd client && npm run build && node build/index.js
```

The client will automatically:

- Connect to the server
- List available tools
- Call each tool
- Display real-time notifications
- Handle tool schema updates

This is an excellent example of how MCP can work over HTTP infrastructure while maintaining real-time capabilities through SSE streaming! 🎉

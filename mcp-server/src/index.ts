import express, { Request, Response } from 'express'
import cors from 'cors'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { MCPStreamHTTP } from './server/mcp-stream-http-server.js'

const server = new MCPStreamHTTP(
  new McpServer(
    {
      name: 'example-mcp-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    },
  ),
)

// Example: Initialize stdio transport for command-line usage
// Uncomment the following line if you want to support stdio transport
// await server.initializeStdioTransport()

const app = express()
app.use(express.json())
app.use(
  cors({
    origin: '*',
    exposedHeaders: ['Mcp-Session-Id'],
    allowedHeaders: ['Content-Type', 'mcp-session-id'],
  }),
)

const router = express.Router()

// endpoint for the client to use for sending messages
const MCP_ENDPOINT = '/mcp'

// handler
router.post(MCP_ENDPOINT, async (req: Request, res: Response) => {
  await server.handlePostRequest(req, res)
})

// Handle GET requests for SSE streams (using built-in support from StreamableHTTP)
router.get(MCP_ENDPOINT, async (req: Request, res: Response) => {
  await server.handleGetRequest(req, res)
})

app.use('/', router)

const PORT = 3000
app.listen(PORT, () => {
  console.log(`MCP Streamable HTTP Server listening on port ${PORT}`)
})

process.on('SIGINT', async () => {
  console.log('Shutting down server...')
  await server.cleanup()
  process.exit(0)
})

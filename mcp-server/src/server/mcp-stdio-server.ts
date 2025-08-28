import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { MCPPrimitives } from '../mcp-primitives.js'

export class McpStdioServer {
  private server: McpServer
  private primitives: MCPPrimitives
  private transport?: StdioServerTransport

  constructor() {
    this.server = new McpServer(
      {
        name: 'mcp-server-stdio',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
          resources: {},
          prompts: {},
        },
      },
    )

    this.primitives = new MCPPrimitives(this.server)
    this.setupPrimitives()
  }

  private setupPrimitives(): void {
    this.primitives.setupAll()
  }

  async start(): Promise<void> {
    this.transport = new StdioServerTransport()
    await this.server.connect(this.transport)

    console.log('MCP Server with Stdio transport is running...')

    // Handle graceful shutdown
    this.setupShutdownHandlers()
  }

  private setupShutdownHandlers(): void {
    process.on('SIGINT', async () => {
      console.log('Shutting down stdio server...')
      await this.shutdown()
    })

    process.on('SIGTERM', async () => {
      console.log('Shutting down stdio server...')
      await this.shutdown()
    })
  }

  private async shutdown(): Promise<void> {
    await this.server.close()
    process.exit(0)
  }

  // Getter for server instance if needed externally
  getServer(): McpServer {
    return this.server
  }
}

async function main() {
  try {
    const server = new McpStdioServer()
    await server.start()
  } catch (error) {
    console.error('Failed to start stdio server:', error)
    process.exit(1)
  }
}

main()

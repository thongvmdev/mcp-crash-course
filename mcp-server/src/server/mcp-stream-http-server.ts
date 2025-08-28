import { McpServer as Server } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import {
  Notification,
  JSONRPCNotification,
  JSONRPCError,
  InitializeRequestSchema,
  LoggingMessageNotification,
} from '@modelcontextprotocol/sdk/types.js'
import { randomUUID } from 'crypto'
import { Request, Response } from 'express'
import { MCPPrimitives, StreamingConfig } from '../mcp-primitives'

const SESSION_ID_HEADER_NAME = 'mcp-session-id'
const JSON_RPC = '2.0'

export class MCPStreamHTTP {
  private server: Server
  private primitives: MCPPrimitives

  // to support multiple simultaneous connections
  httpTransports: { [sessionId: string]: StreamableHTTPServerTransport } = {}

  constructor(server: Server) {
    this.server = server
    this.primitives = new MCPPrimitives(server)

    // Register streaming callback
    this.primitives.setStreamingCallback(this.handleStreamingRequest.bind(this))

    // Setup all MCP primitives
    this.primitives.setupAll()
  }

  // New method to handle streaming requests from the tool
  private async handleStreamingRequest(config: StreamingConfig): Promise<void> {
    const sessionId = config.sessionId
    if (!sessionId || !this.httpTransports[sessionId]) {
      throw new Error('Invalid session ID or no transport available')
    }

    // Start new stream with the provided configuration
    await this.streamUsersData(sessionId, config)
  }

  async handleGetRequest(req: Request, res: Response) {
    const sessionId = req.headers['mcp-session-id'] as string | undefined

    console.log('==========GET request received========== > Session ID: ', {
      sessionId,
    })

    if (!sessionId || !this.httpTransports[sessionId]) {
      res
        .status(400)
        .json(
          this.createErrorResponse(
            'Bad Request: invalid session ID or method.',
          ),
        )
      return
    }

    console.log(`Establishing HTTP stream for session ${sessionId}`)
    const transport = this.httpTransports[sessionId]
    await transport.handleRequest(req, res)
    // await this.streamUsersData(sessionId)
    return
  }

  async handlePostRequest(req: Request, res: Response) {
    const sessionId = req.headers[SESSION_ID_HEADER_NAME] as string | undefined

    console.log('==========POST request received========== > Body: ', {
      body: req.body,
    })

    let transport: StreamableHTTPServerTransport

    try {
      // reuse existing transport
      if (sessionId && this.httpTransports[sessionId]) {
        transport = this.httpTransports[sessionId]
        await transport.handleRequest(req, res, req.body)
        return
      }

      // create new transport
      if (!sessionId && this.isInitializeRequest(req.body)) {
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => randomUUID(),
          // for stateless mode:
          // sessionIdGenerator: () => '',
        })

        await this.server.connect(transport)
        await transport.handleRequest(req, res, req.body)

        // session ID will only be available (if in not Stateless-Mode)
        // after handling the first request
        const sessionId = transport.sessionId
        if (sessionId) {
          this.httpTransports[sessionId] = transport
        }

        return
      }

      res
        .status(400)
        .json(
          this.createErrorResponse(
            'Bad Request: invalid session ID or method.',
          ),
        )
      return
    } catch (error) {
      console.error('Error handling MCP request:', error)
      res.status(500).json(this.createErrorResponse('Internal server error.'))
      return
    }
  }

  async cleanup() {
    await this.server.close()
  }

  private async sendHttpNotification(
    transport: StreamableHTTPServerTransport,
    notification: Notification,
  ) {
    const rpcNotificaiton: JSONRPCNotification = {
      ...notification,
      jsonrpc: JSON_RPC,
    }
    await transport.send(rpcNotificaiton)
  }

  // Example streaming Data
  private async streamUsersData(sessionId: string, config: StreamingConfig) {
    const transport = this.httpTransports[sessionId]
    if (!transport) {
      throw new Error(`No HTTP transport found for session ${sessionId}`)
    }

    try {
      const method = 'notifications/message'
      const { totalItems, batchSize, intervalMs, data = [] } = config
      console.log('🚀 ~ MCPStreamHTTP ~ streamUsersData ~ config:', config)

      let currentIndex = 0

      const interval = setInterval(async () => {
        try {
          // Get next batch of 2 items
          const batch = data.slice(currentIndex, currentIndex + batchSize)

          if (batch.length === 0) {
            // All items sent, complete streaming
            clearInterval(interval)

            const completeMessage: LoggingMessageNotification = {
              method,
              params: {
                level: 'info',
                data: `All items streamed successfully! Total: ${totalItems} items in ${Math.ceil(
                  totalItems / batchSize,
                )} batches of ${batchSize}`,
              },
            }
            await this.sendHttpNotification(transport, completeMessage)

            return
          }

          // Send current batch
          const batchNumber = Math.floor(currentIndex / batchSize) + 1
          const message: LoggingMessageNotification = {
            method,
            params: {
              level: 'info',
              data: JSON.stringify({
                batch: batchNumber,
                items: batch,
                remaining: data.length - currentIndex - batch.length,
              }),
            },
          }

          await this.sendHttpNotification(transport, message)

          console.log(`Sent batch ${batchNumber}:`, batch)

          currentIndex += batchSize
        } catch (error) {
          console.error('Error sending batch:', error)
          clearInterval(interval)
        }
      }, intervalMs)
    } catch (error) {
      console.error('Error in stream setup:', error)
    }
  }

  private createErrorResponse(message: string): JSONRPCError {
    return {
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: message,
      },
      id: randomUUID(),
    }
  }

  private isInitializeRequest(body: any): boolean {
    const isInitial = (data: any) => {
      const result = InitializeRequestSchema.safeParse(data)
      return result.success
    }
    if (Array.isArray(body)) {
      return body.some((request) => isInitial(request))
    }
    return isInitial(body)
  }
}

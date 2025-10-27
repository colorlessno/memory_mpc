#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { MemoryStore } from "./memory-store.js";

const SERVER_NAME = "memory-mcp-server";
const SERVER_VERSION = "1.0.0";

class MemoryMCPServer {
  private server: Server;
  private memoryStore: MemoryStore;

  constructor() {
    this.server = new Server(
      {
        name: SERVER_NAME,
        version: SERVER_VERSION,
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      }
    );

    this.memoryStore = new MemoryStore();
    this.setupHandlers();
    this.setupErrorHandling();
  }

  private setupErrorHandling(): void {
    this.server.onerror = (error) => {
      console.error("[MCP Error]", error);
    };

    process.on("SIGINT", async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  private setupHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: "store_memory",
          description: "Store a memory with a key and value. Memories persist across sessions.",
          inputSchema: {
            type: "object",
            properties: {
              key: {
                type: "string",
                description: "Unique identifier for the memory",
              },
              value: {
                type: "string",
                description: "Content to store",
              },
              metadata: {
                type: "object",
                description: "Optional metadata (tags, category, etc.)",
                properties: {
                  tags: {
                    type: "array",
                    items: { type: "string" },
                  },
                  category: {
                    type: "string",
                  },
                },
              },
            },
            required: ["key", "value"],
          },
        },
        {
          name: "retrieve_memory",
          description: "Retrieve a stored memory by its key",
          inputSchema: {
            type: "object",
            properties: {
              key: {
                type: "string",
                description: "Key of the memory to retrieve",
              },
            },
            required: ["key"],
          },
        },
        {
          name: "delete_memory",
          description: "Delete a stored memory by its key",
          inputSchema: {
            type: "object",
            properties: {
              key: {
                type: "string",
                description: "Key of the memory to delete",
              },
            },
            required: ["key"],
          },
        },
        {
          name: "list_memories",
          description: "List all stored memory keys with optional filtering",
          inputSchema: {
            type: "object",
            properties: {
              category: {
                type: "string",
                description: "Filter by category",
              },
              tag: {
                type: "string",
                description: "Filter by tag",
              },
            },
          },
        },
        {
          name: "search_memories",
          description: "Search memories by content or metadata",
          inputSchema: {
            type: "object",
            properties: {
              query: {
                type: "string",
                description: "Search query",
              },
            },
            required: ["query"],
          },
        },
        {
          name: "clear_all_memories",
          description: "Delete all stored memories (use with caution)",
          inputSchema: {
            type: "object",
            properties: {
              confirm: {
                type: "boolean",
                description: "Must be true to confirm deletion",
              },
            },
            required: ["confirm"],
          },
        },
      ],
    }));

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case "store_memory": {
            const { key, value, metadata } = args as {
              key: string;
              value: string;
              metadata?: any;
            };
            await this.memoryStore.store(key, value, metadata);
            return {
              content: [
                {
                  type: "text",
                  text: `Successfully stored memory with key: ${key}`,
                },
              ],
            };
          }

          case "retrieve_memory": {
            const { key } = args as { key: string };
            const memory = await this.memoryStore.retrieve(key);
            if (!memory) {
              return {
                content: [
                  {
                    type: "text",
                    text: `No memory found with key: ${key}`,
                  },
                ],
              };
            }
            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(memory, null, 2),
                },
              ],
            };
          }

          case "delete_memory": {
            const { key } = args as { key: string };
            const deleted = await this.memoryStore.delete(key);
            return {
              content: [
                {
                  type: "text",
                  text: deleted
                    ? `Successfully deleted memory with key: ${key}`
                    : `No memory found with key: ${key}`,
                },
              ],
            };
          }

          case "list_memories": {
            const { category, tag } = args as {
              category?: string;
              tag?: string;
            };
            const memories = await this.memoryStore.list(category, tag);
            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(memories, null, 2),
                },
              ],
            };
          }

          case "search_memories": {
            const { query } = args as { query: string };
            const results = await this.memoryStore.search(query);
            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(results, null, 2),
                },
              ],
            };
          }

          case "clear_all_memories": {
            const { confirm } = args as { confirm: boolean };
            if (!confirm) {
              return {
                content: [
                  {
                    type: "text",
                    text: "Deletion not confirmed. Set confirm to true to proceed.",
                  },
                ],
              };
            }
            await this.memoryStore.clear();
            return {
              content: [
                {
                  type: "text",
                  text: "All memories have been cleared.",
                },
              ],
            };
          }

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: `Error: ${errorMessage}`,
            },
          ],
          isError: true,
        };
      }
    });

    // List resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [
        {
          uri: "memory://all",
          name: "All Memories",
          description: "Access to all stored memories",
          mimeType: "application/json",
        },
      ],
    }));

    // Read resource
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;

      if (uri === "memory://all") {
        const memories = await this.memoryStore.list();
        return {
          contents: [
            {
              uri,
              mimeType: "application/json",
              text: JSON.stringify(memories, null, 2),
            },
          ],
        };
      }

      throw new Error(`Unknown resource: ${uri}`);
    });
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("Memory MCP Server running on stdio");
  }
}

const server = new MemoryMCPServer();
server.run().catch(console.error);

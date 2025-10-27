#!/usr/bin/env node

// MCPサーバーSDKからの必要なインポート
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { MemoryStore } from "./memory-store.js";

// サーバーの定数定義
const SERVER_NAME = "memory-mcp-server";
const SERVER_VERSION = "1.0.0";

/**
 * Memory MCP Server クラス
 * 永続的なメモリストレージと取得を提供するModel Context Protocolサーバー
 */
class MemoryMCPServer {
  private server: Server;
  private memoryStore: MemoryStore;

  /**
   * コンストラクタ
   * サーバーとメモリストアを初期化し、ハンドラーとエラー処理をセットアップ
   */
  constructor() {
    // MCPサーバーのインスタンスを作成
    this.server = new Server(
      {
        name: SERVER_NAME,
        version: SERVER_VERSION,
      },
      {
        capabilities: {
          tools: {},      // ツール機能を提供
          resources: {},  // リソース機能を提供
        },
      }
    );

    // メモリストアのインスタンスを作成
    this.memoryStore = new MemoryStore();
    this.setupHandlers();
    this.setupErrorHandling();
  }

  /**
   * エラーハンドリングをセットアップ
   * サーバーエラーとシグナル処理を設定
   */
  private setupErrorHandling(): void {
    // サーバーエラーをコンソールに出力
    this.server.onerror = (error) => {
      console.error("[MCP Error]", error);
    };

    // Ctrl+C（SIGINT）でのグレースフルシャットダウンを設定
    process.on("SIGINT", async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  /**
   * リクエストハンドラーをセットアップ
   * ツール、リソースの各種ハンドラーを登録
   */
  private setupHandlers(): void {
    // 利用可能なツールのリストを返すハンドラー
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        // メモリ保存ツール
        {
          name: "store_memory",
          description: "Store a memory with a key and value. Memories persist across sessions.",
          inputSchema: {
            type: "object",
            properties: {
              key: {
                type: "string",
                description: "Unique identifier for the memory", // メモリの一意な識別子
              },
              value: {
                type: "string",
                description: "Content to store", // 保存するコンテンツ
              },
              metadata: {
                type: "object",
                description: "Optional metadata (tags, category, etc.)", // オプションのメタデータ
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
        // メモリ取得ツール
        {
          name: "retrieve_memory",
          description: "Retrieve a stored memory by its key",
          inputSchema: {
            type: "object",
            properties: {
              key: {
                type: "string",
                description: "Key of the memory to retrieve", // 取得するメモリのキー
              },
            },
            required: ["key"],
          },
        },
        // メモリ削除ツール
        {
          name: "delete_memory",
          description: "Delete a stored memory by its key",
          inputSchema: {
            type: "object",
            properties: {
              key: {
                type: "string",
                description: "Key of the memory to delete", // 削除するメモリのキー
              },
            },
            required: ["key"],
          },
        },
        // メモリ一覧ツール
        {
          name: "list_memories",
          description: "List all stored memory keys with optional filtering",
          inputSchema: {
            type: "object",
            properties: {
              category: {
                type: "string",
                description: "Filter by category", // カテゴリでフィルタ
              },
              tag: {
                type: "string",
                description: "Filter by tag", // タグでフィルタ
              },
            },
          },
        },
        // メモリ検索ツール
        {
          name: "search_memories",
          description: "Search memories by content or metadata",
          inputSchema: {
            type: "object",
            properties: {
              query: {
                type: "string",
                description: "Search query", // 検索クエリ
              },
            },
            required: ["query"],
          },
        },
        // 全メモリ削除ツール
        {
          name: "clear_all_memories",
          description: "Delete all stored memories (use with caution)",
          inputSchema: {
            type: "object",
            properties: {
              confirm: {
                type: "boolean",
                description: "Must be true to confirm deletion", // 削除を確認するためにtrueが必要
              },
            },
            required: ["confirm"],
          },
        },
      ],
    }));

    // ツール呼び出しを処理するハンドラー
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          // メモリを保存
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

          // メモリを取得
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

          // メモリを削除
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

          // メモリ一覧を取得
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

          // メモリを検索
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

          // 全メモリを削除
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
        // エラーハンドリング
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

    // リソース一覧を返すハンドラー
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [
        {
          uri: "memory://all",
          name: "All Memories",
          description: "Access to all stored memories", // 全ての保存済みメモリへのアクセス
          mimeType: "application/json",
        },
      ],
    }));

    // リソース読み込みハンドラー
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;

      // 全メモリリソースの場合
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

  /**
   * サーバーを起動
   * 標準入出力を使用してMCPサーバーを起動
   */
  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("Memory MCP Server running on stdio");
  }
}

// サーバーインスタンスを作成して起動
const server = new MemoryMCPServer();
server.run().catch(console.error);

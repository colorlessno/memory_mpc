# Memory MCP Server

A Model Context Protocol (MCP) server that provides persistent memory storage and retrieval capabilities for AI assistants. This server allows AI models to store, retrieve, search, and manage memories across sessions.

## Features

- **Persistent Storage**: Store memories that persist across sessions
- **Metadata Support**: Add tags, categories, and custom metadata to memories
- **Search Capabilities**: Search through memories by content or metadata
- **Filtering**: Filter memories by category or tags
- **Resource Access**: Access all memories as MCP resources
- **File-based Storage**: Simple JSON file storage for easy backup and inspection

## Installation

```bash
npm install
npm run build
```

## Usage

### Running the Server

```bash
npm start
```

Or for development with auto-rebuild:

```bash
npm run watch
```

### Configuration with Claude Desktop

Add this configuration to your Claude Desktop config file:

**MacOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "memory": {
      "command": "node",
      "args": ["/absolute/path/to/memory-mcp-server/dist/index.js"]
    }
  }
}
```

## Available Tools

### store_memory

Store a memory with a key and value.

```typescript
{
  "key": "user_preference_theme",
  "value": "dark mode",
  "metadata": {
    "category": "preferences",
    "tags": ["ui", "settings"]
  }
}
```

### retrieve_memory

Retrieve a stored memory by its key.

```typescript
{
  "key": "user_preference_theme"
}
```

### delete_memory

Delete a stored memory by its key.

```typescript
{
  "key": "user_preference_theme"
}
```

### list_memories

List all stored memories with optional filtering.

```typescript
{
  "category": "preferences",  // optional
  "tag": "ui"                  // optional
}
```

### search_memories

Search memories by content or metadata.

```typescript
{
  "query": "theme"
}
```

### clear_all_memories

Delete all stored memories (use with caution).

```typescript
{
  "confirm": true
}
```

## Memory Structure

Each memory has the following structure:

```typescript
{
  "key": "unique_identifier",
  "value": "memory content",
  "metadata": {
    "tags": ["tag1", "tag2"],
    "category": "category_name",
    // ... any custom fields
  },
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

## Storage

Memories are stored as JSON files in the `memory-data/` directory. Each memory is stored in a separate file named `{sanitized_key}.json`.

## Example Usage

### Storing User Preferences

```typescript
// Store a preference
store_memory({
  key: "color_scheme",
  value: "dark",
  metadata: {
    category: "preferences",
    tags: ["ui", "theme"]
  }
})

// Retrieve it later
retrieve_memory({ key: "color_scheme" })
```

### Storing Conversation Context

```typescript
// Store important context
store_memory({
  key: "project_tech_stack",
  value: "React, TypeScript, Node.js, PostgreSQL",
  metadata: {
    category: "project_info",
    tags: ["technical", "architecture"]
  }
})

// Search for technical information
search_memories({ query: "technical" })
```

### Organizing Memories

```typescript
// List all preferences
list_memories({ category: "preferences" })

// List all UI-related memories
list_memories({ tag: "ui" })
```

## Development

### Project Structure

```
memory-mcp-server/
├── src/
│   ├── index.ts          # Main server implementation
│   └── memory-store.ts   # Memory storage logic
├── dist/                 # Compiled JavaScript (generated)
├── memory-data/          # Stored memories (generated)
├── package.json
├── tsconfig.json
└── README.md
```

### Building

```bash
npm run build
```

### Development Mode

```bash
npm run dev
```

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

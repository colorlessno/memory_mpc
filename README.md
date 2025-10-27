# メモリー MCP サーバー

AI アシスタント向けに、永続的なメモリの保存・取得機能を提供する Model Context Protocol (MCP) サーバーです。  
このサーバーにより、AI モデルはセッションをまたいでメモリを保存・取得・検索・管理できます。

## 特長

- **永続ストレージ**：セッションを越えて保持されるメモリを保存
- **メタデータ対応**：メモリにタグ・カテゴリ・カスタムメタデータを付与
- **検索機能**：内容やメタデータでメモリを検索
- **フィルタリング**：カテゴリやタグでメモリを絞り込み
- **リソースアクセス**：すべてのメモリを MCP リソースとして参照可能
- **ファイルベース保存**：バックアップや目視確認が容易なシンプルな JSON ファイル保存

## インストール

```bash
npm install
npm run build
```

## 使い方

### サーバーの起動

```bash
npm start
```

自動ビルド付きの開発用:

```bash
npm run watch
```

### Claude Desktop での設定

Claude Desktop の設定ファイルに以下を追加します。

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`  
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

## 利用可能なツール

### store_memory

キーと値でメモリを保存します。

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

キーを指定して保存済みメモリを取得します。

```typescript
{
  "key": "user_preference_theme"
}
```

### delete_memory

キーを指定して保存済みメモリを削除します。

```typescript
{
  "key": "user_preference_theme"
}
```

### list_memories

保存済みメモリを一覧表示します（フィルターは任意）。

```typescript
{
  "category": "preferences",  // 任意
  "tag": "ui"                  // 任意
}
```

### search_memories

内容またはメタデータでメモリを検索します。

```typescript
{
  "query": "theme"
}
```

### clear_all_memories

すべてのメモリを削除します（使用は慎重に）。

```typescript
{
  "confirm": true
}
```

## メモリ構造

各メモリは次の構造を持ちます。

```typescript
{
  "key": "unique_identifier",
  "value": "memory content",
  "metadata": {
    "tags": ["tag1", "tag2"],
    "category": "category_name",
    // ... 任意のカスタムフィールド
  },
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

## ストレージ

メモリは `memory-data/` ディレクトリ内の JSON ファイルとして保存されます。  
各メモリは `{sanitized_key}.json` という個別ファイルに保存されます。

## 使用例

### ユーザー設定の保存

```typescript
// 設定を保存
store_memory({
  key: "color_scheme",
  value: "dark",
  metadata: {
    category: "preferences",
    tags: ["ui", "theme"]
  }
})

// 後で取得
retrieve_memory({ key: "color_scheme" })
```

### 会話コンテキストの保存

```typescript
// 重要なコンテキストを保存
store_memory({
  key: "project_tech_stack",
  value: "React, TypeScript, Node.js, PostgreSQL",
  metadata: {
    category: "project_info",
    tags: ["technical", "architecture"]
  }
})

// 技術情報を検索
search_memories({ query: "technical" })
```

### メモリの整理

```typescript
// preferences カテゴリの一覧
list_memories({ category: "preferences" })

// UI 関連のメモリ一覧
list_memories({ tag: "ui" })
```

## 開発

### プロジェクト構成

```
memory-mcp-server/
├── src/
│   ├── index.ts          # サーバー本体
│   └── memory-store.ts   # メモリ保存ロジック
├── dist/                 # コンパイル済み JavaScript（自動生成）
├── memory-data/          # 保存データ（自動生成）
├── package.json
├── tsconfig.json
└── README.md
```

### ビルド

```bash
npm run build
```

### 開発モード

```bash
npm run dev
```

## ライセンス

MIT

## コントリビュート

歓迎します！Pull Request を送ってください。

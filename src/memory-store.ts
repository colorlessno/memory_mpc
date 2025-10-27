// ファイルシステム操作とパス処理のためのインポート
import * as fs from "fs/promises";
import * as path from "path";
import { fileURLToPath } from "url";

// ES Modules環境での__filename, __dirnameの取得
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Memoryインターフェース
 * 保存されるメモリの構造を定義
 */
export interface Memory {
  key: string;           // メモリの一意な識別子
  value: string;         // メモリの内容
  metadata?: {           // オプションのメタデータ
    tags?: string[];     // タグのリスト
    category?: string;   // カテゴリ
    [key: string]: any;  // その他の任意のメタデータ
  };
  createdAt: string;     // 作成日時（ISO8601形式）
  updatedAt: string;     // 更新日時（ISO8601形式）
}

/**
 * MemoryStoreクラス
 * メモリの保存、取得、検索などを管理するクラス
 * ファイルシステムに永続化される
 */
export class MemoryStore {
  private storageDir: string;              // メモリを保存するディレクトリパス
  private memories: Map<string, Memory>;   // メモリをメモリ上にキャッシュするMap

  /**
   * コンストラクタ
   * @param storageDir - メモリを保存するディレクトリ（省略時は"memory-data"）
   */
  constructor(storageDir?: string) {
    this.storageDir = storageDir || path.join(process.cwd(), "memory-data");
    this.memories = new Map();
  }

  /**
   * 初期化処理
   * ストレージディレクトリを作成し、既存のメモリを読み込む
   */
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.storageDir, { recursive: true });
      await this.loadFromDisk();
    } catch (error) {
      console.error("Failed to initialize memory store:", error);
    }
  }

  /**
   * ディスクからメモリを読み込む（プライベートメソッド）
   * ストレージディレクトリ内の全JSONファイルを読み込んでMapに格納
   */
  private async loadFromDisk(): Promise<void> {
    try {
      const files = await fs.readdir(this.storageDir);
      for (const file of files) {
        if (file.endsWith(".json")) {
          const filePath = path.join(this.storageDir, file);
          const content = await fs.readFile(filePath, "utf-8");
          const memory: Memory = JSON.parse(content);
          this.memories.set(memory.key, memory);
        }
      }
    } catch (error) {
      // ディレクトリがまだ存在しない場合でも問題なし
    }
  }

  /**
   * メモリをディスクに保存（プライベートメソッド）
   * @param memory - 保存するメモリオブジェクト
   */
  private async saveToDisk(memory: Memory): Promise<void> {
    await fs.mkdir(this.storageDir, { recursive: true });
    const fileName = this.sanitizeKey(memory.key) + ".json";
    const filePath = path.join(this.storageDir, fileName);
    await fs.writeFile(filePath, JSON.stringify(memory, null, 2), "utf-8");
  }

  /**
   * ディスクからメモリを削除（プライベートメソッド）
   * @param key - 削除するメモリのキー
   */
  private async deleteFromDisk(key: string): Promise<void> {
    const fileName = this.sanitizeKey(key) + ".json";
    const filePath = path.join(this.storageDir, fileName);
    try {
      await fs.unlink(filePath);
    } catch (error) {
      // ファイルが存在しない場合でも問題なし
    }
  }

  /**
   * キーをサニタイズ（プライベートメソッド）
   * ファイル名として安全でない文字をアンダースコアに置換
   * @param key - サニタイズするキー
   * @returns サニタイズされたキー
   */
  private sanitizeKey(key: string): string {
    // ファイル名として安全でない文字を置換
    return key.replace(/[^a-zA-Z0-9_-]/g, "_");
  }

  /**
   * メモリを保存
   * 既存のキーの場合は更新、新規の場合は作成
   * @param key - メモリのキー
   * @param value - メモリの値
   * @param metadata - オプションのメタデータ
   * @returns 保存されたメモリオブジェクト
   */
  async store(key: string, value: string, metadata?: any): Promise<Memory> {
    const now = new Date().toISOString();
    const existingMemory = this.memories.get(key);

    const memory: Memory = {
      key,
      value,
      metadata,
      createdAt: existingMemory?.createdAt || now, // 既存の場合は作成日時を保持
      updatedAt: now,                               // 更新日時は現在時刻
    };

    this.memories.set(key, memory);
    await this.saveToDisk(memory);

    return memory;
  }

  /**
   * メモリを取得
   * @param key - 取得するメモリのキー
   * @returns メモリオブジェクト、存在しない場合はnull
   */
  async retrieve(key: string): Promise<Memory | null> {
    return this.memories.get(key) || null;
  }

  /**
   * メモリを削除
   * @param key - 削除するメモリのキー
   * @returns 削除が成功した場合true、キーが存在しなかった場合false
   */
  async delete(key: string): Promise<boolean> {
    const existed = this.memories.has(key);
    this.memories.delete(key);
    await this.deleteFromDisk(key);
    return existed;
  }

  /**
   * メモリ一覧を取得
   * オプションでカテゴリやタグによるフィルタリングが可能
   * @param category - フィルタするカテゴリ（オプション）
   * @param tag - フィルタするタグ（オプション）
   * @returns メモリの配列
   */
  async list(category?: string, tag?: string): Promise<Memory[]> {
    let memories = Array.from(this.memories.values());

    // カテゴリでフィルタ
    if (category) {
      memories = memories.filter(
        (m) => m.metadata?.category === category
      );
    }

    // タグでフィルタ
    if (tag) {
      memories = memories.filter(
        (m) => m.metadata?.tags?.includes(tag)
      );
    }

    return memories;
  }

  /**
   * メモリを検索
   * キー、値、カテゴリ、タグから検索クエリに一致するものを返す
   * @param query - 検索クエリ
   * @returns 一致したメモリの配列
   */
  async search(query: string): Promise<Memory[]> {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.memories.values()).filter((memory) => {
      // 値に一致するか
      const valueMatch = memory.value.toLowerCase().includes(lowerQuery);
      // キーに一致するか
      const keyMatch = memory.key.toLowerCase().includes(lowerQuery);
      // カテゴリに一致するか
      const categoryMatch = memory.metadata?.category?.toLowerCase().includes(lowerQuery);
      // タグのいずれかに一致するか
      const tagsMatch = memory.metadata?.tags?.some((tag: string) =>
        tag.toLowerCase().includes(lowerQuery)
      );

      return valueMatch || keyMatch || categoryMatch || tagsMatch;
    });
  }

  /**
   * 全メモリを削除
   * メモリ上とディスク上の全メモリを削除
   */
  async clear(): Promise<void> {
    // 全ファイルを削除
    for (const key of this.memories.keys()) {
      await this.deleteFromDisk(key);
    }
    this.memories.clear();
  }

  /**
   * メモリの統計情報を取得
   * @returns 総メモリ数、カテゴリ一覧、タグ一覧
   */
  async getStats(): Promise<{
    totalMemories: number;
    categories: string[];
    tags: string[];
  }> {
    const memories = Array.from(this.memories.values());
    const categories = new Set<string>();
    const tags = new Set<string>();

    // 全メモリからカテゴリとタグを収集
    memories.forEach((memory) => {
      if (memory.metadata?.category) {
        categories.add(memory.metadata.category);
      }
      if (memory.metadata?.tags) {
        memory.metadata.tags.forEach((tag: string) => tags.add(tag));
      }
    });

    return {
      totalMemories: memories.length,
      categories: Array.from(categories),
      tags: Array.from(tags),
    };
  }
}

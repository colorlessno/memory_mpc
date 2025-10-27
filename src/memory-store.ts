import * as fs from "fs/promises";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface Memory {
  key: string;
  value: string;
  metadata?: {
    tags?: string[];
    category?: string;
    [key: string]: any;
  };
  createdAt: string;
  updatedAt: string;
}

export class MemoryStore {
  private storageDir: string;
  private memories: Map<string, Memory>;

  constructor(storageDir?: string) {
    this.storageDir = storageDir || path.join(process.cwd(), "memory-data");
    this.memories = new Map();
  }

  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.storageDir, { recursive: true });
      await this.loadFromDisk();
    } catch (error) {
      console.error("Failed to initialize memory store:", error);
    }
  }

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
      // Directory might not exist yet, that's okay
    }
  }

  private async saveToDisk(memory: Memory): Promise<void> {
    await fs.mkdir(this.storageDir, { recursive: true });
    const fileName = this.sanitizeKey(memory.key) + ".json";
    const filePath = path.join(this.storageDir, fileName);
    await fs.writeFile(filePath, JSON.stringify(memory, null, 2), "utf-8");
  }

  private async deleteFromDisk(key: string): Promise<void> {
    const fileName = this.sanitizeKey(key) + ".json";
    const filePath = path.join(this.storageDir, fileName);
    try {
      await fs.unlink(filePath);
    } catch (error) {
      // File might not exist, that's okay
    }
  }

  private sanitizeKey(key: string): string {
    // Replace characters that are not safe for filenames
    return key.replace(/[^a-zA-Z0-9_-]/g, "_");
  }

  async store(key: string, value: string, metadata?: any): Promise<Memory> {
    const now = new Date().toISOString();
    const existingMemory = this.memories.get(key);

    const memory: Memory = {
      key,
      value,
      metadata,
      createdAt: existingMemory?.createdAt || now,
      updatedAt: now,
    };

    this.memories.set(key, memory);
    await this.saveToDisk(memory);

    return memory;
  }

  async retrieve(key: string): Promise<Memory | null> {
    return this.memories.get(key) || null;
  }

  async delete(key: string): Promise<boolean> {
    const existed = this.memories.has(key);
    this.memories.delete(key);
    await this.deleteFromDisk(key);
    return existed;
  }

  async list(category?: string, tag?: string): Promise<Memory[]> {
    let memories = Array.from(this.memories.values());

    if (category) {
      memories = memories.filter(
        (m) => m.metadata?.category === category
      );
    }

    if (tag) {
      memories = memories.filter(
        (m) => m.metadata?.tags?.includes(tag)
      );
    }

    return memories;
  }

  async search(query: string): Promise<Memory[]> {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.memories.values()).filter((memory) => {
      const valueMatch = memory.value.toLowerCase().includes(lowerQuery);
      const keyMatch = memory.key.toLowerCase().includes(lowerQuery);
      const categoryMatch = memory.metadata?.category?.toLowerCase().includes(lowerQuery);
      const tagsMatch = memory.metadata?.tags?.some((tag: string) =>
        tag.toLowerCase().includes(lowerQuery)
      );

      return valueMatch || keyMatch || categoryMatch || tagsMatch;
    });
  }

  async clear(): Promise<void> {
    // Delete all files
    for (const key of this.memories.keys()) {
      await this.deleteFromDisk(key);
    }
    this.memories.clear();
  }

  async getStats(): Promise<{
    totalMemories: number;
    categories: string[];
    tags: string[];
  }> {
    const memories = Array.from(this.memories.values());
    const categories = new Set<string>();
    const tags = new Set<string>();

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

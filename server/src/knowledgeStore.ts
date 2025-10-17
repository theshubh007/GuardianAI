import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface PolicyDocument {
  id: string;
  title: string;
  source_url: string;
  text: string;
  last_crawled: string;
}

export interface SearchResult {
  source_url: string;
  title: string;
  text: string;
  excerpt?: string;
}

class KnowledgeStore {
  private documents: Map<string, PolicyDocument> = new Map();
  private kbPath: string;

  constructor() {
    this.kbPath = path.join(__dirname, '..', '..', 'data', 'kb');
  }

  async load(): Promise<void> {
    try {
      const files = await fs.readdir(this.kbPath);
      const jsonFiles = files.filter(f => f.endsWith('.json'));

      for (const file of jsonFiles) {
        const filePath = path.join(this.kbPath, file);
        const data = await fs.readFile(filePath, 'utf-8');
        const doc: PolicyDocument = JSON.parse(data);
        this.documents.set(doc.id, doc);
      }

      console.log(`[KnowledgeStore] Loaded ${this.documents.size} policy documents`);
    } catch (error) {
      console.error('[KnowledgeStore] Error loading documents:', error);
      throw error;
    }
  }

  search(query: string): SearchResult[] {
    const results: SearchResult[] = [];
    const queryLower = query.toLowerCase();

    for (const doc of this.documents.values()) {
      const titleMatch = doc.title.toLowerCase().includes(queryLower);
      const textMatch = doc.text.toLowerCase().includes(queryLower);

      if (titleMatch || textMatch) {
        // Find excerpt around the match
        let excerpt = '';
        if (textMatch) {
          const textLower = doc.text.toLowerCase();
          const matchIndex = textLower.indexOf(queryLower);
          const start = Math.max(0, matchIndex - 100);
          const end = Math.min(doc.text.length, matchIndex + 200);
          excerpt = '...' + doc.text.substring(start, end) + '...';
        }

        results.push({
          source_url: doc.source_url,
          title: doc.title,
          text: doc.text,
          excerpt: excerpt || undefined
        });
      }
    }

    return results;
  }

  async upsert(doc: PolicyDocument): Promise<void> {
    this.documents.set(doc.id, doc);

    // Write to file
    const filePath = path.join(this.kbPath, `${doc.id}.json`);
    await fs.writeFile(filePath, JSON.stringify(doc, null, 2), 'utf-8');

    console.log(`[KnowledgeStore] Upserted document: ${doc.id}`);
  }

  getAll(): PolicyDocument[] {
    return Array.from(this.documents.values());
  }
}

export const knowledgeStore = new KnowledgeStore();

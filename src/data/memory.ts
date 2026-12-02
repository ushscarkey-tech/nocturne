import type { NocturneData } from "@/core/types";
import type { Repository } from "./repository";

/**
 * Used when the browser refuses storage (Safari "Block all cookies", site
 * data blocked, some in-app webviews). Nocturne still works for this visit;
 * a banner says nothing is kept once the tab closes.
 */
export class MemoryRepository implements Repository {
  readonly kind = "memory" as const;
  private data: NocturneData | null = null;

  async load(): Promise<NocturneData | null> {
    return this.data;
  }

  async save(next: NocturneData): Promise<void> {
    this.data = next;
  }

  async replaceAll(next: NocturneData): Promise<void> {
    this.data = next;
  }
}

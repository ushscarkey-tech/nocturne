import { normalizeData, type NocturneData } from "@/core/types";

/**
 * Keeps tabs signed in to the same account in step. Cloud backends don't push
 * changes, so each tab announces what it saved and the others adopt it
 * (local storage has the `storage` event for this instead).
 */
export class TabChannel {
  private channel: BroadcastChannel | null = null;

  constructor(private readonly name: string) {}

  private open(): BroadcastChannel | null {
    if (!this.channel && typeof BroadcastChannel !== "undefined") this.channel = new BroadcastChannel(this.name);
    return this.channel;
  }

  post(data: NocturneData) {
    try {
      this.open()?.postMessage(data);
    } catch {
      /* not cloneable or channel closed: other tabs catch up on their next load */
    }
  }

  watch(listener: (data: NocturneData | null) => void): () => void {
    const channel = this.open();
    if (!channel) return () => {};
    const onMessage = (e: MessageEvent) => {
      if (e.data && typeof e.data === "object" && (e.data as NocturneData).profile) listener(normalizeData(e.data as NocturneData));
    };
    channel.addEventListener("message", onMessage);
    return () => channel.removeEventListener("message", onMessage);
  }
}

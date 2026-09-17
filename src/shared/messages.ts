// Wire-contract envelope for popup <-> background <-> content messaging.
// See ARCHITECTURE.md §2 — this file is the single source of truth for
// message `type`s; add new ones here, don't invent shapes locally.
// No message types defined yet — real ones land with Phase 1 features.

export interface FilloraMessage<T = unknown> {
  type: string;
  payload: T;
  source: "popup" | "background" | "content";
}

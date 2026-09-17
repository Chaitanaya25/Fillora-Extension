import type { FilloraMessage, MessageType } from "../shared/messages";

export function sendToBackground<TPayload, TResponsePayload>(
  type: MessageType,
  payload: TPayload,
): Promise<TResponsePayload> {
  const message: FilloraMessage<TPayload> = { type, payload, source: "popup" };
  return chrome.runtime.sendMessage(message).then((response: FilloraMessage<TResponsePayload>) => response.payload);
}

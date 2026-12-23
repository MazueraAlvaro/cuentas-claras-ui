// The API also sends the chat id. It is left out on purpose: no screen shows it.
export interface UserChannel {
  id: number;
  channel: "TELEGRAM" | "WHATSAPP" | "SMS";
}

export interface LinkToken {
  code: string;
  link: string;
  expiresAt: string;
  // Time to live when the API answered. The countdown uses this and not
  // expiresAt, which would be compared against a device clock that may be off.
  expiresInSeconds: number;
}

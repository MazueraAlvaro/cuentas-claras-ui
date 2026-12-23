// The API also sends the chat id. It is left out on purpose: no screen shows it.
export interface UserChannel {
  id: number;
  channel: "TELEGRAM" | "WHATSAPP" | "SMS";
}

export interface LinkToken {
  code: string;
  link: string;
  expiresAt: string;
}

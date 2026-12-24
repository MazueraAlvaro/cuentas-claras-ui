import { Transaction } from "./transactions.interface";

export interface CreditCard {
  id: number;
  name: string;
  bank: string;
  franchise: string;
  lastDigits: string;
  limit: number;
  closingDay: number;
  isAccount: boolean;
  archivedAt: string | null;
  transactions?: Transaction[];
  totalAmount?: number;
}

export interface CreditCardResponse {
  data: CreditCard[];
  total: number;
}

export interface CreateCreditCardDTO {
  name: string;
  bank: string;
  franchise: string;
  lastDigits: string;
  limit: number;
  closingDay: number;
  isAccount?: boolean;
}

export type UpdateCreditCardDTO = Partial<CreateCreditCardDTO> & {
  archived?: boolean;
};

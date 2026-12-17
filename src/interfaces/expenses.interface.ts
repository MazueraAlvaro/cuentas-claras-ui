import { MonthExpense } from "./months.interface";
import { Frequency } from "./frequency.enum";

export interface ExpenseType {
  id: number;
  name: string;
  description: string;
}

export interface Expense {
  id: number;
  name: string;
  description: string;
  amount: number;
  isRecurring: boolean;
  dueDay: number;
  startAt: string;
  endAt: string;
  expenseType: ExpenseType;
  monthExpenses?: MonthExpense[];
  // Budget fields. frequency and anchorMonth drive which months the expense is
  // projected into; creditCardId says which card it is charged to, and
  // paymentForCreditCardId says it IS the payment of that card. Those last two
  // are opposites and must not be confused.
  frequency?: Frequency | null;
  anchorMonth?: number | null;
  projectable?: boolean;
  creditCardId?: number | null;
  paymentForCreditCardId?: number | null;
}

// Form values, not API values. Every select holds "" while unset, so the
// budget fields are narrowed here instead of reusing Expense's nullable types.
// UpsertExpense converts "" back to null and the ids back to numbers before
// sending, because the API's ValidationPipe does not transform types.
export interface ExpenseInitialValues
  extends Omit<
    Expense,
    | "id"
    | "expenseType"
    | "frequency"
    | "anchorMonth"
    | "creditCardId"
    | "paymentForCreditCardId"
    | "projectable"
  > {
  expenseType: number;
  frequency: Frequency | "";
  anchorMonth: number | "";
  projectable: boolean;
  creditCardId: number | "";
  paymentForCreditCardId: number | "";
}

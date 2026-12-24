import { Frequency } from "./frequency.enum";

export interface IncomeType {
  id: number;
  name: string;
  description: string;
}

export interface Income {
  id: number;
  name: string;
  description: string;
  amount: number;
  isRecurring: boolean;
  startAt: string;
  endAt: string;
  incomeType: IncomeType;
  // Budget fields, the same ones Expense carries. frequency and anchorMonth
  // decide which months the income is projected into. The API's occursInMonth
  // ignores isRecurring and reads only these, so an income saved without a
  // frequency takes the server default (MONTHLY) and repeats forever.
  frequency?: Frequency | null;
  anchorMonth?: number | null;
  projectable?: boolean;
}

// Form values, not API values. Every select holds "" while unset, so the
// budget fields are narrowed here instead of reusing Income's nullable types.
// UpsertIncome converts "" back to null and the numbers back to numbers before
// sending, because the API's ValidationPipe does not transform types.
export interface IncomeInitialValues
  extends Omit<
    Income,
    "id" | "incomeType" | "frequency" | "anchorMonth" | "projectable"
  > {
  incomeType: number;
  frequency: Frequency | "";
  anchorMonth: number | "";
  projectable: boolean;
}

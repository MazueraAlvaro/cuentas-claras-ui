// Mirror of the API's budget DTOs (cuentas-claras-api/src/budget/dto/budget.dto.ts).
// Changing a field here without changing it there is how the screens start
// lying; the shapes travel together.

export type EstimateBasis = "declarado" | "historico" | "plantilla";

export interface Estimate {
  amount: number;
  basis: EstimateBasis;
  min: number;
  max: number;
  /** Coefficient of variation over 0.25: the figure moves, and saying so is information. */
  volatile: boolean;
}

export interface BudgetLine {
  /**
   * The Expense/Income id. NEGATIVE (`-creditCardId`) for the line the budget
   * synthesizes when a card has declared charges but no expense declared as
   * its payment. Such a line points at no real expense and must not link.
   */
  id: number;
  name: string;
  estimate: Estimate;
  /** The card this expense is charged TO. See `creditCard` before using it for the cash rule. */
  creditCardId: number | null;
}

export interface BudgetExpenseLine extends BudgetLine {
  /**
   * The cash rule's own flag: true means it does not leave the account this
   * month. This — not `creditCardId` — is what the API sums `cashOutflow`
   * from, and the two disagree on 184 of production's 185 flagged rows.
   */
  creditCard: boolean;
  /** This expense IS the payment of that card: the opposite of `creditCardId`. */
  paymentForCreditCardId: number | null;
}

export interface CardPayment {
  creditCardId: number;
  name: string;
  /** Already inside totalExpenses, cashOutflow and freeAmount. Never add it again. */
  amount: number;
  baseline: number;
  declared: BudgetLine[];
}

export interface BudgetMonth {
  year: number;
  /** 1-based. */
  month: number;
  source: "real" | "proyectado";
  incomes: BudgetLine[];
  expenses: BudgetExpenseLine[];
  totalIncomes: number;
  totalExpenses: number;
  cashOutflow: number;
  freeAmount: number;
  cardPayments: CardPayment[];
}

export interface BudgetYearMonth extends BudgetMonth {
  /** Deliberately unfloored: a negative balance is shown negative. */
  runningBalance: number;
}

export interface BudgetYear {
  year: number;
  /** Null when the previous December has no month at all — not the same as zero. */
  openingBalance: number | null;
  months: BudgetYearMonth[];
}

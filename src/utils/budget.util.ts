import {
  BudgetExpenseLine,
  BudgetMonth,
  BudgetYear,
} from "../interfaces/budget.interface";

/** Present in this many projected months or fewer, and it can take you by surprise. */
const IRREGULAR_MAX_MONTHS = 3;

/**
 * Leaves the account this month and is not a card's payment: block 2 of the
 * month screen.
 *
 * Keyed off `creditCard`, never `creditCardId` — the boolean is what the API
 * sums `cashOutflow` from, and in production 184 of the 185 flagged rows have
 * no id. Keyed off `paymentForCreditCardId` too, or a card's payment shows up
 * here AND in block 3, and a reader adding the blocks counts it twice.
 */
export function cashExpenseLines(month: BudgetMonth): BudgetExpenseLine[] {
  return month.expenses.filter(
    (line) => !line.creditCard && line.paymentForCreditCardId === null
  );
}

/**
 * Charged to a card this month, so it leaves later: block 4.
 *
 * Without this block the money vanishes from the screen of the month it was
 * spent in: a charge made in M is not in M's `cardPayments` — those hold M-1
 * and M-2 — and it is excluded from M's cash.
 */
export function chargedToCardLines(month: BudgetMonth): BudgetExpenseLine[] {
  return month.expenses.filter((line) => line.creditCard);
}

/**
 * The month a charge actually leaves the account, and the card that pays it.
 *
 * `afterMonth` is the charge's own month, and it is not optional in spirit: a
 * monthly charge is declared in the card payment of EVERY month, so scanning
 * from January answers "January" for a charge made in November — a month
 * already past. Only months strictly after the charge can pay it; the billing
 * cycle never settles a charge in the month it was made.
 *
 * Null when no later month in this year declares it: the charge is paid in a
 * statement beyond this year, and naming a month would be inventing one.
 */
export function paymentMonthOf(
  year: BudgetYear,
  expenseId: number,
  afterMonth = 0
): { month: number; cardName: string } | null {
  for (const month of year.months) {
    if (month.month <= afterMonth) continue;
    for (const card of month.cardPayments) {
      if (card.declared.some((line) => line.id === expenseId)) {
        return { month: month.month, cardName: card.name };
      }
    }
  }
  return null;
}

export function hasProjectedMonths(year: BudgetYear): boolean {
  return year.months.some((month) => month.source === "proyectado");
}

export interface IrregularExpense {
  id: number;
  name: string;
  amount: number;
  /** 1-based month the charge is made. */
  chargeMonth: number;
  /** 1-based month the money leaves; null when it is not on a card. */
  paymentMonth: number | null;
  cardName: string | null;
}

/**
 * What is coming this year that is not every month.
 *
 * Counts PROJECTED months only. A real month holds just the rows that existed
 * when it was generated — `fromRealMonth` does not project templates — so
 * counting real months measures when an expense was declared, not how often it
 * occurs. In production, METLIFE, the vehicle tax and the SOAT were created on
 * 2026-12-18 and appear in zero months of 2026.
 */
export function irregularExpenses(year: BudgetYear): IrregularExpense[] {
  const occurrences = new Map<
    number,
    { line: BudgetExpenseLine; months: number[] }
  >();

  for (const month of year.months) {
    if (month.source !== "proyectado") continue;
    for (const line of month.expenses) {
      // A negative id is the line the budget synthesizes for a card with no
      // declared payment. It is not an expense anyone can be surprised by.
      if (line.id < 0) continue;
      const seen = occurrences.get(line.id);
      if (seen) seen.months.push(month.month);
      else occurrences.set(line.id, { line, months: [month.month] });
    }
  }

  return Array.from(occurrences.values())
    .filter(({ months }) => months.length <= IRREGULAR_MAX_MONTHS)
    .map(({ line, months }) => {
      // From the charge month: see paymentMonthOf. For an irregular expense
      // the two agree, but passing it keeps the one rule in one place.
      const payment = paymentMonthOf(year, line.id, months[0]);
      return {
        id: line.id,
        name: line.name,
        amount: line.estimate.amount,
        chargeMonth: months[0],
        paymentMonth: payment?.month ?? null,
        cardName: payment?.cardName ?? null,
      };
    })
    .sort(
      (a, b) =>
        (a.paymentMonth ?? a.chargeMonth) - (b.paymentMonth ?? b.chargeMonth)
    );
}

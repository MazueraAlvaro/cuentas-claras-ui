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
 *
 * `paymentForCreditCardId` is excluded as well as `creditCard` filtered for: a
 * line carrying both is a card's payment that is itself flagged as charged, and
 * its amount is already inside that card's `cardPayments[].amount`. Listing it
 * here too would show the same money in two blocks.
 */
export function chargedToCardLines(month: BudgetMonth): BudgetExpenseLine[] {
  return month.expenses.filter(
    (line) => line.creditCard && line.paymentForCreditCardId === null
  );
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
    { line: BudgetExpenseLine; month: number }[]
  >();

  for (const month of year.months) {
    if (month.source !== "proyectado") continue;
    for (const line of month.expenses) {
      // A negative id is the line the budget synthesizes for a card with no
      // declared payment. It is not an expense anyone can be surprised by.
      if (line.id < 0) continue;
      const seen = occurrences.get(line.id);
      if (seen) seen.push({ line, month: month.month });
      else occurrences.set(line.id, [{ line, month: month.month }]);
    }
  }

  return Array.from(occurrences.values())
    .filter((hits) => hits.length <= IRREGULAR_MAX_MONTHS)
    // One row per occurrence, not one per expense: a semestral expense lands
    // twice, and the block exists so neither landing is a surprise. Each hit
    // carries its own month's estimate, which can differ between occurrences.
    .flatMap((hits) =>
      hits.map(({ line, month }) => {
        // From the charge month: see paymentMonthOf.
        const payment = paymentMonthOf(year, line.id, month);
        return {
          id: line.id,
          name: line.name,
          amount: line.estimate.amount,
          chargeMonth: month,
          paymentMonth: payment?.month ?? null,
          // When no later month of this year declares the charge, the payment
          // month is unknowable from here — but the card is not, and calling
          // a card charge "de la cuenta" names the wrong source.
          cardName: payment?.cardName ?? cardNameOf(year, line.creditCardId),
        };
      })
    )
    .sort(
      (a, b) =>
        (a.paymentMonth ?? a.chargeMonth) - (b.paymentMonth ?? b.chargeMonth)
    );
}

/** The card's display name, from any month that reports a payment for it. */
function cardNameOf(year: BudgetYear, creditCardId: number | null): string | null {
  if (creditCardId === null) return null;
  for (const month of year.months) {
    for (const card of month.cardPayments) {
      if (card.creditCardId === creditCardId) return card.name;
    }
  }
  return null;
}

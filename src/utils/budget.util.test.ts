import {
  cashExpenseLines,
  chargedToCardLines,
  hasProjectedMonths,
  irregularExpenses,
  paymentMonthOf,
} from "./budget.util";
import {
  BudgetExpenseLine,
  BudgetLine,
  BudgetYear,
  BudgetYearMonth,
  Estimate,
} from "../interfaces/budget.interface";

const estimate = (amount: number, over: Partial<Estimate> = {}): Estimate => ({
  amount,
  basis: "plantilla",
  min: amount,
  max: amount,
  volatile: false,
  ...over,
});

const expenseLine = (
  over: Partial<BudgetExpenseLine> = {}
): BudgetExpenseLine => ({
  id: 1,
  name: "Arriendo",
  estimate: estimate(1000),
  creditCardId: null,
  creditCard: false,
  paymentForCreditCardId: null,
  ...over,
});

const month = (over: Partial<BudgetYearMonth> = {}): BudgetYearMonth => ({
  year: 2027,
  month: 1,
  source: "proyectado",
  incomes: [],
  expenses: [],
  totalIncomes: 0,
  totalExpenses: 0,
  cashOutflow: 0,
  freeAmount: 0,
  cardPayments: [],
  runningBalance: 0,
  ...over,
});

const year = (months: BudgetYearMonth[]): BudgetYear => ({
  year: 2027,
  openingBalance: null,
  months,
});

const twelve = (
  build: (m: number) => Partial<BudgetYearMonth>
): BudgetYearMonth[] =>
  Array.from({ length: 12 }, (_, i) => month({ month: i + 1, ...build(i + 1) }));

const declaredOn = (
  cardName: string,
  lines: BudgetLine[]
): BudgetYearMonth["cardPayments"] => [
  {
    creditCardId: 1,
    name: cardName,
    amount: 0,
    baseline: 0,
    declared: lines,
  },
];

describe("cashExpenseLines", () => {
  it("keeps an ordinary cash expense", () => {
    const line = expenseLine();
    expect(cashExpenseLines(month({ expenses: [line] }))).toEqual([line]);
  });

  it("excludes the expense that pays a card", () => {
    const line = expenseLine({
      id: 5,
      name: "TC BdO VISA",
      paymentForCreditCardId: 1,
    });
    expect(cashExpenseLines(month({ expenses: [line] }))).toEqual([]);
  });

  // The shape of 184 of production's 185 flagged rows.
  it("excludes a charge flagged by the boolean even when creditCardId is null", () => {
    const line = expenseLine({ id: 2, creditCard: true, creditCardId: null });
    expect(cashExpenseLines(month({ expenses: [line] }))).toEqual([]);
  });
});

describe("chargedToCardLines", () => {
  it("includes a charge whose creditCardId is null but creditCard is true", () => {
    const line = expenseLine({ id: 2, creditCard: true, creditCardId: null });
    expect(chargedToCardLines(month({ expenses: [line] }))).toEqual([line]);
  });

  // The fixture carries BOTH flags on purpose. With only
  // `paymentForCreditCardId` set the line is already excluded by `creditCard`
  // being false, so the test would pass against an implementation that never
  // reads `paymentForCreditCardId` — which is the shape that double-displays
  // the money: listed here AND inside its card's payment.
  it("excludes the expense that pays a card", () => {
    const line = expenseLine({
      id: 5,
      creditCard: true,
      paymentForCreditCardId: 1,
    });
    expect(chargedToCardLines(month({ expenses: [line] }))).toEqual([]);
  });
});

describe("paymentMonthOf", () => {
  it("finds the month whose card payment declares the charge", () => {
    const months = twelve((m) =>
      m === 10
        ? { cardPayments: declaredOn("VISA BdO", [expenseLine({ id: 53 })]) }
        : {}
    );
    expect(paymentMonthOf(year(months), 53)).toEqual({
      month: 10,
      cardName: "VISA BdO",
    });
  });

  it("returns null for an expense no card payment declares", () => {
    expect(paymentMonthOf(year(twelve(() => ({}))), 53)).toBeNull();
  });

  // Verified against a real API over the production-shaped seed: a monthly
  // charge is declared in EVERY month's card payment, so scanning from January
  // told the owner a November charge leaves in January — a month already past.
  it("names the payment month after the charge, not the first of the year", () => {
    const months = twelve(() => ({
      cardPayments: declaredOn("MASTER BdO", [expenseLine({ id: 8 })]),
    }));
    expect(paymentMonthOf(year(months), 8, 11)).toEqual({
      month: 12,
      cardName: "MASTER BdO",
    });
  });

  it("returns null when every month that declares the charge is already past", () => {
    const months = twelve((m) =>
      m === 3
        ? { cardPayments: declaredOn("VISA BdO", [expenseLine({ id: 53 })]) }
        : {}
    );
    expect(paymentMonthOf(year(months), 53, 9)).toBeNull();
  });
});

describe("irregularExpenses", () => {
  // A real month holds only the rows that existed when it was generated, so
  // counting them measures when an expense was declared, not how often it
  // occurs. Production: METLIFE, SOAT and the vehicle tax were created on
  // 2026-12-18 and appear in zero months of 2026.
  it("ignores real months", () => {
    const months = twelve(() => ({
      source: "real" as const,
      expenses: [expenseLine({ id: 7, name: "Luz" })],
    }));
    expect(irregularExpenses(year(months))).toEqual([]);
  });

  it("flags an expense present in at most three projected months", () => {
    const months = twelve((m) =>
      m === 9 ? { expenses: [expenseLine({ id: 53, name: "SOAT" })] } : {}
    );
    expect(irregularExpenses(year(months)).map((e) => e.name)).toEqual([
      "SOAT",
    ]);
  });

  it("does not flag a monthly expense", () => {
    const months = twelve(() => ({
      expenses: [expenseLine({ id: 7, name: "Luz" })],
    }));
    expect(irregularExpenses(year(months))).toEqual([]);
  });

  it("does not flag an expense present in four projected months", () => {
    const months = twelve((m) =>
      [3, 6, 9, 12].includes(m)
        ? { expenses: [expenseLine({ id: 8, name: "Trimestral" })] }
        : {}
    );
    expect(irregularExpenses(year(months))).toEqual([]);
  });

  it("reports the payment month, not the charge month, for a card charge", () => {
    const charge = expenseLine({
      id: 53,
      name: "SOAT",
      estimate: estimate(792800),
      creditCard: true,
      creditCardId: 1,
    });
    const months = twelve((m) => {
      if (m === 9) return { expenses: [charge] };
      if (m === 10) return { cardPayments: declaredOn("VISA BdO", [charge]) };
      return {};
    });

    expect(irregularExpenses(year(months))).toEqual([
      {
        id: 53,
        name: "SOAT",
        amount: 792800,
        chargeMonth: 9,
        paymentMonth: 10,
        cardName: "VISA BdO",
      },
    ]);
  });

  it("reports no payment month for an expense that is not on a card", () => {
    const months = twelve((m) =>
      m === 6 ? { expenses: [expenseLine({ id: 60, name: "Matrícula" })] } : {}
    );
    const [found] = irregularExpenses(year(months));
    expect(found.paymentMonth).toBeNull();
    expect(found.cardName).toBeNull();
  });

  it("skips the synthesized card-payment line", () => {
    const months = twelve((m) =>
      m === 4
        ? { expenses: [expenseLine({ id: -1, name: "Pago VISA BdO" })] }
        : {}
    );
    expect(irregularExpenses(year(months))).toEqual([]);
  });

  it("orders by the month the money leaves", () => {
    const soat = expenseLine({ id: 53, name: "SOAT", creditCard: true });
    const tax = expenseLine({ id: 52, name: "Impuesto", creditCard: true });
    const months = twelve((m) => {
      if (m === 9) return { expenses: [soat] };
      if (m === 10) return { cardPayments: declaredOn("VISA BdO", [soat]) };
      if (m === 6) return { expenses: [tax] };
      if (m === 7) return { cardPayments: declaredOn("VISA BdO", [tax]) };
      return {};
    });

    expect(irregularExpenses(year(months)).map((e) => e.name)).toEqual([
      "Impuesto",
      "SOAT",
    ]);
  });

  // §8.6: the threshold exists to catch annual, semestral and cuatrimestral
  // expenses. A semestral one charged in June and December must show BOTH
  // hits: the block exists so nothing takes the owner by surprise, and a
  // December charge it never mentions is exactly that surprise.
  it("reports every occurrence of a multi-month irregular", () => {
    const seguro = expenseLine({ id: 71, name: "Seguro semestral" });
    const months = twelve((m) =>
      m === 6 || m === 12 ? { expenses: [seguro] } : {}
    );
    expect(
      irregularExpenses(year(months)).map((i) => i.chargeMonth)
    ).toEqual([6, 12]);
  });

  // A December card charge is paid in January, which is not in this year, so
  // no month here declares it. Saying "de la cuenta" would name the wrong
  // source; the card is known from the line itself.
  it("names the card even when no month of this year pays the charge", () => {
    const impuesto = expenseLine({
      id: 52,
      name: "Impuesto",
      creditCard: true,
      creditCardId: 1,
    });
    const months = twelve((m) =>
      m === 12
        ? { expenses: [impuesto], cardPayments: declaredOn("VISA BdO", []) }
        : { cardPayments: declaredOn("VISA BdO", []) }
    );
    const [found] = irregularExpenses(year(months));
    expect(found.paymentMonth).toBeNull();
    expect(found.cardName).toBe("VISA BdO");
  });
});

describe("hasProjectedMonths", () => {
  it("is false when every month is real", () => {
    expect(
      hasProjectedMonths(year(twelve(() => ({ source: "real" as const }))))
    ).toBe(false);
  });

  it("is true when one month is still projected", () => {
    const months = twelve((m) =>
      m === 12 ? {} : { source: "real" as const }
    );
    expect(hasProjectedMonths(year(months))).toBe(true);
  });
});

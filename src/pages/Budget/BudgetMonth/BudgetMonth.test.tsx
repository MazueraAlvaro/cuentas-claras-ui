jest.mock("axios", () => ({ __esModule: true, default: { get: jest.fn() } }));

import React from "react";
import axios from "axios";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { BudgetMonth as BudgetMonthScreen } from "./BudgetMonth";
import { useBudgetStore } from "../../../stores/budget.store";
import {
  BudgetExpenseLine,
  BudgetLine,
  BudgetMonth,
  CardPayment,
  Estimate,
} from "../../../interfaces/budget.interface";

const mockedGet = axios.get as unknown as jest.Mock;

const estimate = (over: Partial<Estimate> = {}): Estimate => ({
  amount: 1000,
  basis: "declarado",
  min: 1000,
  max: 1000,
  volatile: false,
  ...over,
});

const line = (over: Partial<BudgetExpenseLine> = {}): BudgetExpenseLine => ({
  id: 1,
  name: "Arriendo",
  estimate: estimate(),
  creditCardId: null,
  creditCard: false,
  paymentForCreditCardId: null,
  ...over,
});

const income = (over: Partial<BudgetLine> = {}): BudgetLine => ({
  id: 1,
  name: "Salario",
  estimate: estimate({ amount: 5000 }),
  creditCardId: null,
  ...over,
});

const card = (over: Partial<CardPayment> = {}): CardPayment => ({
  creditCardId: 1,
  name: "VISA BdO",
  amount: 500,
  baseline: 500,
  declared: [],
  ...over,
});

const buildMonth = (over: Partial<BudgetMonth> = {}): BudgetMonth => ({
  year: 2027,
  month: 3,
  source: "proyectado",
  incomes: [],
  expenses: [],
  totalIncomes: 0,
  totalExpenses: 0,
  cashOutflow: 0,
  freeAmount: 0,
  cardPayments: [],
  ...over,
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/budget/:year/:month" element={<BudgetMonthScreen />} />
      </Routes>
    </MemoryRouter>
  );

/**
 * Every block renders only once the month is in the store, so a block header
 * is an honest "the data arrived" anchor. The screen's own heading is not: it
 * renders before the request resolves, and a test tied to it passes against an
 * empty page.
 */
const findBlock = async (title: RegExp): Promise<HTMLElement> => {
  const header = await screen.findByRole("heading", { name: title });
  return header.closest(".card") as HTMLElement;
};

const getBlock = (title: RegExp): HTMLElement =>
  screen
    .getByRole("heading", { name: title })
    .closest(".card") as HTMLElement;

beforeEach(() => {
  mockedGet.mockReset();
  useBudgetStore.setState({
    year: null,
    month: null,
    loading: false,
    error: null,
  });
});

// The expense that PAYS a card has paymentForCreditCardId set and its amount
// already inside cardPayments[].amount. Listing it as cash too would show the
// same money twice — the error this whole screen exists to prevent.
it("never shows the card payment twice", async () => {
  mockedGet.mockResolvedValue({
    data: buildMonth({
      expenses: [
        line({ id: 10, name: "TC BdO VISA", paymentForCreditCardId: 1 }),
        line({ id: 2, name: "Arriendo" }),
      ],
      cardPayments: [card()],
    }),
  });

  renderAt("/budget/2027/3");

  const cash = await findBlock(/Gastos de caja/i);
  expect(within(cash).queryByText("TC BdO VISA")).not.toBeInTheDocument();
  expect(within(cash).getByText("Arriendo")).toBeInTheDocument();

  const cards = getBlock(/Pagos de tarjeta/i);
  expect(
    within(cards).getByRole("link", { name: "TC BdO VISA" })
  ).toBeInTheDocument();
  expect(screen.getAllByText("TC BdO VISA")).toHaveLength(1);
});

// 184 of production's 185 flagged rows carry creditCard = true with no
// creditCardId. Split the month by the id and they all land in cash, which the
// API excluded from cashOutflow: the screen would contradict its own totals.
it("lists a charge whose creditCardId is null but creditCard is true under charges, not cash", async () => {
  mockedGet.mockResolvedValue({
    data: buildMonth({
      expenses: [
        line({ id: 53, name: "SOAT", creditCard: true, creditCardId: null }),
      ],
    }),
  });

  renderAt("/budget/2027/3");

  const charges = await findBlock(/Cargado a tarjeta/i);
  expect(within(charges).getByText("SOAT")).toBeInTheDocument();

  const cash = getBlock(/Gastos de caja/i);
  expect(within(cash).queryByText("SOAT")).not.toBeInTheDocument();
});

it("does not link a synthesized payment line", async () => {
  mockedGet.mockResolvedValue({
    data: buildMonth({
      expenses: [
        line({
          id: -1,
          name: "Pago VISA BdO",
          paymentForCreditCardId: 1,
          estimate: estimate({ amount: 500 }),
        }),
      ],
      cardPayments: [card({ declared: [] })],
    }),
  });

  renderAt("/budget/2027/3");

  const cards = await findBlock(/Pagos de tarjeta/i);
  expect(within(cards).getByText("Pago VISA BdO")).toBeInTheDocument();
  expect(
    within(cards).queryByRole("link", { name: "Pago VISA BdO" })
  ).not.toBeInTheDocument();
});

it("renders a month with no cards and no incomes", async () => {
  const today = new Date();
  mockedGet.mockResolvedValue({
    data: buildMonth({
      year: today.getFullYear(),
      month: today.getMonth() + 1,
    }),
  });

  renderAt(`/budget/${today.getFullYear()}/${today.getMonth() + 1}`);

  const incomes = await findBlock(/Ingresos del mes/i);
  expect(within(incomes).getByText(/sin ingresos/i)).toBeInTheDocument();
  expect(
    within(getBlock(/Pagos de tarjeta/i)).getByText(/sin pagos de tarjeta/i)
  ).toBeInTheDocument();
  // The current month is one of the three the Dashboard can show.
  expect(screen.getByRole("link", { name: /Ir a pagar/i })).toBeInTheDocument();
});

// The Dashboard holds its month in useState with a [-1, 0, +1] selector and
// takes no month parameter, so a link from any other month lands on a
// Dashboard showing something else.
it("hides the dashboard link for a month the dashboard cannot show", async () => {
  const twoYearsAgo = new Date().getFullYear() - 2;
  mockedGet.mockResolvedValue({
    data: buildMonth({ year: twoYearsAgo, month: 5, source: "real" }),
  });

  renderAt(`/budget/${twoYearsAgo}/5`);

  await findBlock(/Gastos de caja/i);
  expect(screen.queryByRole("link", { name: /Ir a pagar/i })).toBeNull();
});

it("shows the range only for a historical estimate", async () => {
  mockedGet.mockResolvedValue({
    data: buildMonth({
      expenses: [
        line({ id: 2, name: "Arriendo", estimate: estimate() }),
        line({
          id: 3,
          name: "Luz",
          estimate: estimate({
            basis: "historico",
            amount: 120000,
            min: 90000,
            max: 150000,
          }),
        }),
      ],
    }),
  });

  renderAt("/budget/2027/3");

  const cash = await findBlock(/Gastos de caja/i);
  const declaredRow = within(cash).getByText("Arriendo").closest("tr") as HTMLElement;
  const historicRow = within(cash).getByText("Luz").closest("tr") as HTMLElement;

  expect(within(declaredRow).queryByText(/rango/i)).toBeNull();
  expect(within(historicRow).getByText(/rango/i)).toBeInTheDocument();
});

// /budget/2027/13 is Review Focus #5. monthAbbreviationByMonthIndex is typed
// `string` but returns undefined out of range, and "Presupuesto undefined 2027"
// reads as a broken app rather than a wrong URL.
it("does not print undefined when the month in the URL is not a month", async () => {
  mockedGet.mockRejectedValue({
    response: { data: { message: "month must not be greater than 12" } },
  });

  renderAt("/budget/2027/13");

  const heading = await screen.findByRole("heading", { level: 1 });
  expect(heading.textContent).not.toMatch(/undefined/);
  expect(
    await screen.findByText(/month must not be greater than 12/i)
  ).toBeInTheDocument();
});

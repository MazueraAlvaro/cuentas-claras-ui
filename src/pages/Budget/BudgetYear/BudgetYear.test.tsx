jest.mock("axios", () => ({ __esModule: true, default: { get: jest.fn() } }));

import React from "react";
import axios from "axios";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useParams } from "react-router-dom";
import { BudgetYear as BudgetYearScreen } from "./BudgetYear";
import { useBudgetStore } from "../../../stores/budget.store";
import {
  BudgetExpenseLine,
  BudgetYear,
  BudgetYearMonth,
} from "../../../interfaces/budget.interface";

const mockedGet = axios.get as unknown as jest.Mock;

const line = (over: Partial<BudgetExpenseLine> = {}): BudgetExpenseLine => ({
  id: 1,
  name: "Arriendo",
  estimate: {
    amount: 1000,
    basis: "plantilla",
    min: 1000,
    max: 1000,
    volatile: false,
  },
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

const buildYear = (
  over: Partial<BudgetYear> = {},
  build: (m: number) => Partial<BudgetYearMonth> = () => ({})
): BudgetYear => ({
  year: 2027,
  openingBalance: null,
  months: Array.from({ length: 12 }, (_, i) =>
    month({ year: over.year ?? 2027, month: i + 1, ...build(i + 1) })
  ),
  ...over,
});

const YearProbe: React.FC = () => {
  const { year } = useParams();
  return <div>año destino {year}</div>;
};

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/budget" element={<BudgetYearScreen />} />
        <Route path="/budget/:year" element={<BudgetYearScreen />} />
      </Routes>
    </MemoryRouter>
  );

const renderWithProbe = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/budget" element={<BudgetYearScreen />} />
        <Route path="/budget/:year" element={<YearProbe />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  mockedGet.mockReset();
  useBudgetStore.setState({
    year: null,
    month: null,
    loading: false,
    error: null,
  });
});

// Today is 2026-12-21: December is a real OPEN month and nothing is left to
// project in 2026, so landing on /budget has to reach 2027 — the year the SOAT
// and the vehicle tax actually live in.
it("sends the owner to next year when this one has nothing left to project", async () => {
  const thisYear = new Date().getFullYear();
  mockedGet.mockResolvedValue({
    data: buildYear({ year: thisYear }, () => ({ source: "real" as const })),
  });

  renderWithProbe("/budget");

  expect(
    await screen.findByText(`año destino ${thisYear + 1}`)
  ).toBeInTheDocument();
});

it("stays on a year that still has months to project", async () => {
  const thisYear = new Date().getFullYear();
  mockedGet.mockResolvedValue({ data: buildYear({ year: thisYear }) });

  renderWithProbe("/budget");

  expect(await screen.findByRole("table")).toBeInTheDocument();
  expect(screen.queryByText(/año destino/)).not.toBeInTheDocument();
});

it("hides the upcoming block when there is nothing coming", async () => {
  mockedGet.mockResolvedValue({
    data: buildYear({}, () => ({
      expenses: [line({ id: 7, name: "Luz" })],
    })),
  });

  renderAt("/budget/2027");

  expect(await screen.findByRole("table")).toBeInTheDocument();
  expect(screen.queryByText(/Lo que viene/i)).not.toBeInTheDocument();
});

it("lists an irregular charge with the month the money leaves", async () => {
  const soat = line({
    id: 53,
    name: "SOAT",
    creditCard: true,
    estimate: {
      amount: 792800,
      basis: "declarado",
      min: 792800,
      max: 792800,
      volatile: false,
    },
  });
  mockedGet.mockResolvedValue({
    data: buildYear({}, (m) => {
      if (m === 9) return { expenses: [soat] };
      if (m === 10)
        return {
          cardPayments: [
            {
              creditCardId: 1,
              name: "VISA BdO",
              amount: 0,
              baseline: 0,
              declared: [soat],
            },
          ],
        };
      return {};
    }),
  });

  renderAt("/budget/2027");

  const header = await screen.findByText(/Lo que viene/i);
  const block = header.closest(".card") as HTMLElement;

  expect(within(block).getByText("SOAT")).toBeInTheDocument();
  // Charged in September, but the VISA closes on the 15th, so the money
  // leaves in October. Showing only the charge month is the surprise the
  // whole screen exists to prevent.
  expect(within(block).getByText("Sep → Oct")).toBeInTheDocument();
  expect(within(block).getByText(/pago VISA BdO/i)).toBeInTheDocument();
});

// A December card charge is paid with January's statement, which is not in
// this year. The row must still say it is a card: "de la cuenta" would send
// the owner looking for money leaving an account that never sees it.
it("says a card charge paid beyond this year is still a card charge", async () => {
  const impuesto = line({
    id: 52,
    name: "Impuesto Vehiculo",
    creditCard: true,
    creditCardId: 1,
  });
  mockedGet.mockResolvedValue({
    data: buildYear({}, (m) => ({
      expenses: m === 12 ? [impuesto] : [],
      cardPayments: [
        {
          creditCardId: 1,
          name: "VISA BdO",
          amount: 0,
          baseline: 0,
          declared: [],
        },
      ],
    })),
  });

  renderAt("/budget/2027");

  const header = await screen.findByText(/Lo que viene/i);
  const block = header.closest(".card") as HTMLElement;
  expect(within(block).getByText(/pago VISA BdO/i)).toBeInTheDocument();
  // Exact text: the block's footnote also contains the phrase "de la cuenta",
  // and a loose regex would match that instead of the row's own label.
  expect(within(block).queryByText("de la cuenta")).toBeNull();
});

it("says there is no opening balance when it arrives null", async () => {
  mockedGet.mockResolvedValue({ data: buildYear({ openingBalance: null }) });

  renderAt("/budget/2027");

  expect(await screen.findByText(/sin saldo inicial/i)).toBeInTheDocument();
});

it("shows a genuine zero opening balance as a figure", async () => {
  mockedGet.mockResolvedValue({ data: buildYear({ openingBalance: 0 }) });

  renderAt("/budget/2027");

  expect(await screen.findByRole("table")).toBeInTheDocument();
  expect(screen.queryByText(/sin saldo inicial/i)).not.toBeInTheDocument();
});

it("renders a year whose months have no cards and no incomes", async () => {
  mockedGet.mockResolvedValue({ data: buildYear() });

  renderAt("/budget/2027");

  expect(await screen.findByRole("table")).toBeInTheDocument();
  expect(screen.getAllByRole("row")).toHaveLength(13); // cabecera + 12 meses
});

// The store keeps the last year it loaded, so without a guard on "is this the
// year I asked for" the screen shows 2027's table under 1999's error message.
it("does not show a previously loaded year beside an error", async () => {
  useBudgetStore.setState({ year: buildYear({ year: 2027 }) });
  mockedGet.mockRejectedValue({
    response: { data: { message: "year must be between 2000 and 2100" } },
  });

  renderAt("/budget/1999");

  expect(
    await screen.findByText(/year must be between 2000 and 2100/i)
  ).toBeInTheDocument();
  expect(screen.queryByRole("table")).toBeNull();
});

// §8.11: a year is twelve months of server work and the latency is unmeasured.
// Leaving the old year's table up with no spinner makes the one control this
// screen offers look like it did nothing.
it("shows the spinner while a different year is loading", async () => {
  useBudgetStore.setState({ year: buildYear({ year: 2027 }) });
  mockedGet.mockReturnValue(new Promise(() => {}));

  renderAt("/budget/2028");

  expect(await screen.findByRole("status")).toBeInTheDocument();
  expect(screen.queryByRole("table")).toBeNull();
});

it("does not print NaN when the year in the URL is not a number", async () => {
  mockedGet.mockRejectedValue({ response: { data: {} } });

  renderAt("/budget/abc");

  const heading = await screen.findByRole("heading", { level: 1 });
  expect(heading.textContent).not.toMatch(/NaN/);
});

it("shows the API message when the year is out of range", async () => {
  mockedGet.mockRejectedValue({
    response: { data: { message: "year must be between 2000 and 2100" } },
  });

  renderAt("/budget/1999");

  expect(
    await screen.findByText(/year must be between 2000 and 2100/i)
  ).toBeInTheDocument();
});

import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import axios from "axios";
import { ExpenseForm } from "./ExpenseForm";
import { CreditCard } from "../../../interfaces/creditCard.interface";
import { Expense } from "../../../interfaces/expenses.interface";

jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

const get = axios.get as unknown as jest.Mock;

const card = (over: Partial<CreditCard>): CreditCard => ({
  id: 1,
  name: "VISA BdO",
  bank: "Banco de Occidente",
  franchise: "visa",
  lastDigits: "0914",
  limit: 18003000,
  closingDay: 16,
  isAccount: false,
  archivedAt: null,
  ...over,
});

const visa = card({});
const hidden = card({
  id: 3,
  name: "MASTER vieja",
  archivedAt: "2026-03-05T17:00:00.000Z",
});
const otherHidden = card({
  id: 4,
  name: "AMEX vieja",
  archivedAt: "2026-04-05T17:00:00.000Z",
});

const groceries = { id: 7, name: "Mercado", description: "" };

const expenseOn = (creditCardId: number | null): Expense => ({
  id: 10,
  name: "Netflix",
  description: "",
  amount: 45000,
  isRecurring: false,
  dueDay: 1,
  startAt: "",
  endAt: "",
  expenseType: groceries,
  creditCardId,
});

// Answers like the API: the hidden ones only travel when they are asked for,
// and only with the exact text "true".
const serve = (cards: CreditCard[]) =>
  get.mockImplementation((url: string) => {
    if (url.endsWith("/api/expenses/types")) {
      return Promise.resolve({ data: [groceries] });
    }
    return Promise.resolve({
      data: url.endsWith("?includeArchived=true")
        ? cards
        : cards.filter((c) => !c.archivedAt),
    });
  });

const onSubmit = jest.fn();

// The two card lists and the type list are told apart by their field name: the
// labels of this form are not tied to their controls.
const renderForm = async (expense: Expense | null = null) => {
  const { container } = render(
    <ExpenseForm expense={expense} onSubmit={onSubmit} />,
  );
  const select = (name: string) =>
    container.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!;
  // Both answers have arrived once the types and the active cards are listed.
  await screen.findByRole("option", { name: "Mercado" });
  return {
    form: container.querySelector("form")!,
    type: select("expenseType"),
    charge: select("creditCardId"),
    payment: select("paymentForCreditCardId"),
  };
};

const optionsOf = (select: HTMLSelectElement) =>
  within(select)
    .getAllByRole("option")
    .map((option) => option.textContent);

beforeEach(() => {
  get.mockReset();
  onSubmit.mockReset().mockResolvedValue(true);
});

it("offers a hidden card for its payment but not for new charges", async () => {
  serve([visa, hidden]);
  const { charge, payment } = await renderForm();

  await waitFor(() =>
    expect(optionsOf(payment)).toEqual([
      "No es el pago de una tarjeta",
      "VISA BdO",
      "MASTER vieja (oculta)",
    ]),
  );
  expect(optionsOf(charge)).toEqual([
    "Ninguna (sale de la cuenta)",
    "VISA BdO",
  ]);
});

it("keeps the hidden card an expense is already charged to, exactly once", async () => {
  serve([visa, hidden, otherHidden]);
  const { charge, form } = await renderForm(expenseOn(hidden.id));
  const expected = [
    "Ninguna (sale de la cuenta)",
    "VISA BdO",
    "MASTER vieja (oculta)",
  ];

  await waitFor(() => expect(optionsOf(charge)).toEqual(expected));
  expect(charge).toHaveValue("3");

  // Trying another choice must not take away the way back.
  fireEvent.change(charge, { target: { value: "" } });
  expect(optionsOf(charge)).toEqual(expected);
  fireEvent.change(charge, { target: { value: "3" } });

  fireEvent.submit(form);
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  // Still the string a select holds: UpsertExpense turns it into a number.
  expect(onSubmit.mock.calls[0][0].creditCardId).toBe("3");
});

it("renders and saves without a card when every card is hidden", async () => {
  serve([hidden, otherHidden]);
  const { charge, payment, type, form } = await renderForm();

  await waitFor(() => expect(optionsOf(payment)).toHaveLength(3));
  expect(optionsOf(charge)).toEqual(["Ninguna (sale de la cuenta)"]);

  fireEvent.change(screen.getByPlaceholderText("Nombre del gasto"), {
    target: { value: "Arriendo" },
  });
  fireEvent.change(type, { target: { value: "7" } });
  fireEvent.submit(form);

  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  expect(onSubmit.mock.calls[0][0]).toMatchObject({
    name: "Arriendo",
    creditCardId: "",
    paymentForCreditCardId: "",
  });
});

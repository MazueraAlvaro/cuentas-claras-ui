import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import axios from "axios";
import { Transactions } from "./Transactions";
import { CreditCard } from "../../interfaces/creditCard.interface";
import { Transaction } from "../../interfaces/transactions.interface";

jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn() },
}));

const get = axios.get as unknown as jest.Mock;

const movement = (id: number, merchant: string): Transaction =>
  ({
    id,
    merchant,
    amount: 45000,
    datetime: "2026-12-20T12:00:00.000Z",
    bank: "Banco de Occidente",
  }) as unknown as Transaction;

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
  totalAmount: 45000,
  transactions: [movement(1, "Panaderia")],
  ...over,
});

const active = card({});
const hidden = card({
  id: 3,
  name: "MASTER vieja",
  franchise: "mastercard",
  lastDigits: "0578",
  archivedAt: "2026-03-05T17:00:00.000Z",
  transactions: [movement(2, "Ferreteria"), movement(3, "Libreria")],
});

const serve = (byCards: CreditCard[] | Promise<{ data: CreditCard[] }>) =>
  get.mockImplementation((url: string) => {
    if (url.endsWith("/transaction-categories")) {
      return Promise.resolve({ data: [{ id: 1, name: "Mercado" }] });
    }
    if (url.endsWith("/by-cards")) {
      return Array.isArray(byCards)
        ? Promise.resolve({ data: byCards })
        : byCards;
    }
    return Promise.resolve({ data: [] });
  });

// The name sits in the tab; its footer is what selects the card.
const tabOf = (name: string) =>
  screen.getByText(new RegExp(name)).closest(".card") as HTMLElement;

const select = (name: string) =>
  fireEvent.click(
    tabOf(name).querySelector(".card-footer") as HTMLElement
  );

const createButton = () => screen.queryByRole("button", { name: "Crear" });

beforeEach(() => jest.clearAllMocks());

it("marks the tab of a hidden card and leaves the active one unmarked", async () => {
  serve([active, hidden]);
  render(<Transactions />);
  await screen.findByText("Panaderia");

  expect(tabOf("MASTER vieja")).toHaveTextContent("Oculta");
  expect(tabOf("VISA BdO")).not.toHaveTextContent("Oculta");
});

it("still shows every movement of a hidden card", async () => {
  serve([active, hidden]);
  render(<Transactions />);
  await screen.findByText("Panaderia");

  select("MASTER vieja");

  expect(screen.getByText("Ferreteria")).toBeInTheDocument();
  expect(screen.getByText("Libreria")).toBeInTheDocument();
});

it("offers a new transaction on an active card", async () => {
  serve([active, hidden]);
  render(<Transactions />);
  await screen.findByText("Panaderia");

  fireEvent.click(createButton() as HTMLElement);

  expect(await screen.findByRole("dialog")).toHaveTextContent("*0914");
});

it("offers no way to create a transaction on a hidden card, and offers it again on leaving", async () => {
  serve([active, hidden]);
  render(<Transactions />);
  await screen.findByText("Panaderia");

  select("MASTER vieja");
  expect(createButton()).not.toBeInTheDocument();

  select("VISA BdO");
  expect(createButton()).toBeInTheDocument();
});

it("offers nothing to create when the first card is a hidden one", async () => {
  serve([hidden, active]);
  render(<Transactions />);
  await screen.findByText("Ferreteria");

  expect(createButton()).not.toBeInTheDocument();
});

it("offers nothing to create before a card is selected", async () => {
  let arrive: (response: { data: CreditCard[] }) => void = () => {};
  serve(new Promise((resolve) => (arrive = resolve)));
  render(<Transactions />);
  await waitFor(() => expect(get).toHaveBeenCalledTimes(3));

  // A form opened now would end up pointing at whichever card arrives first.
  expect(createButton()).not.toBeInTheDocument();

  await act(async () => arrive({ data: [hidden] }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

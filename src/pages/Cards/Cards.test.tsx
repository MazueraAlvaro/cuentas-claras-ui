import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import axios from "axios";
import { Cards } from "./Cards";
import { useCardsStore } from "../../stores/cards.store";
import { CreditCard } from "../../interfaces/creditCard.interface";

jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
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
const savings = card({
  id: 2,
  name: "Ahorros Bancolombia",
  bank: "Bancolombia",
  lastDigits: "3251",
  limit: 0,
  closingDay: 30,
  isAccount: true,
});
const hidden = card({
  id: 3,
  name: "MASTER vieja",
  lastDigits: "0578",
  archivedAt: "2026-03-05T17:00:00.000Z",
});

// Answers like the API: the hidden ones only travel when they are asked for.
const serve = (cards: CreditCard[]) =>
  get.mockImplementation((_url, config) =>
    Promise.resolve({
      data:
        config?.params?.includeArchived === "true"
          ? cards
          : cards.filter((c) => !c.archivedAt),
    })
  );

const showHidden = () =>
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Ver también las ocultas" })
  );

const rowOf = (name: string) =>
  screen.getByRole("row", { name: new RegExp(name) });

// Name, bank, last digits, closing day, limit.
const cellsOf = (name: string) => within(rowOf(name)).getAllByRole("cell");

beforeEach(() => {
  get.mockReset();
  useCardsStore.getState().reset();
});

it("does not show a hidden card until the box is checked", async () => {
  serve([visa, hidden]);
  render(<Cards />);

  expect(await screen.findByText("VISA BdO")).toBeInTheDocument();
  expect(screen.queryByText("MASTER vieja")).not.toBeInTheDocument();
});

it("shows hidden cards, with the date they were hidden, once the box is checked", async () => {
  serve([visa, hidden]);
  render(<Cards />);
  await screen.findByText("VISA BdO");

  showHidden();

  expect(await screen.findByText("MASTER vieja")).toBeInTheDocument();
  expect(rowOf("MASTER vieja")).toHaveTextContent(
    /Oculta desde 0?5\/0?3\/2026/
  );
  expect(rowOf("MASTER vieja")).toHaveClass("table-secondary");
  expect(rowOf("VISA BdO")).not.toHaveTextContent("Oculta");
  expect(rowOf("VISA BdO")).not.toHaveClass("table-secondary");
});

it("lists accounts after the cards, under their own heading and with no closing day", async () => {
  serve([savings, visa]);
  render(<Cards />);
  await screen.findByText("VISA BdO");

  const rows = screen.getAllByRole("row").map((row) => row.textContent);
  expect(rows).toHaveLength(4);
  expect(rows[1]).toContain("VISA BdO");
  expect(rows[2]).toBe("CUENTAS");
  expect(rows[3]).toContain("Ahorros Bancolombia");
  expect(cellsOf("Ahorros Bancolombia")[3]).toHaveTextContent(/^—$/);
  expect(cellsOf("VISA BdO")[3]).toHaveTextContent(/^16$/);
});

it("draws a limit of zero as a dash", async () => {
  serve([visa, card({ id: 4, name: "VISA sin cupo", limit: 0 })]);
  render(<Cards />);
  await screen.findByText("VISA BdO");

  expect(cellsOf("VISA sin cupo")[4]).toHaveTextContent(/^—$/);
  expect(cellsOf("VISA BdO")[4]).toHaveTextContent("18.003.000");
  expect(screen.queryByText("CUENTAS")).not.toBeInTheDocument();
});

it("says there is nothing to show only once the API has answered", async () => {
  serve([]);
  render(<Cards />);
  const empty = "No hay tarjetas ni cuentas para mostrar.";

  expect(screen.getByRole("status")).toBeInTheDocument();
  expect(screen.queryByText(empty)).not.toBeInTheDocument();

  expect(await screen.findByText(empty)).toBeInTheDocument();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("offers to retry when the first load fails", async () => {
  get.mockRejectedValueOnce(new Error("down"));
  render(<Cards />);

  const retry = await screen.findByRole("button", { name: "Reintentar" });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "No se pudieron consultar tus tarjetas."
  );

  serve([visa]);
  fireEvent.click(retry);

  expect(await screen.findByText("VISA BdO")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("keeps hidden cards out of an unchecked list when the reload fails", async () => {
  serve([visa, hidden]);
  render(<Cards />);
  await screen.findByText("VISA BdO");
  showHidden();
  await screen.findByText("MASTER vieja");

  get.mockRejectedValue(new Error("down"));
  showHidden();

  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByText("VISA BdO")).toBeInTheDocument();
  expect(screen.queryByText("MASTER vieja")).not.toBeInTheDocument();
});

it("forgets the list on leaving, so the next visit starts unfiltered", async () => {
  serve([visa]);
  const view = render(<Cards />);
  await screen.findByText("VISA BdO");

  view.unmount();

  expect(useCardsStore.getState().cards).toBeNull();
});

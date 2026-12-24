import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from "@testing-library/react";
import axios from "axios";
import { Cards } from "./Cards";
import { useCardsStore } from "../../stores/cards.store";
import { CreditCard } from "../../interfaces/creditCard.interface";
import { Expense } from "../../interfaces/expenses.interface";
import { Frequency } from "../../interfaces/frequency.enum";
import { getDateFormatToApi } from "../../utils/date-format";

jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

const get = axios.get as unknown as jest.Mock;
const post = axios.post as unknown as jest.Mock;
const patch = axios.patch as unknown as jest.Mock;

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

interface Debts {
  cardPayments?: { creditCardId: number; amount: number }[];
  expenses?: Partial<Expense>[];
}

// Answers like the API: the hidden ones only travel when they are asked for.
const serve = (cards: CreditCard[], debts: Debts = {}) =>
  get.mockImplementation((url: string, config) => {
    if (url.includes("/api/budget/")) {
      return Promise.resolve({
        data: { cardPayments: debts.cardPayments ?? [] },
      });
    }
    if (url.endsWith("/api/expenses")) {
      return Promise.resolve({ data: debts.expenses ?? [] });
    }
    return Promise.resolve({
      data:
        config?.params?.includeArchived === "true"
          ? cards
          : cards.filter((c) => !c.archivedAt),
    });
  });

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
  post.mockReset().mockResolvedValue({});
  patch.mockReset().mockResolvedValue({});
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

const openNew = async () => {
  await screen.findByText("VISA BdO");
  fireEvent.click(screen.getByRole("button", { name: "Nueva" }));
  return screen.getByRole("dialog");
};

const openEdit = async (name: string) => {
  await screen.findByText(name);
  fireEvent.click(screen.getByRole("button", { name: `Editar ${name}` }));
  return screen.getByRole("dialog");
};

const field = (label: string) => screen.getByLabelText(label);

const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });

const fillIn = (values: Record<string, string>) =>
  Object.entries(values).forEach(([label, value]) => type(label, value));

const newCard = {
  Nombre: "MASTER nueva",
  Banco: "Davivienda",
  Franquicia: "mastercard",
  "Últimos 4": "0042",
  Cupo: "5000000",
  "Día de corte": "25",
};

const saveButton = () => screen.getByRole("button", { name: "Guardar" });

const save = () => fireEvent.click(saveButton());

const closed = () =>
  waitForElementToBeRemoved(() => screen.queryByRole("dialog"));

it("creates a card with what was typed, then closes and reads the list again", async () => {
  serve([visa]);
  render(<Cards />);
  await openNew();

  fillIn(newCard);
  serve([visa, card({ id: 9, name: "MASTER nueva" })]);
  save();

  await closed();
  expect(post).toHaveBeenCalledTimes(1);
  expect(post.mock.calls[0][0]).toMatch(/\/api\/transactions\/credit-cards$/);
  expect(post.mock.calls[0][1]).toStrictEqual({
    name: "MASTER nueva",
    bank: "Davivienda",
    franchise: "mastercard",
    lastDigits: "0042",
    limit: 5000000,
    closingDay: 25,
    isAccount: false,
  });
  expect(await screen.findByText("MASTER nueva")).toBeInTheDocument();
});

it("creates an account with no closing day field, sending one the API accepts", async () => {
  serve([visa]);
  render(<Cards />);
  await openNew();
  // A value the API would reject, left behind in the field about to be hidden.
  fillIn({ ...newCard, "Día de corte": "45" });

  fireEvent.click(field("Es una cuenta"));
  expect(screen.queryByLabelText("Día de corte")).not.toBeInTheDocument();
  save();

  await closed();
  expect(post.mock.calls[0][1]).toMatchObject({
    isAccount: true,
    closingDay: 1,
  });
});

it("edits a card starting from its stored values", async () => {
  serve([visa]);
  render(<Cards />);
  await openEdit("VISA BdO");

  expect(field("Nombre")).toHaveValue("VISA BdO");
  expect(field("Banco")).toHaveValue("Banco de Occidente");
  expect(field("Franquicia")).toHaveValue("visa");
  expect(field("Últimos 4")).toHaveValue("0914");
  expect(field("Cupo")).toHaveValue(18003000);
  expect(field("Día de corte")).toHaveValue(16);
  expect(field("Es una cuenta")).not.toBeChecked();

  type("Últimos 4", "7788");
  save();

  await closed();
  expect(post).not.toHaveBeenCalled();
  expect(patch.mock.calls[0][0]).toMatch(/\/credit-cards\/1$/);
  expect(patch.mock.calls[0][1]).toStrictEqual({
    name: "VISA BdO",
    bank: "Banco de Occidente",
    franchise: "visa",
    lastDigits: "7788",
    limit: 18003000,
    closingDay: 16,
    isAccount: false,
  });
});

it("leaves the stored closing day alone when an account is edited", async () => {
  serve([visa, savings]);
  render(<Cards />);
  await openEdit("Ahorros Bancolombia");

  expect(field("Es una cuenta")).toBeChecked();
  expect(screen.queryByLabelText("Día de corte")).not.toBeInTheDocument();

  type("Nombre", "Ahorros");
  save();

  await closed();
  // A PATCH that does not mention closingDay keeps the stored 30.
  expect(patch.mock.calls[0][1]).toMatchObject({
    name: "Ahorros",
    isAccount: true,
  });
  expect(patch.mock.calls[0][1]).not.toHaveProperty("closingDay");
});

it.each([
  ["Día de corte", "", "Requerido"],
  ["Día de corte", "0", "Mínimo 1"],
  ["Día de corte", "32", "Máximo 31"],
  ["Día de corte", "15.5", "Debe ser un número entero"],
  ["Cupo", "", "Requerido"],
  ["Cupo", "-1", "Mínimo 0"],
  ["Cupo", "1000.5", "Debe ser un número entero"],
])("does not send %s = '%s'", async (label, value, message) => {
  serve([visa]);
  render(<Cards />);
  await openNew();
  fillIn({ ...newCard, [label]: value });

  save();

  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it.each([
  ["1", "0"],
  ["31", "1"],
])("sends closing day %s and limit %s", async (closingDay, limit) => {
  serve([visa]);
  render(<Cards />);
  await openNew();
  fillIn({ ...newCard, "Día de corte": closingDay, Cupo: limit });

  save();

  await closed();
  expect(post.mock.calls[0][1]).toMatchObject({
    closingDay: Number(closingDay),
    limit: Number(limit),
  });
});

it.each([
  ["new", openNew, post, "No se pudo crear la tarjeta."],
  [
    "edit",
    () => openEdit("VISA BdO"),
    patch,
    "No se pudo guardar la tarjeta.",
  ],
])(
  "keeps the %s dialog open when saving fails, showing the failure inside it",
  async (_name, open, request, failure) => {
    serve([visa]);
    request.mockRejectedValue(new Error("down"));
    render(<Cards />);
    const dialog = await open();
    fillIn(newCard);

    save();

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(failure);
    // Said once, not repeated on the page behind.
    expect(screen.getAllByText(failure)).toHaveLength(1);
    expect(field("Nombre")).toHaveValue("MASTER nueva");
    await waitFor(() => expect(saveButton()).toBeEnabled());
  }
);

it("forgets the failure once a retry works", async () => {
  serve([visa]);
  post.mockRejectedValueOnce(new Error("down"));
  render(<Cards />);
  const dialog = await openNew();
  fillIn(newCard);
  save();
  await within(dialog).findByRole("alert");
  await waitFor(() => expect(saveButton()).toBeEnabled());

  save();

  await closed();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("does not carry a failure over to the next dialog", async () => {
  serve([visa]);
  post.mockRejectedValue(new Error("down"));
  render(<Cards />);
  const dialog = await openNew();
  fillIn(newCard);
  save();
  await within(dialog).findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  await closed();

  await openNew();

  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("reports on the page a save that fails after the dialog was cancelled", async () => {
  serve([visa]);
  let fail = () => {};
  post.mockReturnValue(
    new Promise<void>((_resolve, reject) => {
      fail = () => reject(new Error("down"));
    })
  );
  render(<Cards />);
  await openNew();
  fillIn(newCard);
  save();
  await waitFor(() => expect(post).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  await closed();

  fail();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No se pudo crear la tarjeta."
  );
});

it.each(["Nombre", "Banco", "Últimos 4"])(
  "does not save a blank %s",
  async (label) => {
    serve([visa]);
    render(<Cards />);
    await openNew();
    fillIn({ ...newCard, [label]: "   " });

    save();

    expect(await screen.findByText("Requerido")).toBeInTheDocument();
    expect(field(label)).toHaveClass("is-invalid");
    expect(post).not.toHaveBeenCalled();
  }
);

it("saves without a franchise, and without stray spaces", async () => {
  serve([visa]);
  render(<Cards />);
  await openNew();
  fillIn({ ...newCard, Nombre: " Ahorros ", Franquicia: "" });

  save();

  await closed();
  expect(post.mock.calls[0][1]).toMatchObject({
    name: "Ahorros",
    franchise: "",
  });
});

it("closes the dialog when the save worked but reading the list again did not", async () => {
  serve([visa]);
  render(<Cards />);
  await openNew();
  fillIn(newCard);
  get.mockRejectedValue(new Error("down"));

  save();

  await closed();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Se guardó, pero no se pudo actualizar la lista."
  );
});

it("does not create the card twice on a second click", async () => {
  serve([visa]);
  let answer = () => {};
  post.mockReturnValue(
    new Promise<void>((resolve) => {
      answer = resolve;
    })
  );
  render(<Cards />);
  await openNew();
  fillIn(newCard);

  save();
  await waitFor(() => expect(saveButton()).toBeDisabled());
  save();
  answer();

  await closed();
  expect(post).toHaveBeenCalledTimes(1);
});

it.each([
  ["new", openNew],
  ["edit", () => openEdit("VISA BdO")],
])("drops an old error when the %s dialog opens", async (_name, open) => {
  serve([visa]);
  render(<Cards />);
  await screen.findByText("VISA BdO");
  get.mockRejectedValue(new Error("down"));
  showHidden();
  await screen.findByRole("alert");

  await open();

  expect(
    screen.queryByText(/No se pudieron consultar/)
  ).not.toBeInTheDocument();
});

it("starts an empty form after cancelling an edit", async () => {
  serve([visa]);
  render(<Cards />);
  await openEdit("VISA BdO");
  type("Nombre", "a medias");
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  await closed();

  await openNew();

  expect(field("Nombre")).toHaveValue("");
  expect(field("Día de corte")).toHaveValue(null);
  expect(patch).not.toHaveBeenCalled();
});

it("offers no new card until the list is known", async () => {
  get.mockRejectedValue(new Error("down"));
  render(<Cards />);
  await screen.findByRole("button", { name: "Reintentar" });

  expect(screen.getByRole("button", { name: "Nueva" })).toBeDisabled();
});

const hide = async (name = "VISA BdO") => {
  await screen.findByText(name);
  fireEvent.click(screen.getByRole("button", { name: `Ocultar ${name}` }));
};

const owed = { creditCardId: 1, amount: 1250000 };
const payment: Partial<Expense> = {
  id: 40,
  name: "Pago VISA BdO",
  frequency: Frequency.MONTHLY,
  projectable: true,
  endAt: null as unknown as string,
  paymentForCreditCardId: 1,
};

const paymentWarning =
  /Todavía tiene un pago declarado este mes por \$\s1\.250\.000\. Esconderla no lo cancela\./;
const expenseWarning =
  "«Pago VISA BdO» se seguirá proyectando cada mes. Si ya no vas a pagarla, dale de baja en Gastos.";

const confirmHide = () =>
  fireEvent.click(screen.getByRole("button", { name: "Ocultar" }));

const hiddenWith = async (archived: boolean, id = 1) => {
  await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
  expect(patch.mock.calls[0][0]).toMatch(new RegExp(`/credit-cards/${id}$`));
  expect(patch.mock.calls[0][1]).toStrictEqual({ archived });
};

it("warns, with the amount, about a payment still declared this month", async () => {
  serve([visa], { cardPayments: [owed] });
  render(<Cards />);

  await hide();

  const dialog = await screen.findByRole("dialog");
  expect(dialog).toHaveTextContent(paymentWarning);
  expect(dialog).not.toHaveTextContent("proyectando");
  expect(patch).not.toHaveBeenCalled();
  const today = new Date();
  expect(get.mock.calls.map(([url]) => url)).toContainEqual(
    expect.stringMatching(
      new RegExp(
        `/api/budget/${today.getFullYear()}/${today.getMonth() + 1}$`
      )
    )
  );
});

it("warns, with its name, about an expense that pays the card", async () => {
  serve([visa], { expenses: [payment] });
  render(<Cards />);

  await hide();

  const dialog = await screen.findByRole("dialog");
  expect(dialog).toHaveTextContent(expenseWarning);
  expect(dialog).not.toHaveTextContent("pago declarado");
  expect(patch).not.toHaveBeenCalled();
});

it("shows both warnings at once, and hides the card on confirming", async () => {
  serve([visa], { cardPayments: [owed], expenses: [payment] });
  render(<Cards />);
  await hide();
  const dialog = await screen.findByRole("dialog");
  expect(dialog).toHaveTextContent(paymentWarning);
  expect(dialog).toHaveTextContent(expenseWarning);

  confirmHide();

  await closed();
  await hiddenWith(true);
});

it("hides nothing when the warning is cancelled", async () => {
  serve([visa], { cardPayments: [owed] });
  render(<Cards />);
  await hide();
  await screen.findByRole("dialog");

  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

  await closed();
  expect(patch).not.toHaveBeenCalled();
});

it("hides without asking when nothing would be left behind", async () => {
  serve([visa], {
    // Another card's debt and expense, and nothing left to pay on this one.
    cardPayments: [
      { creditCardId: 1, amount: 0 },
      { creditCardId: 2, amount: 90000 },
    ],
    expenses: [{ ...payment, paymentForCreditCardId: 2 }],
  });
  render(<Cards />);

  await hide();

  await hiddenWith(true);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it.each<[string, Partial<Expense>]>([
  ["has ended", { endAt: "2020-01-31" }],
  ["ends this month", { endAt: `${getDateFormatToApi(new Date())}-28` }],
  ["happens only once", { frequency: Frequency.ONE_TIME }],
  ["is left out of the projection", { projectable: false }],
])("does not warn about an expense that %s", async (_why, over) => {
  serve([visa], { expenses: [{ ...payment, ...over }] });
  render(<Cards />);

  await hide();

  await hiddenWith(true);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("warns about an expense that ends in a later month", async () => {
  serve([visa], { expenses: [{ ...payment, endAt: "2999-01-31" }] });
  render(<Cards />);

  await hide();

  expect(await screen.findByRole("dialog")).toHaveTextContent(expenseWarning);
});

it.each([
  ["/api/budget/", "No se pudo comprobar si tiene un pago declarado este mes."],
  ["/api/expenses", "No se pudo comprobar si hay un gasto que la paga."],
])(
  "says so, and still lets the card be hidden, when %s fails",
  async (route, notice) => {
    serve([visa]);
    const answer = get.getMockImplementation()!;
    get.mockImplementation((url: string, config) =>
      url.includes(route)
        ? Promise.reject(new Error("down"))
        : answer(url, config)
    );
    render(<Cards />);

    await hide();

    expect(await screen.findByRole("dialog")).toHaveTextContent(notice);
    confirmHide();
    await closed();
    await hiddenWith(true);
  }
);

it("warns about an expense that does not say whether it is projected", async () => {
  const { projectable, ...unsaid } = payment;
  serve([visa], { expenses: [unsaid] });
  render(<Cards />);

  await hide();

  expect(await screen.findByRole("dialog")).toHaveTextContent(expenseWarning);
});

const proxyPage = "<html>502 Bad Gateway</html>";

it.each<[string, unknown, string]>([
  [
    "/api/budget/",
    {},
    "No se pudo comprobar si tiene un pago declarado este mes.",
  ],
  [
    "/api/budget/",
    null,
    "No se pudo comprobar si tiene un pago declarado este mes.",
  ],
  [
    "/api/expenses",
    proxyPage,
    "No se pudo comprobar si hay un gasto que la paga.",
  ],
])(
  "treats an unreadable answer from %s (%j) as a failed check",
  async (route, body, notice) => {
    serve([visa]);
    const answer = get.getMockImplementation()!;
    get.mockImplementation((url: string, config) =>
      url.includes(route)
        ? Promise.resolve({ data: body })
        : answer(url, config)
    );
    render(<Cards />);

    await hide();

    expect(await screen.findByRole("dialog")).toHaveTextContent(notice);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await closed();
    expect(
      screen.getByRole("button", { name: "Ocultar VISA BdO" })
    ).toBeEnabled();
    expect(patch).not.toHaveBeenCalled();
  }
);

it("restores a hidden card without asking or checking anything", async () => {
  serve([visa, hidden], {
    cardPayments: [{ creditCardId: 3, amount: 5000 }],
    expenses: [{ ...payment, paymentForCreditCardId: 3 }],
  });
  render(<Cards />);
  await screen.findByText("VISA BdO");
  showHidden();
  await screen.findByText("MASTER vieja");
  expect(
    screen.queryByRole("button", { name: "Ocultar MASTER vieja" })
  ).not.toBeInTheDocument();
  get.mockClear();

  fireEvent.click(
    screen.getByRole("button", { name: "Recuperar MASTER vieja" })
  );

  await hiddenWith(false, 3);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  // Only the list is read again.
  await waitFor(() => expect(get).toHaveBeenCalled());
  expect(get.mock.calls.map(([url]) => url)).toEqual([
    expect.stringMatching(/\/credit-cards$/),
  ]);
});

it("keeps the warning open when hiding fails, showing the failure inside it", async () => {
  serve([visa], { cardPayments: [owed] });
  patch.mockRejectedValue(new Error("down"));
  render(<Cards />);
  await hide();
  const dialog = await screen.findByRole("dialog");

  confirmHide();

  expect(
    await within(dialog).findByText("No se pudo ocultar la tarjeta.")
  ).toBeInTheDocument();
  expect(screen.getAllByText("No se pudo ocultar la tarjeta.")).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  await closed();
  await hide();

  expect(await screen.findByRole("dialog")).not.toHaveTextContent(
    "No se pudo ocultar la tarjeta."
  );
});

it("does not ask twice while the first check is on its way", async () => {
  serve([visa]);
  render(<Cards />);
  await screen.findByText("VISA BdO");
  get.mockReturnValue(new Promise(() => {}));

  await hide();

  expect(
    screen.getByRole("button", { name: "Ocultar VISA BdO" })
  ).toBeDisabled();
});

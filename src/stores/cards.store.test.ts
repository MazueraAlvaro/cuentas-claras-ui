import axios from "axios";
import { useCardsStore } from "./cards.store";
import {
  CreateCreditCardDTO,
  CreditCard,
} from "../interfaces/creditCard.interface";

jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

const get = axios.get as unknown as jest.Mock;
const post = axios.post as unknown as jest.Mock;
const patch = axios.patch as unknown as jest.Mock;

const dto: CreateCreditCardDTO = {
  name: "Visa Oro",
  bank: "Banco de Occidente",
  franchise: "visa",
  lastDigits: "1234",
  limit: 5000000,
  closingDay: 15,
};
const card: CreditCard = {
  ...dto,
  id: 3,
  isAccount: false,
  archivedAt: null,
};

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  patch.mockReset();
  useCardsStore.getState().reset();
});

it("loads the active cards without sending any parameter", async () => {
  get.mockResolvedValue({ data: [card] });

  await useCardsStore.getState().loadCards(false);

  expect(get.mock.calls[0][0]).toMatch(/\/api\/transactions\/credit-cards$/);
  expect(get.mock.calls[0][1]).toBeUndefined();
  expect(useCardsStore.getState().cards).toEqual([card]);
});

it("asks for the archived cards with includeArchived=true", async () => {
  get.mockResolvedValue({ data: [card] });

  await useCardsStore.getState().loadCards(true);

  expect(get.mock.calls[0][1]).toEqual({ params: { includeArchived: "true" } });
});

it("creates a card and reads the list again", async () => {
  post.mockResolvedValue({ data: card });
  get.mockResolvedValue({ data: [card] });

  await expect(useCardsStore.getState().createCard(dto)).resolves.toBe(true);

  expect(post.mock.calls[0][0]).toMatch(/\/api\/transactions\/credit-cards$/);
  expect(post.mock.calls[0][1]).toEqual(dto);
  expect(useCardsStore.getState().cards).toEqual([card]);
});

it("updates a card and reads the list again", async () => {
  patch.mockResolvedValue({});
  get.mockResolvedValue({ data: [card] });

  await expect(
    useCardsStore.getState().updateCard(3, { limit: 1 })
  ).resolves.toBe(true);

  expect(patch.mock.calls[0][0]).toMatch(
    /\/api\/transactions\/credit-cards\/3$/
  );
  expect(patch.mock.calls[0][1]).toEqual({ limit: 1 });
  expect(get).toHaveBeenCalledTimes(1);
});

it.each([true, false])(
  "patches archived=%s and reloads with the same filter",
  async (archived) => {
    get.mockResolvedValue({ data: [card] });
    patch.mockResolvedValue({});
    await useCardsStore.getState().loadCards(true);

    await expect(
      useCardsStore.getState().setArchived(3, archived)
    ).resolves.toBe(true);

    expect(patch.mock.calls[0][0]).toMatch(
      /\/api\/transactions\/credit-cards\/3$/
    );
    expect(patch.mock.calls[0][1]).toEqual({ archived });
    expect(get.mock.calls[1][1]).toEqual({
      params: { includeArchived: "true" },
    });
  }
);

it("leaves cards unknown when the first load fails", async () => {
  get.mockRejectedValue(new Error("Network Error"));

  await useCardsStore.getState().loadCards(false);

  expect(useCardsStore.getState().cards).toBeNull();
  expect(useCardsStore.getState().error).toMatch(/No se pudieron consultar/);
});

it("keeps the whole list when a reload fails", async () => {
  useCardsStore.setState({ cards: [card] });
  get.mockRejectedValue(new Error("Network Error"));

  await useCardsStore.getState().loadCards(false);

  expect(useCardsStore.getState().cards).toEqual([card]);
  expect(useCardsStore.getState().error).toMatch(/No se pudieron consultar/);
});

it("reports success when the change is saved but the reload fails", async () => {
  useCardsStore.setState({ cards: [card] });
  post.mockResolvedValue({ data: card });
  get.mockRejectedValue(new Error("Network Error"));

  await expect(useCardsStore.getState().createCard(dto)).resolves.toBe(true);

  expect(useCardsStore.getState().cards).toEqual([card]);
  expect(useCardsStore.getState().error).toBe(
    "Se guardó, pero no se pudo actualizar la lista."
  );
});

it.each([
  ["createCard", () => useCardsStore.getState().createCard(dto), /crear/],
  [
    "updateCard",
    () => useCardsStore.getState().updateCard(3, { limit: 1 }),
    /guardar/,
  ],
  [
    "setArchived",
    () => useCardsStore.getState().setArchived(3, true),
    /ocultar/,
  ],
  [
    "setArchived (restore)",
    () => useCardsStore.getState().setArchived(3, false),
    /restaurar/,
  ],
])("%s: says what failed and keeps the list", async (_, run, message) => {
  useCardsStore.setState({ cards: [card] });
  post.mockRejectedValue(new Error("Network Error"));
  patch.mockRejectedValue(new Error("Network Error"));

  await expect(run()).resolves.toBe(false);

  expect(useCardsStore.getState().cards).toEqual([card]);
  expect(useCardsStore.getState().error).toMatch(message);
  expect(get).not.toHaveBeenCalled();
});

it("ignores an answer that arrives after a newer one", async () => {
  let answerOld: (value: unknown) => void = () => {};
  get.mockReturnValueOnce(new Promise((resolve) => (answerOld = resolve)));
  get.mockResolvedValueOnce({ data: [] });

  const old = useCardsStore.getState().loadCards(true);
  await useCardsStore.getState().loadCards(false);
  answerOld({ data: [card] });
  await old;

  expect(useCardsStore.getState().cards).toEqual([]);
});

it("forgets the cards, the error and the filter on reset", async () => {
  get.mockResolvedValue({ data: [card] });
  patch.mockResolvedValue({});
  await useCardsStore.getState().loadCards(true);
  useCardsStore.setState({ error: "algo" });

  useCardsStore.getState().reset();

  expect(useCardsStore.getState().cards).toBeNull();
  expect(useCardsStore.getState().error).toBeNull();
  await useCardsStore.getState().setArchived(3, false);
  expect(get.mock.calls[1][1]).toBeUndefined();
});

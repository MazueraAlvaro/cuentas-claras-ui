import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Settings } from "./Settings";
import { useChannelsStore } from "../../stores/channels.store";

jest.mock("../../stores/channels.store", () => {
  const { create } = jest.requireActual("zustand");
  return { useChannelsStore: create(() => ({})) };
});

const loadChannels = jest.fn();
const createLinkToken = jest.fn();
const disconnect = jest.fn();
const reset = jest.fn();

const NOW = new Date("2026-12-23T19:00:00.000Z");
const LINK = "https://t.me/cuentas_bot?start=ABCDE23456";

const token = {
  code: "ABCDE23456",
  link: LINK,
  expiresAt: "2026-12-23T19:10:00.000Z",
  expiresInSeconds: 600,
};

const connected = [{ id: 7, channel: "TELEGRAM", chatId: "998877665" }];

const seed = (over: object = {}) =>
  useChannelsStore.setState({
    channels: [],
    error: null,
    loadChannels,
    createLinkToken,
    disconnect,
    reset,
    ...over,
  });

const connectButton = () =>
  screen.queryByRole("button", { name: "Conectar con Telegram" });

const generate = async () => {
  fireEvent.click(
    screen.getByRole("button", { name: "Conectar con Telegram" })
  );
  await flush();
};

// Lets the mocked request resolve and the screen render its answer.
const flush = () => act(() => Promise.resolve());

const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

let open: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
  open = jest.spyOn(window, "open").mockImplementation(() => null);
  loadChannels.mockReset();
  createLinkToken.mockReset().mockResolvedValue(token);
  disconnect.mockReset();
  reset.mockReset();
  seed();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it("offers to connect when there is no linked channel", () => {
  render(<Settings />);

  expect(connectButton()).toBeInTheDocument();
  expect(loadChannels).toHaveBeenCalledTimes(1);
  expect(createLinkToken).not.toHaveBeenCalled();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("shows the link and the grouped code only after asking, without opening Telegram", async () => {
  render(<Settings />);

  await generate();

  expect(createLinkToken).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("link", { name: "Abrir Telegram" })).toHaveAttribute(
    "href",
    LINK
  );
  expect(screen.getByText("/vincular ABCDE-23456")).toBeInTheDocument();
  expect(connectButton()).not.toBeInTheDocument();
  expect(open).not.toHaveBeenCalled();
});

it("counts down the time left on the code", async () => {
  render(<Settings />);
  await generate();

  expect(screen.getByText("Quedan 10:00")).toBeInTheDocument();
  advance(12_000);
  expect(screen.getByText("Quedan 9:48")).toBeInTheDocument();
});

it("shows the code with no countdown when the duration is missing", async () => {
  createLinkToken.mockResolvedValue({ ...token, expiresInSeconds: undefined });
  render(<Settings />);
  await generate();

  advance(10 * 60_000);

  expect(screen.getByRole("link", { name: "Abrir Telegram" })).toHaveAttribute(
    "href",
    LINK
  );
  expect(screen.getByText("/vincular ABCDE-23456")).toBeInTheDocument();
  expect(screen.queryByText(/Quedan|NaN/)).not.toBeInTheDocument();
});

it("replaces an expired code with the way to get another", async () => {
  render(<Settings />);
  await generate();

  advance(10 * 60_000);

  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(screen.queryByText(/ABCDE/)).not.toBeInTheDocument();
  expect(screen.getByText("El código venció.")).toBeInTheDocument();

  createLinkToken.mockResolvedValue({
    ...token,
    code: "ZZZZZ99999",
    expiresAt: "2026-12-23T19:20:00.000Z",
  });
  fireEvent.click(screen.getByRole("button", { name: "Generar otro código" }));
  await flush();

  expect(screen.getByText("/vincular ZZZZZ-99999")).toBeInTheDocument();
  expect(screen.queryByText("El código venció.")).not.toBeInTheDocument();
});

it("does not ask for a second code while the first is on its way", async () => {
  createLinkToken.mockReturnValue(new Promise(() => {}));
  render(<Settings />);

  await generate();
  await generate();

  expect(createLinkToken).toHaveBeenCalledTimes(1);
});

it("shows the connected state and never the chat id", () => {
  seed({ channels: connected });

  const { container } = render(<Settings />);

  expect(screen.getByText("Tu Telegram está conectado.")).toBeInTheDocument();
  expect(connectButton()).not.toBeInTheDocument();
  expect(container.innerHTML).not.toContain("998877665");

  fireEvent.click(screen.getByRole("button", { name: "Desconectar" }));
  expect(disconnect).toHaveBeenCalledWith(7);
});

it("asks again when the window regains focus, until it unmounts", () => {
  const { unmount } = render(<Settings />);

  act(() => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(loadChannels).toHaveBeenCalledTimes(2);

  unmount();
  window.dispatchEvent(new Event("focus"));
  expect(loadChannels).toHaveBeenCalledTimes(2);
  expect(reset).toHaveBeenCalled();
});

it("drops the used code once the chat is linked", async () => {
  render(<Settings />);
  await generate();

  act(() => seed({ channels: connected }));
  expect(screen.queryByText(/ABCDE/)).not.toBeInTheDocument();

  // Disconnecting afterwards must not bring the spent code back.
  act(() => seed({ channels: [] }));
  expect(screen.queryByText(/ABCDE/)).not.toBeInTheDocument();
  expect(connectButton()).toBeInTheDocument();
});

it("offers nothing to connect until it knows the current state", () => {
  seed({ channels: null });

  render(<Settings />);

  expect(screen.getByRole("status")).toBeInTheDocument();
  expect(connectButton()).not.toBeInTheDocument();
});

it("lets the person retry when the state could not be loaded", () => {
  seed({ channels: null, error: "No se pudo" });

  render(<Settings />);
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(screen.getByRole("alert")).toHaveTextContent("No se pudo");
  expect(loadChannels).toHaveBeenCalledTimes(2);
  expect(connectButton()).not.toBeInTheDocument();
});

it.each([
  ["fast", 60 * 60_000],
  ["slow", -60 * 60_000],
])(
  "counts the ten minutes when the device clock is an hour %s",
  async (_, skew) => {
    jest.setSystemTime(NOW.getTime() + skew);
    render(<Settings />);
    await generate();

    expect(screen.getByText("Quedan 10:00")).toBeInTheDocument();
    advance(10 * 60_000 - 1000);
    expect(screen.getByText("Quedan 0:01")).toBeInTheDocument();
    advance(1000);
    expect(screen.getByText("El código venció.")).toBeInTheDocument();
  }
);

it("starts counting when the code is asked for, not when it arrives", async () => {
  let answer: (value: unknown) => void = () => {};
  createLinkToken.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  render(<Settings />);

  await generate();
  advance(5000);
  answer(token);
  await flush();

  expect(screen.getByText("Quedan 9:55")).toBeInTheDocument();
});

const showPage = (state: "visible" | "hidden") => {
  jest.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
};

it("asks again when the page becomes visible, until it unmounts", () => {
  const { unmount } = render(<Settings />);

  showPage("hidden");
  expect(loadChannels).toHaveBeenCalledTimes(1);
  showPage("visible");
  expect(loadChannels).toHaveBeenCalledTimes(2);

  unmount();
  showPage("visible");
  expect(loadChannels).toHaveBeenCalledTimes(2);
});

it("lets the person check again by hand while the code is showing", async () => {
  render(<Settings />);
  await generate();

  fireEvent.click(screen.getByRole("button", { name: "Comprobar de nuevo" }));

  expect(loadChannels).toHaveBeenCalledTimes(2);
});

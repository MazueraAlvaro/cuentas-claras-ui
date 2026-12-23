import axios from "axios";
import { useChannelsStore } from "./channels.store";
import { UserChannel } from "../interfaces/channels.interface";

jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));

const get = axios.get as unknown as jest.Mock;
const post = axios.post as unknown as jest.Mock;
const del = axios.delete as unknown as jest.Mock;

const channel: UserChannel = { id: 7, channel: "TELEGRAM" };

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  del.mockReset();
  useChannelsStore.getState().reset();
});

it("loads the linked channels", async () => {
  get.mockResolvedValue({ data: [channel] });

  await useChannelsStore.getState().loadChannels();

  expect(get.mock.calls[0][0]).toContain("/api/transactions/channels");
  expect(useChannelsStore.getState().channels).toEqual([channel]);
});

it("asks for a Telegram code sending only the channel, as a string", async () => {
  const token = {
    code: "ABCDE23456",
    link: "l",
    expiresAt: "e",
    expiresInSeconds: 600,
  };
  post.mockResolvedValue({ data: token });

  await expect(useChannelsStore.getState().createLinkToken()).resolves.toEqual(
    token
  );

  expect(post.mock.calls[0][0]).toContain(
    "/api/transactions/channels/link-tokens"
  );
  expect(post.mock.calls[0][1]).toEqual({ channel: "TELEGRAM" });
});

it("reports a failed code request in Spanish", async () => {
  post.mockRejectedValue(new Error("Network Error"));

  await expect(
    useChannelsStore.getState().createLinkToken()
  ).resolves.toBeNull();

  expect(useChannelsStore.getState().error).toBe(
    "No se pudo generar el código."
  );
});

it("deletes a channel and reads the list again", async () => {
  del.mockResolvedValue({});
  get.mockResolvedValue({ data: [] });

  await useChannelsStore.getState().disconnect(7);

  expect(del.mock.calls[0][0]).toContain("/api/transactions/channels/7");
  expect(useChannelsStore.getState().channels).toEqual([]);
});

it("keeps the channel and says so when disconnecting fails", async () => {
  useChannelsStore.setState({ channels: [channel] });
  del.mockRejectedValue(new Error("Network Error"));

  await useChannelsStore.getState().disconnect(7);

  expect(useChannelsStore.getState().channels).toEqual([channel]);
  expect(useChannelsStore.getState().error).toMatch(/No se pudo desconectar/);
});

it("ignores an answer that arrives after a newer one", async () => {
  let answerOld: (value: unknown) => void = () => {};
  get.mockReturnValueOnce(new Promise((resolve) => (answerOld = resolve)));
  get.mockResolvedValueOnce({ data: [] });

  const old = useChannelsStore.getState().loadChannels();
  await useChannelsStore.getState().loadChannels();
  answerOld({ data: [channel] });
  await old;

  expect(useChannelsStore.getState().channels).toEqual([]);
});

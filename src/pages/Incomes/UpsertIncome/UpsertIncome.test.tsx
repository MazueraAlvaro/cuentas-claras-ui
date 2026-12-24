import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { UpsertIncome } from "./UpsertIncome";
import { Frequency } from "../../../interfaces/frequency.enum";

jest.mock("axios", () => {
  const request = jest.fn();
  return {
    __esModule: true,
    default: Object.assign(request, { get: jest.fn() }),
  };
});

const request = axios as unknown as jest.Mock;
const get = axios.get as unknown as jest.Mock;

const otro = { id: 4, name: "Otro", description: "Otros Ingresos" };

const renderUpsert = async () => {
  get.mockResolvedValue({ data: [otro] });
  request.mockResolvedValue({ data: { id: 9 } });
  const { container } = render(
    <UpsertIncome
      show
      income={null}
      setShow={jest.fn()}
      onSuccess={jest.fn()}
    />,
  );
  await screen.findByText("Otro");

  // Fields like startAt and anchorMonth only appear after the frequency
  // changes, so each one is waited for instead of queried straight away.
  const set = async (name: string, value: string) => {
    const field = await waitFor(() => {
      const found = document.querySelector<HTMLElement>(`[name="${name}"]`);
      if (!found) throw new Error(`no hay campo ${name}`);
      return found;
    });
    fireEvent.change(field, { target: { name, value } });
  };

  const fill = async () => {
    await set("name", "Préstamo del compadre");
    await set("amount", "3000000");
    await set("incomeType", "4");
  };

  const save = () =>
    fireEvent.click(screen.getByRole("button", { name: /guardar/i }));

  return { container, set, fill, save };
};

const sentBody = () => request.mock.calls[0][1].data;

describe("UpsertIncome", () => {
  beforeEach(() => jest.clearAllMocks());

  // The API's ValidationPipe runs without transform, so "" reaches @IsEnum and
  // is rejected, and a null would reach a NOT NULL column with a server-side
  // default. An unset frequency has to be left out of the payload entirely.
  it("omite frequency del cuerpo cuando no se eligió ninguna", async () => {
    const { fill, save } = await renderUpsert();

    await fill();
    save();

    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(sentBody()).not.toHaveProperty("frequency");
  });

  it("manda la frecuencia elegida tal cual", async () => {
    const { fill, set, save } = await renderUpsert();

    await fill();
    await set("frequency", Frequency.ONE_TIME);
    await set("startAt", "2026-12-01");
    save();

    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(sentBody()).toMatchObject({
      frequency: Frequency.ONE_TIME,
      startAt: "2026-12-01",
    });
  });

  // A select hands back a string; @IsInt would reject "6".
  it("manda anchorMonth como número, no como cadena", async () => {
    const { fill, set, save } = await renderUpsert();

    await fill();
    await set("frequency", Frequency.SEMIANNUAL);
    await set("anchorMonth", "6");
    save();

    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(sentBody().anchorMonth).toBe(6);
  });

  it("manda anchorMonth nulo cuando la periodicidad no lo necesita", async () => {
    const { fill, set, save } = await renderUpsert();

    await fill();
    await set("frequency", Frequency.MONTHLY);
    save();

    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(sentBody().anchorMonth).toBeNull();
  });
});

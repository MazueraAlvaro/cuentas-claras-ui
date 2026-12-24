import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { IncomeForm } from "./IncomeForm";
import { Income } from "../../../interfaces/incomes.interface";
import {
  FREQUENCY_LABELS,
  Frequency,
} from "../../../interfaces/frequency.enum";

jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

const get = axios.get as unknown as jest.Mock;

const otro = { id: 4, name: "Otro", description: "Otros Ingresos" };

const incomeWith = (over: Partial<Income> = {}): Income => ({
  id: 8,
  name: "Prima EPAM",
  description: "",
  amount: 9000000,
  isRecurring: true,
  startAt: "2026-06-01",
  endAt: "",
  incomeType: otro,
  frequency: Frequency.SEMIANNUAL,
  anchorMonth: 6,
  projectable: true,
  ...over,
});

const renderForm = async (income: Income | null) => {
  get.mockResolvedValue({ data: [otro] });
  const onSubmit = jest.fn().mockResolvedValue(true);
  const { container } = render(
    <IncomeForm income={income} onSubmit={onSubmit} />,
  );
  await screen.findByText("Otro");

  const field = (name: string) =>
    container.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[name="${name}"]`,
    );
  const set = (name: string, value: string) =>
    fireEvent.change(field(name)!, { target: { name, value } });

  return {
    onSubmit,
    field,
    set,
    submit: () => fireEvent.submit(container.querySelector("form")!),
  };
};

describe("IncomeForm", () => {
  beforeEach(() => jest.clearAllMocks());

  // Without a frequency selector the API stores its own default, MONTHLY, and
  // occursInMonth ignores isRecurring — so a one-off income silently repeats
  // every month forever, telling the owner he has money he does not have.
  describe("periodicidad", () => {
    it("ofrece las seis periodicidades", async () => {
      const { field } = await renderForm(null);

      const options = Array.from(
        (field("frequency") as HTMLSelectElement).options,
      );
      expect(options.map((o) => o.value)).toEqual([
        "",
        ...Object.values(Frequency),
      ]);
      expect(options.map((o) => o.text)).toEqual([
        "Sin definir",
        ...Object.values(Frequency).map((f) => FREQUENCY_LABELS[f]),
      ]);
    });

    it("manda la periodicidad elegida al guardar", async () => {
      const { onSubmit, set, submit } = await renderForm(null);

      set("name", "Préstamo del compadre");
      set("amount", "3000000");
      set("incomeType", "4");
      set("frequency", Frequency.ONE_TIME);
      set("startAt", "2026-12-01");
      submit();

      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      expect(onSubmit.mock.calls[0][0]).toMatchObject({
        name: "Préstamo del compadre",
        amount: 3000000,
        frequency: Frequency.ONE_TIME,
        startAt: "2026-12-01",
      });
    });

    it("muestra la periodicidad guardada al editar", async () => {
      const { field } = await renderForm(incomeWith());

      expect((field("frequency") as HTMLSelectElement).value).toBe(
        Frequency.SEMIANNUAL,
      );
      expect((field("anchorMonth") as HTMLSelectElement).value).toBe("6");
    });
  });

  // ONE_TIME is pinned to the month of its startAt: without one it occurs in
  // no month at all, which is how "Bono EPAM" ended up never counting.
  describe("fecha de inicio", () => {
    it("pide fecha de inicio para una periodicidad de única vez", async () => {
      const { onSubmit, set, submit } = await renderForm(null);

      set("name", "Bono");
      set("amount", "1200000");
      set("incomeType", "4");
      set("frequency", Frequency.ONE_TIME);
      submit();

      expect(await screen.findByText("Requerido")).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("muestra el campo de inicio aunque no sea recurrente, si es de única vez", async () => {
      const { field, set } = await renderForm(null);

      expect(field("startAt")).toBeNull();

      set("frequency", Frequency.ONE_TIME);

      await waitFor(() => expect(field("startAt")).not.toBeNull());
    });
  });

  // Every cadence but MONTHLY and ONE_TIME needs an anchor: the API cannot
  // tell which month of the cycle it falls in without one.
  describe("mes de referencia", () => {
    it("lo pide para una periodicidad semestral", async () => {
      const { field, set } = await renderForm(null);

      expect(field("anchorMonth")).toBeNull();

      set("frequency", Frequency.SEMIANNUAL);

      await waitFor(() => expect(field("anchorMonth")).not.toBeNull());
    });

    it("no lo pide para mensual ni para única vez", async () => {
      const { field, set } = await renderForm(null);

      for (const frequency of [Frequency.MONTHLY, Frequency.ONE_TIME]) {
        set("frequency", frequency);
        await waitFor(() => expect(field("anchorMonth")).toBeNull());
      }
    });
  });

  describe("proyectar", () => {
    it("deja apagar la proyección de un ingreso que ya no entra", async () => {
      const { onSubmit, field, submit } = await renderForm(incomeWith());

      fireEvent.click(field("projectable")!);
      submit();

      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      expect(onSubmit.mock.calls[0][0]).toMatchObject({ projectable: false });
    });
  });
});

// A factory mock, not jest.mock("axios") on its own: building an automock
// makes Jest load the real axios, and CRA 5 does not transform its ESM build.
jest.mock("axios", () => ({ __esModule: true, default: { get: jest.fn() } }));

import axios from "axios";
import { useBudgetStore } from "./budget.store";
import { BudgetYear } from "../interfaces/budget.interface";

const mockedGet = axios.get as unknown as jest.Mock;

const emptyYear: BudgetYear = {
  year: 2027,
  openingBalance: null,
  months: [],
};

describe("useBudgetStore", () => {
  beforeEach(() => {
    mockedGet.mockReset();
    useBudgetStore.setState({
      year: null,
      month: null,
      loading: false,
      error: null,
    });
  });

  it("loads a year and clears the error", async () => {
    mockedGet.mockResolvedValue({ data: emptyYear });

    await useBudgetStore.getState().loadYear(2027);

    const state = useBudgetStore.getState();
    expect(state.year).toEqual(emptyYear);
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
    expect(mockedGet.mock.calls[0][0]).toContain("/api/budget/2027");
  });

  it("loads a month", async () => {
    mockedGet.mockResolvedValue({ data: { year: 2027, month: 4 } });

    await useBudgetStore.getState().loadMonth(2027, 4);

    expect(useBudgetStore.getState().month).toEqual({ year: 2027, month: 4 });
    expect(mockedGet.mock.calls[0][0]).toContain("/api/budget/2027/4");
  });

  // The failure that matters is not the message, it is the spinner: a screen
  // stuck loading forever tells the owner nothing at all.
  it("keeps the API message and stops loading when the year is out of range", async () => {
    mockedGet.mockRejectedValue({
      response: { data: { message: "year must be between 2000 and 2100" } },
    });

    // Seeded on purpose: asserting `year` is null from an empty store proves
    // nothing, because `beforeEach` already emptied it. A failed load LEAVES
    // the last good year in place, and the screens are what must not show it —
    // they render only when `year.year` is the year they asked for.
    useBudgetStore.setState({
      year: { year: 2027, openingBalance: null, months: [] },
    });

    await useBudgetStore.getState().loadYear(1999);

    const state = useBudgetStore.getState();
    expect(state.loading).toBe(false);
    expect(state.error).toContain("year must be between");
    expect(state.year?.year).toBe(2027);
  });

  it("falls back to a generic message when the API sends none", async () => {
    mockedGet.mockRejectedValue(new Error("Network Error"));

    await useBudgetStore.getState().loadMonth(2027, 4);

    const state = useBudgetStore.getState();
    expect(state.loading).toBe(false);
    expect(state.error).toBeTruthy();
  });

  it("clears a stale error when a later load succeeds", async () => {
    useBudgetStore.setState({ error: "boom" });
    mockedGet.mockResolvedValue({ data: emptyYear });

    await useBudgetStore.getState().loadYear(2027);

    expect(useBudgetStore.getState().error).toBeNull();
  });
});

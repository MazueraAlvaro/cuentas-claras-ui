// Mirrors src/enums/frequency.enum.ts in the API. The values are sent to the
// server verbatim, so they must stay identical on both sides.
export enum Frequency {
  MONTHLY = "MONTHLY",
  BIMONTHLY = "BIMONTHLY",
  QUARTERLY = "QUARTERLY",
  SEMIANNUAL = "SEMIANNUAL",
  ANNUAL = "ANNUAL",
  ONE_TIME = "ONE_TIME",
}

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  [Frequency.MONTHLY]: "Mensual",
  [Frequency.BIMONTHLY]: "Bimestral",
  [Frequency.QUARTERLY]: "Trimestral",
  [Frequency.SEMIANNUAL]: "Semestral",
  [Frequency.ANNUAL]: "Anual",
  [Frequency.ONE_TIME]: "Única vez",
};

// MONTHLY and ONE_TIME need no anchor month; every other cadence does, because
// the API cannot tell which month of the cycle the expense falls in without it.
export const needsAnchorMonth = (frequency?: Frequency | "" | null): boolean =>
  !!frequency &&
  frequency !== Frequency.MONTHLY &&
  frequency !== Frequency.ONE_TIME;

export const MONTH_LABELS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

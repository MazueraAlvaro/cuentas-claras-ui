import React, { useEffect } from "react";
import { Alert, Card, Spinner, Table } from "react-bootstrap";
import { Link, useNavigate, useParams } from "react-router-dom";
import { MonthPicker } from "../../../components/MonthPicker";
import { useBudgetStore } from "../../../stores/budget.store";
import { hasProjectedMonths } from "../../../utils/budget.util";
import { currencyFormat } from "../../../utils/currency-format";
import { monthAbbreviationByMonthIndex } from "../../../utils/date-format";
import { UpcomingIrregulars } from "./UpcomingIrregulars";

export const BudgetYear: React.FC = () => {
  const { year: yearParam } = useParams();
  const navigate = useNavigate();
  const year = useBudgetStore((state) => state.year);
  const loading = useBudgetStore((state) => state.loading);
  const error = useBudgetStore((state) => state.error);
  const loadYear = useBudgetStore((state) => state.loadYear);

  const pinned = yearParam !== undefined;
  const requested = pinned ? Number(yearParam) : new Date().getFullYear();

  // What is in the store is the last year that loaded, which is not
  // necessarily this one. Without this, picking another year leaves the old
  // table up with no spinner, and an error for a year out of range arrives
  // under a full table of the year before it.
  const loaded = year !== null && year.year === requested;

  // `Number("abc")` is NaN, and "Presupuesto NaN" reads as a broken app rather
  // than a wrong URL. The raw text is what the owner typed.
  const title = Number.isFinite(requested) ? String(requested) : yearParam;

  useEffect(() => {
    loadYear(requested);
  }, [requested, loadYear]);

  // Landing on /budget with nothing left to project this year means every
  // answer about "what is coming" lives in the next one. Only when the owner
  // did not name a year: a year they asked for by URL is theirs to see.
  useEffect(() => {
    if (pinned || !year || year.year !== requested) return;
    if (!hasProjectedMonths(year)) {
      navigate(`/budget/${requested + 1}`, { replace: true });
    }
  }, [pinned, year, requested, navigate]);

  const today = new Date();
  const isCurrentMonth = (month: number) =>
    year?.year === today.getFullYear() && month === today.getMonth() + 1;

  return (
    <>
      <h1 className="mt-4">Presupuesto {title}</h1>
      <ol className="breadcrumb mb-4">
        <li className="breadcrumb-item active">Presupuesto {title}</li>
      </ol>

      {error && <Alert variant="danger">{error}</Alert>}

      {loading && !loaded && (
        <div className="text-center py-5">
          <Spinner animation="border" role="status" />
        </div>
      )}

      {loaded && year && (
        <>
          <Card className="mb-4">
            <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <Card.Title className="m-0 h6">
                <i className="fas fa-wallet me-2"></i>
                Saldo inicial{" "}
                {year.openingBalance === null ? (
                  <span className="text-muted fst-italic">
                    sin saldo inicial
                  </span>
                ) : (
                  <strong
                    className={
                      year.openingBalance < 0 ? "text-danger" : undefined
                    }
                  >
                    {currencyFormat(year.openingBalance)}
                  </strong>
                )}
              </Card.Title>
              <div style={{ minWidth: "12rem" }}>
                <MonthPicker
                  label="Año"
                  maxDetail="decade"
                  initialValue={new Date(year.year, 0, 1)}
                  onChange={(value) => navigate(`/budget/${value.getFullYear()}`)}
                />
              </div>
            </Card.Header>
          </Card>

          <UpcomingIrregulars year={year} />

          <Card className="mb-4">
            <Card.Body className="p-0">
              <Table responsive hover className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Mes</th>
                    <th className="text-end">Ingresos</th>
                    <th className="text-end">Salida de caja</th>
                    <th className="text-end">Libre</th>
                    <th className="text-end">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {year.months.map((m) => (
                    <tr
                      key={m.month}
                      className={
                        m.runningBalance < 0
                          ? "table-danger"
                          : isCurrentMonth(m.month)
                          ? "table-active"
                          : undefined
                      }
                    >
                      <td>
                        <Link to={`/budget/${year.year}/${m.month}`}>
                          {monthAbbreviationByMonthIndex(m.month - 1)}
                        </Link>
                        {m.source === "real" && (
                          <span className="badge bg-secondary ms-2">real</span>
                        )}
                      </td>
                      <td className="text-end">
                        {currencyFormat(m.totalIncomes)}
                      </td>
                      <td className="text-end">
                        {currencyFormat(m.cashOutflow)}
                      </td>
                      <td
                        className={`text-end ${
                          m.freeAmount < 0 ? "text-danger fw-bold" : ""
                        }`}
                      >
                        {currencyFormat(m.freeAmount)}
                      </td>
                      <td
                        className={`text-end ${
                          m.runningBalance < 0 ? "text-danger fw-bold" : ""
                        }`}
                      >
                        {currencyFormat(m.runningBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </>
      )}
    </>
  );
};

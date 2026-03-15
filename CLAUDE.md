# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # Dev server on port 4000 (configured in .env)
npm run build      # Production build
npm test           # Run tests in watch mode
npm test -- --watchAll=false  # Run tests once (CI mode)
```

Docker:
```bash
docker-compose up  # Builds and serves via nginx on port 4000
```

## Architecture

**Stack:** React 18 + TypeScript (Create React App), Zustand for state, Axios for API, React Bootstrap + SCSS for UI, Formik + Yup for forms.

**Environment:** Copy `.env.example` to `.env`. Key variable: `REACT_APP_API_URL` (defaults to `http://localhost:3000`) points to the backend API.

### Routing (`src/App.tsx`)
React Router v6 with a nested layout pattern. All pages render inside a `Layout` (TopNav + SideNav + Footer):
- `/` → Dashboard (monthly overview)
- `/expenses` → Expense templates CRUD
- `/incomes` → Income templates CRUD
- `/accumulated` → Historical accumulated expenses
- `/transactions` → Credit card transaction tracking

### State Management (`src/stores/`)
Three Zustand stores:
- **`months.store.ts`** — Current month data (incomes/expenses). Central store; most Dashboard operations go through here.
- **`expenses.store.ts`** — Master list of recurring expense templates.
- **`incomes.store.ts`** — Master list of recurring income templates.

Stores make direct Axios calls internally. Individual page components also make direct Axios calls for operations not covered by stores (e.g., transactions, accumulated data).

### API
All calls use `REACT_APP_API_URL` via `src/config/env.ts`. Endpoints follow the pattern:
- `/api/months/:id` — month management (open/close/CRUD)
- `/api/expenses`, `/api/incomes` — template management
- `/api/transactions/*` — credit card transactions
- `/api/accumulated/*` — historical data

### Data Models (`src/interfaces/`)
Key types: `Month` (has `status: MonthStatus`, arrays of `MonthIncome`/`MonthExpense`), `Expense`/`Income` (templates with `isRecurring`, `daterange`), `Transaction`/`TransactionCategory`, `CreditCard`.

### Styling
SCSS entry point at `src/scss/styles.scss` imports Bootstrap SCSS variables first, then custom overrides. Feature-specific styles are split into separate SCSS files.

---

## Backend API

**Location:** `/home/mazueraalvaro/dev/cuentas-claras-api`

**Stack:** NestJS 11 + TypeScript, TypeORM, MySQL/MariaDB, Passport.js + JWT authentication, bcrypt, RabbitMQ (async transaction parsing).

### Commands

```bash
npm run start:dev      # Dev server with hot reload on port 3000
npm run build          # Compile TypeScript to dist/
npm run start:prod     # Run compiled output
npm run migration:run  # Run pending DB migrations
npm run db:seed        # Seed database
```

Docker:
```bash
docker-compose up  # MariaDB (3306) + NestJS API (3000) + RabbitMQ (5672/15672)
```

### Authentication

JWT via Passport.js. Tokens expire in 7 days. Secret from `JWT_SECRET` env var.

- `POST /api/auth/register` — `{ email, password (min 6), name }` → `{ access_token, user }`
- `POST /api/auth/login` — `{ email, password }` → `{ access_token, user }`

Passwords hashed with bcrypt (10 salt rounds). `JwtAuthGuard` exists but is not yet applied to routes — all endpoints are currently public.

### API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login |
| GET | `/api/expenses` | List expense templates |
| GET | `/api/expenses/types` | List expense types |
| POST | `/api/expenses` | Create expense template |
| PATCH | `/api/expenses/:id` | Update expense template |
| DELETE | `/api/expenses/:id` | Delete expense template |
| GET | `/api/incomes` | List income templates |
| GET | `/api/incomes/types` | List income types |
| POST | `/api/incomes` | Create income template |
| PATCH | `/api/incomes/:id` | Update income template |
| DELETE | `/api/incomes/:id` | Delete income template |
| GET | `/api/months/byDate/:date` | Get month by date |
| POST | `/api/months/generate/:month` | Open/generate a month |
| POST | `/api/months/close/:monthId` | Close a month |
| POST | `/api/months/:month/addExpense/:expense` | Add expense to month |
| POST | `/api/months/:month/addIncome/:expense` | Add income to month |
| PATCH | `/api/months/:month/monthExpenses/:monthExpense` | Update month expense |
| PATCH | `/api/months/:month/monthIncomes/:monthIncome` | Update month income |
| DELETE | `/api/months/:month/deleteMonthExpense/:monthExpense` | Remove month expense |
| DELETE | `/api/months/:month/deleteMonthIncome/:monthIncome` | Remove month income |
| GET | `/api/transactions/by-cards?from&to` | Transactions by card + date range |
| GET | `/api/transactions/credit-cards` | List credit cards |
| GET | `/api/transactions/transaction-categories` | List categories |
| GET | `/api/transactions/category-summary?from&to` | Category summary |
| POST | `/api/transactions/create` | Create transaction |
| PUT | `/api/transactions/:id` | Update transaction |
| GET | `/api/accumulated?from&to` | All accumulated expenses by date range |
| GET | `/api/accumulated/:expenseId?from&to` | Specific expense accumulated data |

### Data Models (Entities)

- **User** — `id, email, password (hashed), name`
- **Expense** — `id, name, description, amount, isRecurring, dueDay, startAt, endAt, expenseType`
- **ExpenseType** — `id, name, description`
- **Income** — `id, name, description, amount, isRecurring, startAt, endAt, incomeType`
- **IncomeType** — `id, name, description`
- **Month** — `id, month (date), status (OPEN|CLOSED), totalIncomes, totalExpenses, difference, currentBalance, totalUnpaid`
- **MonthExpense** — `id, monthId, expenseId, amount, paid, creditCard`
- **MonthIncome** — `id, monthId, incomeId, amount, received`
- **Transaction** — `id, datetime, bank, merchant, amount, type, cardLastDigits, approved, idempotencyKey, creditCard, category`
- **CreditCard** — `id, lastDigits, bank, franchise, limit, closingDay, name`
- **TransactionCategory** — `id, name, description, maxAmount`

### Architecture Notes

- Global API prefix: `/api`
- CORS enabled
- `migrationsRun: true` — migrations run automatically on startup; never use `synchronize: true`
- Schema changes must go through migration files
- `ExpensesService` and `IncomesService` are exported and reused by `MonthsModule` and `AccumulatedModule`
- Dual bootstrap: HTTP server + RabbitMQ microservice for async `tx.parsed` events
- Environment: copy `.env.example` to `.env` (`DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`, `JWT_SECRET`, `PORT=3000`)
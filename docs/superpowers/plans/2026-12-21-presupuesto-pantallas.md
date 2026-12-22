# Pantallas de Presupuesto — Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar al dueño dos pantallas —un año y un mes— que respondan "¿llego a fin de año?" y "¿cuánto me queda libre este mes, y qué estoy pagando cuando pago la tarjeta?".

**Architecture:** El API ya calcula todo; el front solo lee. Dos endpoints (`/api/budget/:year` y `/api/budget/:year/:month`), un store de zustand, y toda la lógica derivada en funciones puras de `src/utils/budget.util.ts` que se prueban sin montar componentes. El presupuesto planea; el Dashboard ejecuta (marcar pagado) y no se toca.

**Tech Stack:** React 18, TypeScript 4.9, react-scripts 5.0.1, react-bootstrap / Bootstrap 5, zustand, axios, react-router-dom 6. En el API: NestJS 11 + TypeORM.

**Spec:** `docs/superpowers/specs/2026-12-21-presupuesto-pantallas-design.md` (en este mismo repo). El diseño del módulo que se consume está en `cuentas-claras-api/docs/superpowers/specs/2026-12-16-presupuesto-design.md`.

**Dos repos:** la Tarea 1 es en `cuentas-claras-api`; las Tareas 2–6 en `cuentas-claras-ui`. Cada repo lleva su rama y su PR.

## Global Constraints

- **Sin dependencias nuevas.** Nada de librerías de gráficas ni de tablas.
- **Fechas: componentes locales, nunca cadenas ISO.** Una ISO se interpreta como medianoche UTC y en UTC-5 cae el día anterior.
- **La regla de caja usa `creditCard` (booleano), nunca `creditCardId`.** En producción hay 184 filas de `month_expense` con `creditCard = 1` y `creditCardId` nulo.
- **Nunca sumar `cardPayments[].amount` a los totales.** Ya está dentro de `totalExpenses`, `cashOutflow` y `freeAmount`.
- **`runningBalance` se muestra sin piso.** Un saldo negativo se muestra negativo.
- **Reutilizar lo que existe:** `currencyFormat` (`src/utils/currency-format.ts`), `monthAbbreviationByMonthIndex` (`src/utils/date-format.ts`), `MonthPicker` (`src/components/MonthPicker`, con `maxDetail="decade"`).
- **No tocar** `src/pages/Accumulated/AccumulatedExpense/AccumulatedExpense.tsx` (cambio sin commitear del dueño).
- **No tocar** `src/pages/Dashboard/**` ni `src/auth/jwt-auth.guard.ts` del API.
- **No habilitar `CI=true`** en el build (`TopNav.tsx` tiene una advertencia de accesibilidad preexistente).
- **Los números al API van como número**, no como cadena (`ValidationPipe` sin `transform`).
- **La base de producción es de solo lectura.** La local es de lectura y escritura.

## Review Focus

Clases de entrada que el diseño implica y que sin estas pruebas nadie ejercitaría:

1. **Un año sin ningún mes proyectado** (hoy, 2026): `/budget` debe llevar al año siguiente y el bloque "lo que viene" debe desaparecer, no mostrarse vacío ni con falsos positivos. → Tareas 3 y 4.
2. **Arreglos vacíos**: un mes sin tarjetas (`cardPayments: []`), sin ingresos o sin gastos no debe romper ninguna pantalla. → Tareas 4 y 5.
3. **Línea con `id` negativo** (tarjeta con cargos pero sin gasto de pago declarado): no enlaza a ninguna ficha y no se cuenta como irregular. → Tareas 3 y 5.
4. **`openingBalance = 0`**: distinguir "cerró en cero" de "no hay diciembre anterior". → Tarea 4.
5. **Año o mes fuera de rango en la URL** (`/budget/1999`, `/budget/2027/13`): el API responde 400; la pantalla muestra el error y no se queda cargando. → Tareas 2 y 4.

---

### Task 1: `BudgetExpenseLine` y saldo inicial nulo en el API

**Repo:** `cuentas-claras-api`. Rama: `feat/budget-line-cash-fields` desde `main`.

**Files:**
- Modify: `src/budget/dto/budget.dto.ts`
- Modify: `src/budget/budget.service.ts` (el `return` de `getMonth`, ~líneas 109-127)
- Test: `src/budget/budget.service.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface BudgetExpenseLine extends BudgetLine {
    creditCard: boolean;
    paymentForCreditCardId: number | null;
  }
  ```
  y `BudgetMonthDTO.expenses` pasa de `BudgetLine[]` a `BudgetExpenseLine[]`. `incomes` y `CardPaymentDTO.declared` **no cambian**.

  Además `BudgetYearDTO.openingBalance` pasa de `number` a `number | null`: nulo cuando no existe el diciembre anterior, que es el caso que hoy devuelve 0 y se confunde con un cierre en cero.

- [ ] **Step 1: Escribir las pruebas que fallan** en `budget.service.spec.ts`, siguiendo el patrón de las que ya existen ahí:

```ts
it('reports the cash rule with the same flag the totals use', async () => {
  // Un MonthExpense real con creditCard = true y creditCardId = null:
  // la forma que tienen 184 filas en producción.
  const line = result.expenses.find((e) => e.id === EXPENSE_ID);
  expect(line.creditCard).toBe(true);
  expect(line.creditCardId).toBeNull();
});

it('marks which card an expense is the payment for', async () => {
  const line = result.expenses.find((e) => e.id === PAYMENT_EXPENSE_ID);
  expect(line.paymentForCreditCardId).toBe(CARD_ID);
});

it('marks the synthesized payment line as cash', async () => {
  // Tarjeta con cargos declarados y sin gasto que la pague.
  const line = result.expenses.find((e) => e.id === -CARD_ID);
  expect(line.creditCard).toBe(false);
  expect(line.paymentForCreditCardId).toBe(CARD_ID);
});

it('reports a null opening balance when the previous December does not exist', async () => {
  expect((await service.getYear(YEAR, USER_ID)).openingBalance).toBeNull();
});

it('still carries the running balance from a null opening balance', async () => {
  // El plegado usa `?? 0`: el primer runningBalance es el freeAmount de enero.
  const { months } = await service.getYear(YEAR, USER_ID);
  expect(months[0].runningBalance).toBe(months[0].freeAmount);
});
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `npm test -- budget.service.spec`
Expected: FAIL — las cinco: tres porque `creditCard` y `paymentForCreditCardId` no existen en la línea devuelta, y dos porque `openingBalance` llega en 0 y no en nulo.

**No recortar la salida por encima de la línea `Test Suites:`.**

- [ ] **Step 3: Añadir `BudgetExpenseLine` a `budget.dto.ts`** con la firma de arriba, y un comentario de una línea diciendo que `creditCard` es el campo con el que `cash-rule.util.ts` suma y que `creditCardId` no lo es.

- [ ] **Step 4: En el `return` de `getMonth`, mapear desde `line.cash`**

El sitio es la propiedad `expenses:` del objeto que `getMonth` devuelve. Hoy es `lines.map((line) => line.budget)`. Pasa a componer los dos campos desde la misma `ExpenseLine` que ya se le entrega a `sumExpenseLines`:

```ts
expenses: lines.map((line) => ({
  ...line.budget,
  creditCard: line.cash.creditCard,
  paymentForCreditCardId: line.paymentForCreditCardId,
})),
```

Un solo sitio, después de `applyCardFloors`, así que la línea sintética queda incluida. **No tocar los sitios donde se construyen las `ExpenseLine`**: tomar los valores de `line.cash` es lo que garantiza que el front y los totales nunca discrepen.

- [ ] **Step 5: Hacer nulo el saldo inicial ausente**

En `openingBalanceFor`, cambiar `if (!december) return 0;` por devolver `null`, y ajustar su tipo a `Promise<number | null>`. En `getYear`, el plegado arranca con `let balance = openingBalance ?? 0;` y `openingBalance` viaja al DTO tal cual. Actualizar el comentario de las líneas 150-154, que hoy dice "0 if it doesn't exist".

- [ ] **Step 6: Correr toda la suite**

Run: `npm test`
Expected: PASS, con cinco pruebas más que el conteo actual (215) y **cero suites fallidas**.

- [ ] **Step 7: Verificar que compila**

Run: `npm run build`
Expected: sin errores.

- [ ] **Step 8: Commit y PR**

```bash
git add src/budget/dto/budget.dto.ts src/budget/budget.service.ts src/budget/budget.service.spec.ts
git commit -m "feat: expose the cash-rule flag and card-payment target on budget expense lines"
```

Abrir PR contra `main`. **No desplegar todavía**: el despliegue va al final, con el front.

---

### Task 2: Interfaces y store del presupuesto

**Repo:** `cuentas-claras-ui`. Rama: `feat/presupuesto-pantallas` desde `main`.

**Files:**
- Create: `src/interfaces/budget.interface.ts`
- Create: `src/stores/budget.store.ts`
- Test: `src/stores/budget.store.test.ts`

**Interfaces:**
- Consumes: el DTO de la Tarea 1.
- Produces:
  ```ts
  export type EstimateBasis = "declarado" | "historico" | "plantilla";
  export interface Estimate { amount: number; basis: EstimateBasis; min: number; max: number; volatile: boolean; }
  export interface BudgetLine { id: number; name: string; estimate: Estimate; creditCardId: number | null; }
  export interface BudgetExpenseLine extends BudgetLine { creditCard: boolean; paymentForCreditCardId: number | null; }
  export interface CardPayment { creditCardId: number; name: string; amount: number; baseline: number; declared: BudgetLine[]; }
  export interface BudgetMonth {
    year: number; month: number; source: "real" | "proyectado";
    incomes: BudgetLine[]; expenses: BudgetExpenseLine[];
    totalIncomes: number; totalExpenses: number; cashOutflow: number; freeAmount: number;
    cardPayments: CardPayment[];
  }
  export interface BudgetYearMonth extends BudgetMonth { runningBalance: number; }
  export interface BudgetYear { year: number; openingBalance: number | null; months: BudgetYearMonth[]; }
  ```
  ```ts
  // src/stores/budget.store.ts
  interface BudgetStore {
    year: BudgetYear | null;
    month: BudgetMonth | null;
    loading: boolean;
    error: string | null;
    loadYear: (year: number) => Promise<void>;
    loadMonth: (year: number, month: number) => Promise<void>;
  }
  export const useBudgetStore: UseBoundStore<StoreApi<BudgetStore>>;
  ```

- [ ] **Step 1: Escribir las pruebas que fallan** en `budget.store.test.ts`, con `axios` mockeado por `jest.mock("axios")`:

```ts
it("loads a year and clears the error", async () => {
  // GET devuelve un BudgetYear → state.year queda puesto, loading false, error null
});

it("keeps the API message when the year is out of range", async () => {
  // GET rechaza con 400 y { message: "year must be between 2000 and 2100" }
  // → state.error contiene ese mensaje y loading queda en false
  expect(useBudgetStore.getState().loading).toBe(false);
  expect(useBudgetStore.getState().error).toContain("year must be between");
});
```

La segunda cubre el punto 5 de Review Focus: lo que no puede pasar es quedarse cargando para siempre.

- [ ] **Step 2: Correr y verificar que fallan**

Run: `npx react-scripts test --watchAll=false --testPathPattern=budget.store`
Expected: FAIL — el módulo no existe.

- [ ] **Step 3: Escribir `budget.interface.ts`** con las firmas de arriba, espejo literal del DTO del API.

- [ ] **Step 4: Escribir `budget.store.ts`** siguiendo el patrón de `src/stores/expenses.store.ts`: `create` de zustand, `axios.get` contra `` `${env?.REACT_APP_API_URL}/api/budget/...` ``. `loadYear` y `loadMonth` ponen `loading: true` al entrar y lo bajan en ambas salidas; el `catch` guarda en `error` el `message` de la respuesta del API si viene, y si no un texto genérico. **Sin caché**: cada llamada reemplaza lo que haya.

- [ ] **Step 5: Correr y verificar que pasan**

Run: `npx react-scripts test --watchAll=false --testPathPattern=budget.store`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/interfaces/budget.interface.ts src/stores/budget.store.ts src/stores/budget.store.test.ts
git commit -m "feat: add the budget store and its interfaces"
```

---

### Task 3: Funciones derivadas

Aquí vive toda la lógica del diseño que no es presentación. Se prueba sin montar un solo componente.

**Files:**
- Create: `src/utils/budget.util.ts`
- Test: `src/utils/budget.util.test.ts`

**Interfaces:**
- Consumes: los tipos de la Tarea 2.
- Produces:
  ```ts
  // Bloque 2 de la pantalla de mes: sale de la cuenta y no es pago de tarjeta.
  export function cashExpenseLines(month: BudgetMonth): BudgetExpenseLine[];

  // Bloque 4: se cargó a una tarjeta este mes, sale después.
  export function chargedToCardLines(month: BudgetMonth): BudgetExpenseLine[];

  export interface IrregularExpense {
    id: number; name: string; amount: number;
    chargeMonth: number;            // 1-based
    paymentMonth: number | null;    // 1-based; null si no va a tarjeta
    cardName: string | null;
  }
  export function irregularExpenses(year: BudgetYear): IrregularExpense[];

  export function paymentMonthOf(year: BudgetYear, expenseId: number): { month: number; cardName: string } | null;

  export function hasProjectedMonths(year: BudgetYear): boolean;
  ```

**Reglas que las firmas no determinan:**
- `cashExpenseLines`: `creditCard === false && paymentForCreditCardId === null`.
- `chargedToCardLines`: `creditCard === true`.
- `irregularExpenses`: agrupa por `id` **solo las líneas de los meses con `source === "proyectado"`**, se queda con los `id` presentes en **3 meses o menos**, descarta los `id` negativos, y ordena por `paymentMonth ?? chargeMonth` ascendente. El `amount` es el del `estimate` de su mes de cargo.
- `paymentMonthOf`: el primer mes cuyo `cardPayments[].declared` contiene ese `id`; devuelve también el `name` de esa tarjeta.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
describe("cashExpenseLines", () => {
  it("excludes the expense that pays a card", () => {
    // línea con creditCard=false, paymentForCreditCardId=1 → fuera
  });
  it("excludes a charge flagged by the boolean even when creditCardId is null", () => {
    // creditCard=true, creditCardId=null → fuera. Es la forma de 184 filas en producción.
  });
});

describe("chargedToCardLines", () => {
  it("includes a charge whose creditCardId is null but creditCard is true", () => {});
});

describe("irregularExpenses", () => {
  it("ignores real months", () => {
    // un gasto en 12 meses reales y 0 proyectados → no aparece
  });
  it("flags an expense present in at most three projected months", () => {});
  it("does not flag a monthly expense", () => {
    // presente en los 12 proyectados → no aparece
  });
  it("reports the payment month, not the charge month, for a card charge", () => {
    // cargado en 9, declarado en los cardPayments de 10 → chargeMonth 9, paymentMonth 10
    expect(result[0]).toMatchObject({ chargeMonth: 9, paymentMonth: 10 });
  });
  it("reports no payment month for an expense that is not on a card", () => {
    expect(result[0].paymentMonth).toBeNull();
  });
  it("skips synthesized card-payment lines", () => {
    // id negativo → no aparece
  });
});

describe("hasProjectedMonths", () => {
  it("is false when every month is real", () => {});
});
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `npx react-scripts test --watchAll=false --testPathPattern=budget.util`
Expected: FAIL — el módulo no existe.

- [ ] **Step 3: Implementar `src/utils/budget.util.ts`** con las firmas y reglas de arriba. Funciones puras, sin estado, sin `Date` salvo donde la firma lo pida.

- [ ] **Step 4: Correr y verificar que pasan**

Run: `npx react-scripts test --watchAll=false --testPathPattern=budget.util`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/budget.util.ts src/utils/budget.util.test.ts
git commit -m "feat: derive the budget blocks and the irregular-expense list"
```

---

### Task 4: Pantalla de año, ruta y navegación

**Files:**
- Create: `src/pages/Budget/BudgetYear/BudgetYear.tsx` + `index.tsx`
- Create: `src/pages/Budget/BudgetYear/UpcomingIrregulars/UpcomingIrregulars.tsx` + `index.tsx`
- Create: `src/pages/Budget/index.tsx`
- Modify: `src/App.tsx` (rutas)
- Modify: `src/pages/Layout/SideNav/SideNav.tsx` (enlace)
- Test: `src/pages/Budget/BudgetYear/BudgetYear.test.tsx`

**Interfaces:**
- Consumes: `useBudgetStore`, `irregularExpenses`, `hasProjectedMonths`, `currencyFormat`, `monthAbbreviationByMonthIndex`, `MonthPicker`.

**Rutas** (en `App.tsx`, dentro de `<Route path="/" element={<Layout />}>`):

| Ruta | Elemento |
|---|---|
| `/budget` | `<BudgetYear />` sin año: carga el año en curso y, si `hasProjectedMonths` es falso, navega a `/budget/<año+1>` |
| `/budget/:year` | `<BudgetYear />` |
| `/budget/:year/:month` | `<BudgetMonth />` (Tarea 5) |

**Enlace en `SideNav.tsx`:** bajo `PANEL PRINCIPAL`, justo después de "Inicio", `<Link className="nav-link" to="/budget">` con `<i className="fas fa-chart-line">` y la etiqueta `Presupuesto`. Copiar la estructura de los `Link` que ya están ahí.

**Contenido de la pantalla:** cabecera con el año, el saldo inicial y el `MonthPicker` con `maxDetail="decade"`; `<UpcomingIrregulars />`; y la tabla de doce meses con las columnas mes, `totalIncomes`, `cashOutflow`, `freeAmount`, `runningBalance` y el sello de `source`. Cada fila enlaza a `/budget/:year/:month`.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
it("sends the owner to next year when this one has nothing left to project", async () => {
  // store devuelve un año de 12 meses reales → navega a /budget/<year+1>
});

it("hides the upcoming block when there is nothing coming", async () => {
  expect(screen.queryByText(/Lo que viene/i)).not.toBeInTheDocument();
});

it("says there is no opening balance when it arrives null", async () => {
  expect(screen.getByText(/sin saldo inicial/i)).toBeInTheDocument();
});

it("shows a genuine zero opening balance as a figure", async () => {
  // openingBalance 0, no nulo → se ve la cifra, no el texto
  expect(screen.queryByText(/sin saldo inicial/i)).not.toBeInTheDocument();
});

it("renders a year whose months have no cards or incomes", async () => {
  // cardPayments: [], incomes: [] en los 12 → la tabla se dibuja sin reventar
});

it("shows the API message when the year is out of range", async () => {
  // store con error puesto → el mensaje se ve y no hay spinner
});
```

Cubren los puntos 1, 2, 4 y 5 de Review Focus.

- [ ] **Step 2: Correr y verificar que fallan**

Run: `npx react-scripts test --watchAll=false --testPathPattern=BudgetYear`
Expected: FAIL.

- [ ] **Step 3: Implementar la pantalla, la ruta y el enlace**, siguiendo las clases y la estructura de `Card`/`Row`/`Col` que usa `src/pages/Dashboard/Dashboard.tsx`.

Reglas de presentación: `freeAmount` negativo pinta la celda en rojo; `runningBalance` negativo destaca la fila entera; el sello `real` solo aparece cuando `source === "real"`; el mes en curso se distingue; el saldo inicial va en la cabecera, nunca como fila.

- [ ] **Step 4: Correr y verificar que pasan**

Run: `npx react-scripts test --watchAll=false --testPathPattern=BudgetYear`
Expected: PASS.

- [ ] **Step 5: Verificar que compila**

Run: `npm run build`
Expected: sin errores. **Sin `CI=true`.**

- [ ] **Step 6: Commit**

```bash
git add src/pages/Budget src/App.tsx src/pages/Layout/SideNav/SideNav.tsx
git commit -m "feat: add the budget year screen with its route and nav entry"
```

---

### Task 5: Pantalla de mes

**Files:**
- Create: `src/pages/Budget/BudgetMonth/BudgetMonth.tsx` + `index.tsx`
- Create: `src/pages/Budget/BudgetMonth/CardPaymentRow/CardPaymentRow.tsx` + `index.tsx`
- Test: `src/pages/Budget/BudgetMonth/BudgetMonth.test.tsx`

**Interfaces:**
- Consumes: `useBudgetStore`, `cashExpenseLines`, `chargedToCardLines`, `paymentMonthOf`, `currencyFormat`.

**Contenido:** cabecera con el mes, el sello `real`/`proyectado` y el enlace "Ir a pagar este mes"; franja de totales con `freeAmount` como cifra grande; y los cuatro bloques (Ingresos, Gastos de caja, Pagos de tarjeta plegables, Cargado a tarjeta este mes).

**Reglas que las firmas no determinan:**
- El enlace al Dashboard sale **solo cuando el mes es el anterior, el actual o el siguiente**, que son los que el Dashboard sabe mostrar.
- Una línea con `id` negativo se muestra con su nombre y **no enlaza**.
- La incertidumbre se presenta según `estimate.basis`: `declarado` sin adorno, `historico` con el rango `min`–`max` debajo en pequeño, `plantilla` marcado "sin histórico"; y `volatile: true` añade un indicador de advertencia.
- En un `CardPaymentRow`, `amount > baseline` se rotula como elevado por los cargos declarados; `amount === baseline` como el histórico.
- En el bloque 4, el mes de salida se nombra **si el año ya está en el store** (que es el caso al llegar desde la pantalla de año); si no, se dice que sale en un extracto posterior, sin inventar el mes. Cargar el año entero solo para esa etiqueta costaría unas mil consultas.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
it("never shows the card payment twice", async () => {
  // Un mes con el gasto `TC BdO VISA` (paymentForCreditCardId=1) y su cardPayment:
  // el nombre del gasto NO aparece en el bloque de gastos de caja
});

it("lists a charge whose creditCardId is null but creditCard is true under charges, not cash", async () => {});

it("does not link a synthesized payment line", async () => {
  // id negativo → se ve el nombre, no hay enlace
});

it("renders a month with no cards and no incomes", async () => {});

it("hides the dashboard link for a month the dashboard cannot show", async () => {
  // mes real de hace dos años → sin enlace
});

it("shows the range only for a historical estimate", async () => {
  // basis "declarado" → sin rango; "historico" → con rango
});
```

Cubren los puntos 2 y 3 de Review Focus.

- [ ] **Step 2: Correr y verificar que fallan**

Run: `npx react-scripts test --watchAll=false --testPathPattern=BudgetMonth`
Expected: FAIL.

- [ ] **Step 3: Implementar la pantalla y `CardPaymentRow`.** Para plegar usar `Accordion` o `Collapse` de react-bootstrap, que ya están disponibles.

- [ ] **Step 4: Correr y verificar que pasan**

Run: `npx react-scripts test --watchAll=false --testPathPattern=BudgetMonth`
Expected: PASS.

- [ ] **Step 5: Correr toda la suite del front**

Run: `npx react-scripts test --watchAll=false`
Expected: PASS, cero suites fallidas.

- [ ] **Step 6: Commit**

```bash
git add src/pages/Budget/BudgetMonth
git commit -m "feat: add the budget month screen with the card payment breakdown"
```

---

### Task 6: Verificación contra una base con forma real

**Files:**
- Create: `scripts/seed-budget.sql` (en `cuentas-claras-api`)

**Objetivo:** que las dos pantallas se vean con datos antes de desplegar, sin sacar el respaldo financiero del servidor.

El seed reproduce la **forma** de los datos de producción con cifras inventadas: un año con meses reales y meses proyectados; un gasto mensual; un gasto anual cargado a tarjeta cuyo pago cae en el mes siguiente; un gasto de pago de tarjeta con `paymentForCreditCardId`; una tarjeta con cargos y **sin** gasto que la pague (para la línea sintética de id negativo); y **filas de `month_expense` con `creditCard = 1` y `creditCardId` nulo**, que es la forma que tienen 184 filas en producción y la que hace fallar la regla equivocada.

- [ ] **Step 1: Levantar MariaDB local y el API contra ella**

Levantar una MariaDB efímera en Docker, correr el API apuntando a ella (las migraciones corren solas al arrancar) y cargar `scripts/seed-budget.sql`.

- [ ] **Step 2: Comprobar el contrato del endpoint**

Con un usuario del seed y su JWT:

Run: `curl -s -H "Authorization: Bearer $JWT" localhost:3000/api/budget/<año>/<mes>`
Expected: cada objeto de `expenses[]` trae `creditCard` y `paymentForCreditCardId`; la línea marcada `creditCard: true` tiene `creditCardId: null`.

- [ ] **Step 3: Comprobar la identidad de la regla de caja**

Sobre esa misma respuesta:

```
(Σ líneas con creditCard=false y paymentForCreditCardId=null) + (Σ cardPayments[].amount) === cashOutflow
```

Expected: igualdad exacta. Es la propiedad que justifica toda la Tarea 1; si no se cumple, la pantalla de mes miente y no se despliega.

- [ ] **Step 4: Ver las dos pantallas**

Levantar el front contra ese API y abrir `/budget`. Comprobar a ojo: que lleva al año correcto, que el bloque "lo que viene" muestra el gasto anual con `cargo → salida`, que un mes abre con sus cuatro bloques, y que el pago de la tarjeta se despliega mostrando sus cargos.

- [ ] **Step 5: Apagar y limpiar** los contenedores y la red de prueba.

- [ ] **Step 6: Commit**

```bash
git add scripts/seed-budget.sql
git commit -m "chore: add a budget seed shaped like production for local verification"
```

---

## Cierre

Con las seis tareas verdes: PR del API y PR del front, y el despliegue de ambos
al final —no antes—, porque el front depende de los dos campos nuevos del DTO.
El despliegue sigue el procedimiento de siempre: publicar las imágenes y
`docker compose pull && up -d` en el servidor. La verificación final con sesión
real la hace el dueño (§10.2 del diseño).

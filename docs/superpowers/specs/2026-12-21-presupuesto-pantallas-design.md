# Pantallas de Presupuesto (Frontend) — Diseño

**Fecha:** 2026-12-21
**Repo:** cuentas-claras-ui
**Diseño del módulo que consume:** `cuentas-claras-api` →
`docs/superpowers/specs/2026-12-16-presupuesto-design.md`

---

## 1. Intención y por qué

El criterio del dueño, en su propia frase: **"Necesito llegar a fin de mes
logrando pagar todo."**

De ahí salen dos necesidades, y las dos son de *mirar*, no de registrar:

1. **Conocer los límites.** Cuánto queda libre este mes, y cuánto queda libre
   el resto del año después de lo ya comprometido.
2. **No ser sorprendido.** Los gastos irregulares del año — SOAT, impuesto del
   vehículo, mantenimiento — que hoy aparecen sin aviso porque casi todo se
   paga con tarjeta de crédito y el extracto llega después.

El módulo de presupuesto del API está desplegado desde el 17 de diciembre de
2026 y funciona, pero **no tiene ninguna pantalla**. Hoy la única forma de
leerlo es con `curl` o consultando la base a mano. Este documento diseña las
pantallas que lo hacen utilizable.

## 2. Objetivos

- Ver un **año completo** de un vistazo: qué mes aprieta, y qué gastos
  irregulares caen en él.
- Ver un **mes**: cuánto queda libre, y de qué está compuesto el pago de cada
  tarjeta de crédito — que es la pregunta que el dueño nunca ha podido
  responder ("pago las tarjetas pero no sé qué estoy pagando").
- Cero riesgo sobre el Dashboard, que es la pantalla que usa todos los meses.

## 3. No-objetivos

- **Marcar pagado.** Eso es el Dashboard. El presupuesto no toca el estado de
  ejecución.
- **Editar gastos e ingresos.** Eso es `/expenses` y `/incomes`.
- **Abrir o cerrar meses.** Eso es el Dashboard.
- **Gráficas.** Una tabla bien hecha responde las dos preguntas; una librería
  de charts es una dependencia nueva que no hace falta todavía.
- **Editar estimados (`budget_override`).** Ver §8, decisión 1.

## 4. Anti-objetivos

Lo que haría de esto un fracaso aunque técnicamente funcione:

1. **Que el presupuesto y el Dashboard muestren cifras distintas del mismo mes
   sin explicar por qué.** Es el riesgo central de tener dos pantallas de mes.
2. **Que un mes en déficit pase desapercibido.** Si hay que buscarlo, la
   pantalla no sirve para su único propósito.
3. **Que presente como certeza un número flojo.** Un estimado hecho con tres
   ocurrencias y uno declarado por el dueño no se pueden ver igual.
4. **Que sume dos veces el pago de una tarjeta.** El API ya resolvió esto; la
   pantalla lo puede romper sumando `cardPayments` a los totales.

## 5. Restricciones

- **Stack fijo:** Create React App (`react-scripts` 5.0.1), React 18,
  TypeScript 4.9, Bootstrap 5 + react-bootstrap, zustand, axios, formik + yup,
  react-router-dom 6. **Sin dependencias nuevas.**
- **Fechas:** componentes locales, nunca cadenas ISO. Una ISO se interpreta
  como medianoche UTC y en UTC-5 cae el día anterior. El repo ya sigue esta
  convención.
- **Parámetros numéricos:** el `ValidationPipe` del API corre **sin
  `transform`**, así que un `"1"` de un `<select>` es rechazado por `@IsInt`.
  Todo número va como número.
- **Ya existe y hay que reutilizar:** `src/utils/currency-format.ts`
  (`currencyFormat`, COP sin decimales), `src/utils/date-format.ts`
  (`monthAbbreviationByMonthIndex`), `src/components/MonthPicker`
  (acepta `maxDetail="decade"` para seleccionar año).
- **El repo no tiene suite de pruebas** más allá de `src/App.test.tsx`.
  `@testing-library/react` sí está instalado.
- **No tocar** `src/pages/Accumulated/AccumulatedExpense/AccumulatedExpense.tsx`
  — tiene un cambio sin commitear del dueño.
- **No habilitar `CI=true`** en el build: `TopNav.tsx` tiene una advertencia de
  accesibilidad preexistente que lo convertiría en error.

## 6. Aproximaciones consideradas

| | Qué es | Qué cuesta |
|---|---|---|
| **A. Todo aparte** | Sección "Presupuesto" con año y mes. Dashboard intacto. | Dos sitios para mirar el mismo mes, sin regla que los distinga. |
| **B. El Dashboard absorbe el mes** | Presupuesto = solo el año; el mes vive en el Dashboard con lo proyectado y lo pagado juntos. | El DTO de presupuesto **no expone `paid`** (`BudgetLine` es `{id, name, estimate, creditCardId}`). Obliga a tocar el API o a cruzar dos endpoints por id en el front. Además el Dashboard solo ofrece tres meses. |
| **C. Partir por verbo** ← **elegida** | Presupuesto = planear (año + mes, sin checks de pagado). Dashboard = ejecutar (marcar pagado). Un enlace entre los dos. | Exige disciplina con la regla, o vuelve la confusión del caso A. |

**Por qué la C**, en orden de peso:

1. Lo que no existe en ninguna parte es **la vista de año**. El mes ya está
   medio resuelto en el Dashboard; el año es el que ataca "que no me agarren
   de sorpresa". Ahí está el valor nuevo y es donde hay menos que discutir.
2. La B **obliga a tocar el API** para exponer `paid`. Es trabajo en el camino
   crítico por una pantalla que todavía no sabemos si se va a usar así.
3. El Dashboard es **lo único que el dueño usa todos los meses**. Una sección
   nueva no lo puede romper; una fusión sí.
4. El anti-objetivo 1 se resuelve **con una regla, no con una fusión**: el
   presupuesto nunca muestra "pagado", muestra cuánto va a costar. Cuando un
   mes ya es real, lo dice con el sello que el API manda en `source` y ofrece
   el enlace al Dashboard.

Si tras dos o tres meses de uso resulta que se salta entre las dos pantallas
constantemente, se fusiona entonces — con evidencia de cómo se usan, no
adivinando.

## 7. El diseño

### 7.1 Lo que el API ya entrega

Dos endpoints, ambos ya desplegados y protegidos por JWT:

```
GET /api/budget/:year          → BudgetYearDTO
GET /api/budget/:year/:month   → BudgetMonthDTO
```

```ts
interface Estimate {
  amount: number;
  basis: 'declarado' | 'historico' | 'plantilla';
  min: number;
  max: number;
  volatile: boolean;
}

interface BudgetLine {
  id: number;        // id del Expense/Income. NEGATIVO (-creditCardId) para la
                     // línea que el presupuesto sintetiza cuando una tarjeta
                     // tiene cargos pero ningún gasto declarado como su pago.
  name: string;
  estimate: Estimate;
  creditCardId: number | null;
}

interface CardPaymentDTO {
  creditCardId: number;
  name: string;
  amount: number;    // ya está DENTRO de totalExpenses/cashOutflow/freeAmount
  baseline: number;  // histórico; `declared` es un PISO sobre amount, no un sumando
  declared: BudgetLine[];
}

interface BudgetMonthDTO {
  year: number;
  month: number;     // 1-based
  source: 'real' | 'proyectado';
  incomes: BudgetLine[];
  expenses: BudgetLine[];
  totalIncomes: number;
  totalExpenses: number;
  cashOutflow: number;
  freeAmount: number;
  cardPayments: CardPaymentDTO[];
}

interface BudgetYearDTO {
  year: number;
  openingBalance: number;
  months: Array<BudgetMonthDTO & { runningBalance: number }>;
}
```

Hechos del API que el front **debe** respetar:

- **`getMonth` ya resuelve el solapamiento.** Busca si existe el mes real; si
  existe arma la respuesta con las filas reales y marca `source: 'real'`; si no,
  proyecta y marca `'proyectado'`. `getYear` llama a los doce, así que un año
  sale mezclado.
- **`cardPayments[].amount` ya está dentro de los totales.** Sumarlo aparte
  duplica. (Anti-objetivo 4.)
- **`runningBalance` viene sin piso a propósito.** Un saldo negativo se muestra
  negativo; no se recorta a cero.

### 7.1-bis El DTO necesita dos campos más, y por qué

Una revisión del diseño encontró dos agujeros confirmados en el código y en los
datos de producción. Los dos nacen de lo mismo: **`BudgetLine` no lleva los
campos con los que el API calcula sus propios totales**, así que el front no
puede dibujar una aritmética que cuadre con la cifra que muestra al lado.

**a) Falta `paymentForCreditCardId`.** El gasto que *paga* una tarjeta (p. ej.
`TC BdO VISA`) tiene `creditCardId === null` — sale de la cuenta, no se carga a
la tarjeta — y `paymentForCreditCardId = 1`. Como el DTO no expone el segundo
campo, la regla "gastos de caja = `creditCardId === null`" lo mete en el bloque
de caja, **y el mismo dinero vuelve a aparecer** en `cardPayments[].amount`,
porque `applyCardFloors` sube precisamente esa línea hasta el monto de la
tarjeta. El lector que sume los dos bloques cuenta el pago dos veces: el
anti-objetivo 4 ocurriendo en pantalla. Emparejar por nombre no es opción — el
gasto se llama `TC BdO VISA` y la tarjeta `VISA BdO` — y el id negativo solo
marca la línea sintética.

**b) Falta el booleano `creditCard`.** `cash-rule.util.ts` calcula
`cashOutflow` con `MonthExpense.creditCard` (booleano), y su comentario dice
explícitamente que no se cambie por `creditCardId` porque los totales
existentes salen de ahí. Pero la línea del DTO lleva `creditCardId`, columna
que la migración `BudgetSchema` creó NULL y que **nadie rellenó**. Medido en
producción el 2026-12-21:

```
filas: 1113 | con creditCard = 1: 185 | con creditCardId: 1 | divergentes: 184
```

En meses reales hay **184 filas que el API excluye de `cashOutflow` y que el
front listaría como gasto de caja**. Y la divergencia se sigue produciendo: el
Dashboard deja marcar la insignia "TC" mandando solo `creditCard`.

**c) `openingBalance` no distingue cero de ausente.** `openingBalanceFor` tiene
un `if (!december) return 0`, así que un saldo inicial de 0 significa o bien
que el año anterior cerró en cero, o bien que no existe su diciembre. El front
no puede distinguirlos desde el DTO, y confundirlos pierde el arrastre en
silencio — justo lo que el saldo corrido existe para evitar. **La corrección:**
`BudgetYearDTO.openingBalance` pasa a `number | null`, nulo cuando no hay
diciembre anterior; el plegado del saldo corrido usa `?? 0` por dentro.

**La corrección de (a) y (b):** añadir `paymentForCreditCardId: number | null` y
`creditCard: boolean` a las líneas de gasto. Es plomería, no lógica nueva: el servicio
ya tiene los dos valores en su `ExpenseLine` interna (`line.cash.creditCard` y
`line.paymentForCreditCardId`) y solo hay que pasarlos al objeto `budget`. Con
eso, el front usa **exactamente** los mismos campos con los que el API suma, y
se cumple:

```
(líneas de caja que no son pago de tarjeta) + Σ cardPayments[].amount === cashOutflow
```

Se descartaron: cruzar con `GET /api/expenses` por id (es justo el costo por el
que se descartó la aproximación B), y rellenar `month_expense.creditCardId` en
producción (el booleano no dice *cuál* tarjeta, habría que inferirla, y no
arregla las filas nuevas que el Dashboard seguirá creando).

**Esto es trabajo de API y va antes que el front.** Ver §10, pregunta 1.

### 7.2 Rutas y navegación

| Ruta | Pantalla |
|---|---|
| `/budget` | Año en curso (redirige a `/budget/<año actual>`) |
| `/budget/:year` | Vista de año |
| `/budget/:year/:month` | Vista de mes |

En `SideNav.tsx`, bajo el encabezado **PANEL PRINCIPAL**, inmediatamente
después de "Inicio": un `<Link to="/budget">` con ícono `fa-chart-line` y
etiqueta **Presupuesto**. Sigue el patrón exacto de los enlaces que ya están
ahí (`nav-link` + `sb-nav-link-icon`).

### 7.3 Estado

- `src/interfaces/budget.interface.ts` — espejo literal de los DTOs de §7.1.
- `src/stores/budget.store.ts` — zustand + axios siguiendo el patrón de
  `expenses.store.ts`: `axios.get(\`${env?.REACT_APP_API_URL}/api/budget/...\`)`.
  Expone `year`, `month`, `loadYear(year)`, `loadMonth(year, month)`, y
  banderas de carga y error. **Cada navegación recarga**: son doce consultas
  en el servidor para el año, y es un solo usuario; no hay problema de carga
  que justifique una caché que pueda mostrar cifras viejas.

### 7.4 Pantalla de año

Dos piezas, en este orden:

**a) El bloque "Lo que viene este año y no es de todos los meses".**

Es la respuesta directa a la necesidad 2, y **se deriva en el front de lo que
el endpoint de año ya devuelve** — sin cambios en el API:

- Se agrupan por `id` las líneas de `months[].expenses`, **contando solo los
  meses con `source === 'proyectado'`**.
- Un `id` presente en **3 meses o menos** de los proyectados es irregular.
- Su **mes de cargo** es aquel en cuyo `expenses[]` aparece.
- Su **mes de salida de caja** es aquel en cuyo `cardPayments[].declared`
  aparece — que para un gasto cargado a tarjeta **no es el mismo**.

El filtro a meses proyectados no es un detalle: **un mes real solo contiene las
filas que existían cuando se generó** (`fromRealMonth` no proyecta plantillas).
Contando meses reales, un gasto mensual que nació o murió a mitad de año sale
marcado como irregular, y uno declarado hace poco no sale del todo — en
producción, METLIFE, el impuesto del vehículo y el SOAT se crearon el
2026-12-18 y aparecen en cero meses de 2026. Sobre meses reales el bloque
mediría cualquier cosa menos lo que viene.

Por eso también: **si el año en curso no tiene ningún mes proyectado, la
pantalla abre en el año siguiente.** Hoy, 2026-12-21, diciembre es un mes real
abierto y no queda nada por proyectar en 2026, así que `/budget` lleva a 2027 —
que es donde están el SOAT y el impuesto del vehículo. Un año enteramente en el
pasado al que se navegue a propósito no muestra el bloque: no hay nada que
venir.

Esa última distinción es importante y hay que mostrarla, porque es
precisamente la sorpresa que el módulo existe para evitar: el impuesto del
vehículo se cobra el 30 de junio pero la VISA de Occidente cierra el 15, así
que el dinero sale en julio. La fila se lee:

```
jun → jul · Impuesto Vehículo · $929.600 · pago VISA BdO
sep → oct · SOAT              · $792.800 · pago VISA BdO
```

Un gasto que no va a tarjeta muestra un solo mes.

**b) La tabla de los doce meses.**

```
PRESUPUESTO 2027                            Saldo inicial   $ ----------

 mes      ingresos    salida caja      libre        saldo
 ene        ---            ---          ---          ---      real
 feb        ---            ---          ---          ---      real
 mar        ---            ---          ---          ---
 ...
 jul        ---            ---          ---          ---    ← aprieta
```

Reglas de presentación:

- Columnas: mes, `totalIncomes`, `cashOutflow`, `freeAmount`, `runningBalance`,
  y el sello de `source`.
- **`freeAmount` negativo** → la celda en rojo. **`runningBalance` negativo** →
  la fila entera destacada. Son los anti-objetivos 2 y 3 del diseño del módulo
  puestos en pantalla.
- El sello `real` solo aparece cuando `source === 'real'`; un mes proyectado no
  lleva adorno, porque la mayoría lo son y el ruido no informa.
- Cada fila enlaza a `/budget/:year/:month`.
- El mes en curso se distingue visualmente.
- `openingBalance` va en la cabecera, no como fila: no es un mes. Cuando llega
  **nulo** (§7.1-bis c) la cabecera dice **"sin saldo inicial"**; cuando llega
  en **0** dice "$0", porque entonces sí es un cierre en cero. Para 2027 toma el
  cierre real de diciembre de 2026, que es un dato; para 2028 en adelante será
  nulo mientras 2027 no tenga diciembre.

**Selector de año:** `MonthPicker` con `maxDetail="decade"`, que ya devuelve
solo el año. Reutilizar en vez de escribir un `<select>` nuevo.

### 7.5 Pantalla de mes

Cabecera con el nombre del mes, el sello `real`/`proyectado`, y un enlace
"Ir a pagar este mes" al Dashboard. Ese enlace es la regla del caso C hecha
visible: aquí se planea, allá se paga.

**El enlace solo aparece para los meses que el Dashboard sabe mostrar**: el
anterior, el actual y el siguiente. El Dashboard es la ruta índice `/` con el
mes en `useState` y un selector de `[-1, 0, +1]`; no acepta parámetro de mes.
Como meses reales son todos los pasados desde 2023, un enlace puesto por
`source === 'real'` llevaría casi siempre a un Dashboard mostrando otro mes.
Darle al Dashboard una ruta con año y mes arreglaría eso, pero contradice el
no-objetivo de no tocarlo; no se hace aquí.

Debajo, una franja de totales, con `freeAmount` como la cifra grande, porque es
la respuesta a "cuánto me queda":

```
Ingresos  $ ----------      Salida de caja  $ ----------      LIBRE  $ ----------
```

Y luego tres bloques:

1. **Ingresos** — `incomes[]`.
2. **Gastos de caja** — las líneas de `expenses[]` que cumplen
   `creditCard === false` **y** `paymentForCreditCardId === null`. Son las que
   salen de la cuenta este mes y no son el pago de una tarjeta. Los dos campos
   vienen de §7.1-bis, y son los mismos con los que el API suma: sin ellos este
   bloque no cuadra.
3. **Pagos de tarjeta** — `cardPayments[]`, uno por tarjeta, **plegables**.
   Plegado muestra nombre y `amount`. Desplegado muestra los cargos de
   `declared[]` que lo componen — *esto es la respuesta a "pago las tarjetas
   pero no sé qué estoy pagando"*, y es la razón de ser de la pantalla.
   Cuando `amount > baseline`, se indica que el piso declarado lo elevó por
   encima del histórico; cuando `amount === baseline`, que es el histórico.

4. **Cargado a tarjeta este mes** — las líneas de `expenses[]` con
   `creditCard === true`. **No suman a los totales del mes**, y el bloque lo
   dice: es lo que se cargó ahora y sale después.

Ese cuarto bloque existe porque sin él ese dinero **no aparece en ninguna
parte** de la pantalla de su mes. Un cargo hecho en el mes M no está en los
`cardPayments` de M: ahí viven los cargos de M-1 y M-2, según el ciclo de
facturación. El cargo de M sale en el DTO de M+1 o M+2. Con la regla original
— "aparecen dentro del pago de su tarjeta" — el SOAT cargado el 24 de
septiembre se habría esfumado de septiembre para reaparecer en octubre sin
explicación. Cada línea del bloque indica el mes en que el dinero sale, que se
obtiene buscando ese `id` en los `cardPayments[].declared` de los meses
siguientes.

Las líneas de este bloque **no se listan en "Gastos de caja"** y las de "Gastos
de caja" no se listan aquí: cada peso aparece en un solo bloque, y solo los
bloques 2 y 3 suman a la salida de caja.

Una línea con `id` negativo es la que el presupuesto sintetiza para una tarjeta
con cargos pero sin gasto declarado como su pago. Se muestra con su nombre tal
cual viene y **no enlaza** a ninguna ficha de gasto, porque no existe tal
gasto.

### 7.6 Cómo se presenta la incertidumbre

Esto es el anti-objetivo 3, y es la parte que más fácil se hace mal:

| `basis` | Cómo se ve |
|---|---|
| `declarado` | La cifra sola. Es un número que el dueño puso; no necesita disculpa. |
| `historico` | La cifra, y debajo en pequeño el rango `min`–`max`. |
| `plantilla` | La cifra, marcada **"sin histórico"**. |

Además, `volatile: true` (coeficiente de variación > 0.25) agrega un indicador
de advertencia junto al rango. Un gasto volátil con rango amplio es
información, no un defecto: dice "este número puede moverse".

## 8. Mis llamadas (decisiones que tomé yo, no el dueño)

Están aquí para que las revise y corrija si alguna no le cuadra:

1. **Sin edición de `budget_override` en esta entrega.** El endpoint de
   escritura no existe; añadirlo es trabajo de API, no de front. La propuesta
   es mirar el presupuesto un par de meses primero: si los estimados sirven, el
   override nunca hizo falta; si estorban, se construye después sabiendo
   exactamente qué corregir. **Esta es la decisión más grande del documento y
   la que más probable es que quiera cambiar.**
2. **Sin gráficas.** Tabla, con color en las celdas que importan. Una barra
   de proporción en CSS puro es posible más adelante sin dependencias.
3. **El documento vive en el repo del front**, que es donde se construye, con
   enlace al diseño del módulo en el repo del API.
4. **Año por defecto = año en curso.**
5. **Sin caché entre navegaciones** (§7.3).
6. **El umbral de "irregular" es ≤ 3 meses** (§7.4a). Captura anual,
   semestral y cuatrimestral; deja fuera la bimestral, que con seis
   ocurrencias ya no sorprende.

Las siguientes salieron de la revisión del documento y las resolví yo:

7. **"Lo que viene" cuenta solo meses proyectados, y `/budget` abre en el año
   siguiente cuando el actual ya no tiene ninguno** (§7.4a). Sin esto, la
   pantalla de entrada de hoy mostraría un bloque construido con meses pasados
   y falsos positivos.
8. **El enlace al Dashboard solo sale para mes anterior, actual y siguiente**
   (§7.5), en vez de para todo mes real. La alternativa era darle al Dashboard
   una ruta con año y mes, que contradice el no-objetivo de no tocarlo.
9. **Cuarto bloque "Cargado a tarjeta este mes"** (§7.5). Sin él, un cargo
   hecho en el mes no aparece en la pantalla de ese mes.
10. **El saldo inicial ausente se rotula, no se muestra como cero** (§7.4b).
11. **La latencia se mide, no se adivina.** `getYear` son doce `getMonth`, cada
    uno con su consulta de mes con relaciones, la de tarjetas, dos `chargesOf`
    y una llamada al estimador por línea; con ~53 gastos pueden ser más de mil
    consultas por carga. Aun así es una pantalla que se abre una vez al mes: se
    construye tal cual, se mide, y solo si pasa de unos pocos segundos se
    revisa la decisión 5 (sin caché). Optimizar antes de medir sería adivinar.

## 9. Lo que queda al constructor

- La estructura exacta de componentes y los nombres de clases de Bootstrap,
  siguiendo lo que ya hacen `Dashboard` y sus tablas.
- El orden y el colapso de columnas en pantallas angostas.
- El nivel de pruebas: el repo no tiene suite, pero `@testing-library/react`
  está instalado. Como mínimo, pruebas sobre la derivación del bloque
  "lo que viene" (§7.4a) y sobre que los totales no sumen `cardPayments` dos
  veces (anti-objetivo 4) — son lógica, no presentación, y son donde un error
  pasa desapercibido.
- El manejo de carga y error de las dos pantallas.

## 10. Decisiones del dueño (resueltas el 2026-12-21)

1. **El cambio de §7.1-bis en el API va dentro del alcance**, antes del front.
   Añadir `paymentForCreditCardId` y `creditCard` a `BudgetLine`. Es trabajo de
   API — la aproximación C se eligió en parte por no tener que tocarlo — pero
   sin esos dos campos la pantalla de mes muestra el pago de cada tarjeta dos
   veces y lista como gasto de caja 184 filas que el API excluye de
   `cashOutflow`. No es presentación: es la pantalla mintiendo sobre cuánto
   queda.
2. **Datos para construir y verificar: seed sintético local, verificación en
   producción por el dueño.** Se descartó restaurar el respaldo
   (`~/cuentas-claras-backup-2026-12-17-1857.sql`) en la máquina de
   desarrollo: son datos financieros personales y no hacen falta para
   construir. El seed reproduce la *forma* de los datos — meses reales y
   proyectados, gastos cargados a tarjeta, pagos de tarjeta, un gasto anual,
   filas con `creditCard = 1` y `creditCardId` nulo — con cifras inventadas.
   La verificación final la hace el dueño en producción con su propia sesión,
   porque reconoce sus propias cifras. La base local queda en modo lectura y
   escritura; la de producción, solo lectura.

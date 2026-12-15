# Bitácora

Space where technical decisions and deliverables are explained regarding.

## Miniretos 1-4

    Here are the works for the first day.

### Minireto 1

#### Data Dictionary

The table printed by `src/explore.js` is built from the `sales` array in `src/data.js`. Each record has the following properties:

| Property | Type | Meaning |
| --- | --- | --- |
| `id` | number (integer) | Unique consecutive identifier of the sales record. |
| `date` | string (`YYYY-MM-DD`) | Date on which the sale was made, in ISO calendar-date format. |
| `client` | string | Code that identifies the customer who made the purchase (for example, `C01`). |
| `product` | string | Name of the product sold, including its presentation or size when applicable (for example, `Origen Huila 500 g`). |
| `city` | string | City where the sale took place. Note that one record uses lowercase (`medellín`), so values are not normalized. |
| `amount` | number (integer) | Number of units of the product purchased in the sale. A value of `0` is present in the dataset. |
| `price` | number (integer) | Unit price of the product in Colombian pesos (COP); it does not include the quantity. |

---

#### Edge Cases Detected

| # | Issue | Evidence in the data | Decision |
| --- | --- | --- | --- |
| 1 | Inconsistent city names: the same city is stored with different capitalization. | `id: 5` has `city: 'medellín'` (lowercase), while `id: 1` and `id: 4` have `city: 'Medellín'`. | Normalize city values before grouping or reporting: trim whitespace, strip combining diacritics (`U+0300–U+036F`) and lowercase into a comparison key, so both variants become `medellin` (implemented by `Normalize` in `src/analytics.js`). Keep the original value in the raw layer for traceability and add a validation rule to reject new non-canonical spellings. |
| 2 | Sale with zero units: a record has a product and a price but no quantity. | `id: 8` (`client: C06`, `Origen Huila 500 g`) has `amount: 0` and `price: 42000`. | Treat it as a non-revenue event: flag it, exclude it from units-sold and revenue calculations (otherwise revenue is unchanged but the row distorts counts and averages), and confirm with the business whether it is a cancelled order, a sample, or a data-entry error. Keep the row in the raw dataset rather than deleting it. |
| 3 | Clients are only opaque codes with no master data, so they cannot be validated and repeating codes are easy to miscount. | `client` values are codes such as `C01`–`C08`; `C01` appears in `id: 1`, `4` and `11`, and there is no client name or registry in the dataset. | Add a client catalog and validate every code against it to catch typos or unknown clients. Compute customer metrics from distinct codes (8 unique clients, not 12 rows) so repeat purchases are not counted as new customers. |
| 4 | A client whose only transaction is the zero-amount sale would disappear from valid-sale reports. | `C06` appears only in `id: 8`, the record with `amount: 0`. | After excluding zero-quantity sales, flag `C06` as a client with no valid purchase and verify whether the order should be reclassified or the client is inactive; do not silently drop the code from the client dimension. |

---

### Minireto 2

No `reduce`, `map` or other shortcuts at this stage. Each metric gets its own pass over the data so every step is visible. The implementation lives in `src/analytics.js` and exports `totalSold`, `unitsSold`, `wholesale`, `averageTicket` and `salesByCity`.

Shared rule: `isValidSale(sale)` is `quantity(sale) > 0 && Number.isFinite(sale.amount) && Number.isFinite(sale.price)`. Invalid sales are skipped by every metric. Revenue per sale is `salePrice(sale) = sale.amount * sale.price`.

Current helpers (state of `src/analytics.js`):

| Helper | Behavior |
| --- | --- |
| `Normalize(text)` | Returns `''` for non-strings; otherwise trims, decomposes with `NFD`, removes combining diacritics with `/[\u0300-\u036f]/g` and lowercases with `toLocaleLowerCase()`. |
| `isValidSale(sale)` | The validity rule above. It reads `sale.amount` directly, so it does not guard `null`/`undefined`. |
| `salePrice(sale)` | `sale.amount * sale.price`. |
| `quantity(sale)` | Coerces `sale.amount` with `Number()` and returns `0` if it is not finite; returns `0` for a null sale. |
| `price(sale)` | Same coercion for `sale.price`; currently not used by any metric. |
| `countValidSales(sales)` | Counts valid sales with an explicit loop; currently not exported. |

#### 1. Total revenue — `totalSold`

- Traverse: every record in `sales`.
- Condition: `isValidSale(sale)`.
- Accumulate: `salePrice(sale)` into `total`.
- Initial value: `total = 0` (adding nothing must yield zero).

```text
total = 0
for each sale in sales:
    if isValidSale(sale):
        total = total + salePrice(sale)
return total
```

#### 2. Units sold — `unitsSold`

- Traverse: every record in `sales`.
- Condition: `isValidSale(sale)`.
- Accumulate: `quantity(sale)` into `units`.
- Initial value: `units = 0`.

```text
units = 0
for each sale in sales:
    if isValidSale(sale):
        units = units + quantity(sale)
return units
```

#### 3. Largest sale — `wholesale`

- Traverse: every record in `sales`.
- Condition: `isValidSale(sale)` and the sale value is greater than the current maximum.
- Accumulate: keep the highest `salePrice(sale)` and the record that produced it.
- Initial value: `highestSale = null`, `highestValue = 0`, so the first valid sale necessarily becomes the maximum.

```text
highestSale = null
highestValue = 0
for each sale in sales:
    if not isValidSale(sale): continue
    value = salePrice(sale)
    if highestSale === null or value > highestValue:
        highestSale = sale
        highestValue = value
return highestSale
```

#### 4. Average ticket — `averageTicket`

- Traverse: every record in `sales`.
- Condition: `isValidSale(sale)`.
- Accumulate: `total` and the number of valid purchases `valid`.
- Initial value: `total = 0`, `valid = 0`; guard the division so an empty dataset does not produce `NaN`.

```text
total = 0
valid = 0
for each sale in sales:
    if isValidSale(sale):
        total = total + salePrice(sale)
        valid = valid + 1
if valid === 0: return 0
return total / valid
```

---

#### Empty-array behavior (decided before testing)

| Function | `[]` returns | Reason |
| --- | --- | --- |
| `totalSold([])` | `0` | The accumulator starts at `0` and no sale is added. |
| `unitsSold([])` | `0` | No units were shipped. |
| `wholesale([])` | `null` | There is no record to return, so `null` is an explicit "no sale" sentinel; returning `undefined` or a fabricated object would be misleading. |
| `averageTicket([])` | `0` | There are no purchases; returning `0` avoids `NaN` from dividing by zero. |
| `salesByCity([], 'Medellín')` | `0` | No records match any city. |

#### Test

A single test file is kept in sync with the current exports:

- `src/test.js`: Keeps its own structure (three `cases`, `describeSale`, `console.table` of results, and a list of 18 checks printed as PASS/FAIL with an exit code).

Verified by running `node src/test.js`: 18/18 checks passed.

| Function | Full array (`sales`) | Single element (`[sales[0]]`) | Empty array (`[]`) |
| --- | --- | --- | --- |
| `totalSold` | `985000` | `84000` | `0` |
| `unitsSold` | `21` | `2` | `0` |
| `wholesale` | `sales[9]` (`id: 10`, `168000`) | `sales[0]` (`id: 1`) | `null` |
| `averageTicket` | `985000 / 11` ≈ `89545.45` | `84000` | `0` |
| `salesByCity` (Medellín) | `356000` (including lowercase `medellín`) | `84000` | `0` |

An extra test checks the zero-quantity record (`id: 8`) alone: it yields `0`, `0`, `null` and `0` respectively, confirming that it is not treated as a valid sale.

#### Manual verification 1 — `totalSold(sales)`

Hand calculation, adding `sale.amount * sale.price` row by row and skipping `id: 8` because `amount = 0`:

| Step (`id`) | amount | price | Sale value | Running total |
| --- | ---: | ---: | ---: | ---: |
| 1 | 2 | 42000 | 84000 | 84000 |
| 2 | 1 | 26000 | 26000 | 110000 |
| 3 | 1 | 95000 | 95000 | 205000 |
| 4 | 1 | 42000 | 42000 | 247000 |
| 5 | 3 | 45000 | 135000 | 382000 |
| 6 | 2 | 26000 | 52000 | 434000 |
| 7 | 1 | 120000 | 120000 | 554000 |
| 8 | 0 | 42000 | skipped | 554000 |
| 9 | 2 | 45000 | 90000 | 644000 |
| 10 | 4 | 42000 | 168000 | 812000 |
| 11 | 1 | 95000 | 95000 | 907000 |
| 12 | 3 | 26000 | 78000 | 985000 |

Manual result: **985000 COP**

#### Manual verification 2 — `wholesale(sales)`

Hand calculation, comparing each valid sale value against the running maximum:

| Step (`id`) | Sale value | Max before | Max after | Winning `id` |
| --- | ---: | ---: | ---: | ---: |
| 1 | 84000 | none | 84000 | 1 |
| 2 | 26000 | 84000 | 84000 | 1 |
| 3 | 95000 | 84000 | 95000 | 3 |
| 4 | 42000 | 95000 | 95000 | 3 |
| 5 | 135000 | 95000 | 135000 | 5 |
| 6 | 52000 | 135000 | 135000 | 5 |
| 7 | 120000 | 135000 | 135000 | 5 |
| 8 | skipped | 135000 | 135000 | 5 |
| 9 | 90000 | 135000 | 135000 | 5 |
| 10 | 168000 | 135000 | 168000 | 10 |
| 11 | 95000 | 168000 | 168000 | 10 |
| 12 | 78000 | 168000 | 168000 | 10 |

Manual result: **`sales[9]` (`id: 10`), 168000 COP**

### Minireto 3

`totalSoldM(sales)`

- **What do I traverse?** The sales array with reduce.
- **What do I filter?** Invalid sales; skip entries where isValidSale(sale) is false.
- **What do I transform?** Each valid sale into its monetary value with salePrice(sale).
- **What do I accumulate?** The total sold amount in the reducer accumulator (acc).
- **How do I group?** No grouping; I produce a single numeric total.

`unitSoldM(sales)`

- **What do I traverse?** The sales array with reduce.
- **What do I filter?** Invalid sales; skip entries where isValidSale(sale) is false.
- **What do I transform?** Each valid sale into its unit count with quantity(sale).
- **What do I accumulate?** The total number of units sold in the reducer accumulator (acc).
- **How do I group?** No grouping; I produce a single numeric total.

`saleByCityM(sales, city)`

- **What do I traverse?** The sales array with filter, then reduce.
- **What do I filter?** Sales whose normalized city matches the normalized input city (normalizeText), and I guard with Boolean(sale); if the normalized input city is empty, I return 0.
- **What do I transform?** Each matching sale into its monetary value with salePrice(sale).
- **What do I accumulate?** The total sales value for that city in the reducer accumulator (acc).
- **How do I group?** No grouping by multiple cities; I select/aggregate only the requested city into one total.

`totalByCity(sales)`

- **What do I traverse?** The sales array with a for...of loop.
- **What do I filter?** Invalid sales (!isValidSale), non-string/empty normalized cities.
- **What do I transform?** Each valid sale into salePrice(sale) and normalize the city key with normalizeText.
- **What do I accumulate?** The monetary total per city in a Map
- **How do I group?** By normalized city name in a Map, keeping the first original city label; then I convert it to a plain object { city: total }.

`unitsPerProcduct(sales)`

- **What do I traverse?** The sales array with a for...of loop.
- **What do I filter?** Invalid sales (!isValidSale), non-string/empty normalized product names.
- **What do I transform?** Each valid sale into quantity(sale) and normalize the product key with normalizeText.
- **What do I accumulate?** The unit count per product in a Map.
- **How do I group?** By normalized product name in a Map, keeping the first original product label; then I convert it to a plain object { product: units }.

`topProductsPerValue(sales, k)`

- **What do I traverse?** The sales array with a for...of loop, then the grouped values array with sort and slice.
- **What do I filter?** Invalid sales (!isValidSale), empty normalized products, and invalid k values (!Number.isFinite(limit) || limit <= 0 returns []).
- **What do I transform?** Each valid sale into salePrice(sale); the grouped result into sorted product objects [{ product, value }].
- **What do I accumulate?** The monetary value per product in a Map.
- **How do I group?** By normalized product name in a Map, keeping the first original product label; then I rank groups by value descending and take the top k.

### Minireto 4

#### Error 1 — “Bogotá appeared twice”

- **Symptom:** When grouping sales by city, the same city appeared more than once due to variations in capitalization or accents.
- **Input that reproduces it:** `[{city:'Bogotá',amount:1,price:26000},{city:'bogotá',amount:1,price:26000},{city:'BOGOTÁ',amount:1,price:26000}]`.
- **Hypothesis:** The preliminary version grouped by the raw city value (`sale.city`) without normalizing the text.
- **Test performed:** The preliminary version was simulated with a function that accumulates by `sales.city`; the result was `{ Bogotá: 26000, 'bogotá': 26000, 'BOGOTÁ': 26000 }`. In the current version, `totalByCity` returns `{"Bogotá":78000}` for the same input.
- **Cause:** The city grouping key was not normalized.
- **Fix:** `totalByCity` normalizes the key with `normalizeText` (trim, lowercase, remove diacritics), groups by normalized city in a `Map`, and preserves the first original label as the output key (`src/analytics.js`).
- **Demonstration in v0.1:** With the actual data, `Object.keys(totalByCity(sales))` returns `["Medellín","Bogotá","Cali","Pereira"]`; Bogotá appears only once, with a total of `276000`.

### Error 2 — “Average ticket returned NaN when filtering for a day with no sales”

- **Symptom:** When calculating the average ticket for a day with no sales, the result was `NaN`.
- **Input that reproduces it:** An empty array `[]`, such as the result of filtering sales for a date with no records (`sales.filter(s => s.date === '2026-09-08')`).
- **Hypothesis:** The preliminary version calculated `total / valid` without handling the `valid === 0` case, producing `0 / 0 = NaN`.
- **Test performed:** The preliminary version was simulated with `return total/valid`; for `[]`, it returned `NaN`. In the current version, `averageTicket([])` returns `0` and `Number.isNaN(averageTicket([]))` is `false`.
- **Cause:** Division by zero when there are no valid sales.
- **Fix:** `averageTicket` counts valid sales and returns `0` when `valid === 0` before dividing (`src/analytics.js`).
- **Demonstration in v0.1:** `sales.filter(s => s.date === '2026-09-08')` has length `0`; `averageTicket(...)` returns `0`, not `NaN`.

## Miniretos 5-8

### Minireto 5

#### Question

If `n` (the number of sales) is multiplied by 10, by what factor does the operation count grow for `totalSoldInstrumented`, `wholesaleInstrumented` and `totalByCityInstrumented`?

Prediction: **approximately 10x for each function** (linear growth, O(n)). Visits and the `totalSoldInstrumented` total are exactly 10x.

| Function | Visits | Comparisons | Total operations |
| --- | --- | --- | --- |
| `totalSoldInstrumented` | `n` → exactly 10x | `n` (1 validity check per sale) → exactly 10x | `2n` → exactly 10x |
| `wholesaleInstrumented` | `n` → exactly 10x | `n + v` (1 validity check per sale, 1 maximum check per valid sale) → ~10x | `2n + v` → ~10x |
| `totalByCityInstrumented` | `n` → exactly 10x | `n + v + c` (1 validity check per sale, 1 empty-key check per valid sale, 1 Map-lookup check per valid sale with a non-empty normalized city) → ~10x | `2n + v + c` → ~10x |

(`v` = valid sales, `c` = valid sales with a non-empty normalized city; `c ≤ v ≤ n`.)

Every instrumented function makes a single counted pass over the array and performs a bounded number of counted operations per element, so each total lies between `2n` and `4n`. None of them nests an iteration over `n` inside another. `totalByCityInstrumented` also iterates once over the Map's distinct cities, but that loop is uncounted, not nested, and bounded by the fixed city list. Map lookups count as one operation each. The ratio is exactly 10x only when the proportion of valid sales stays the same; with random or small inputs it may deviate slightly. Operations that are not instrumented (`salePrice`, `normalizeText`, `isValidSale`) are outside the count. This prediction is written before running any measurement.

#### Prediction vs measurement

`node src/measure.js` runs each function over data from `salesGenerator(n)` for `n = 100, 1000, 10000, 100000`. The counter adds one operation per visited element and one per evaluated condition, so the reported total is `visits + comparisons`.

| n | `totalSoldInstrumented` | `wholesaleInstrumented` | `totalByCityInstrumented` | `firstSale` |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 200 | 300 | 400 | 2 |
| 1000 | 2000 | 3000 | 4000 | 2 |
| 10000 | 20000 | 30000 | 40000 | 2 |
| 100000 | 200000 | 300000 | 400000 | 2 |

Growth factor relative to `n = 100`:

| n | `totalSoldInstrumented` | `wholesaleInstrumented` | `totalByCityInstrumented` | `firstSale` |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 1x | 1x | 1x | 1x |
| 1000 | 10x | 10x | 10x | 1x |
| 10000 | 100x | 100x | 100x | 1x |
| 100000 | 1000x | 1000x | 1000x | 1x |

The prediction was 10x for every 10x increase in `n` for the three instrumented functions. The measurement confirms it exactly: 10x, 100x and 1000x, with no deviations because `salesGenerator` always produces valid sales (`amount` between 1 and 5, finite positive `price`), so `v = n` and `c = n` in the predicted formulas. The resulting totals match `2n`, `3n` and `4n`.

#### Complexity classification

| Function | Class | Justification from the code | Justification from the numbers |
| --- | --- | --- | --- |
| `firstSale` | **O(1)** | No loop: one length check (`sales.length === 0`) and a direct read of `sales[0]`. The work does not depend on `n`. | Always 2 operations (1 comparison + 1 visit) and a 1x growth factor for every input size. |
| `totalSoldInstrumented` | **O(n)** | A single `for...of` over the sales, with one visit and one validity check per element: `2n` counted operations. | 200 → 200000 as `n` goes 100 → 100000; exactly 10x per 10x `n`. |
| `wholesaleInstrumented` | **O(n)** | One pass over the sales: one visit and one validity check per sale, plus one comparison against the running maximum per valid sale: `2n + v`. | 300 → 300000; with `v = n` this is `3n`, growing 10x per 10x `n`. |
| `totalByCityInstrumented` | **O(n)** | One pass over the sales: one visit and one validity check per sale, plus an empty-key check and a Map-lookup check per valid sale: `2n + v + c`. The later loop over distinct cities is not nested and is bounded by the fixed city list. | 400 → 400000; with `v = c = n` this is `4n`, growing 10x per 10x `n`. |

No measured function is quadratic. Each is O(n): the code has a single pass over the input (plus, in `totalByCityInstrumented`, one separate, non-nested pass over at most `n` distinct cities), so the counted operations lie between `2n` and `4n` for any input. A quadratic algorithm would need about 100x as many operations when `n` grows 10x, or a loop over `n` nested inside another loop over `n`; the counters show exactly 10x and no such nesting exists. This assumes O(1) average cost for `Map.get`/`Map.set` and bounded-length city strings. The higher constant factor of `totalByCityInstrumented` (4 operations per sale versus 2 for `totalSoldInstrumented`) changes the cost but not the asymptotic class.

### Minireto 6

#### Trace of `recurringClients` with five sales

Input (client codes only): `['C01', 'C02', 'C01', 'C03', 'C02']`.

Counting rule: one comparison is counted for each evaluation of `sales[i].client === sales[j].client` and for each loop-condition check (`i < n`, `j < n`). `recurring.includes(...)` calls and their internal scans are reported separately because they are only evaluated after a match.

| (i, j) | Clients compared | `client === client` | `includes` evaluated? | `recurring` after |
| --- | --- | --- | --- | --- |
| (0, 1) | C01 vs C02 | false | no | [] |
| (0, 2) | C01 vs C01 | true | yes, C01 not found | [C01] |
| (0, 3) | C01 vs C03 | false | no | [C01] |
| (0, 4) | C01 vs C02 | false | no | [C01] |
| (1, 2) | C02 vs C01 | false | no | [C01] |
| (1, 3) | C02 vs C03 | false | no | [C01] |
| (1, 4) | C02 vs C02 | true | yes, C02 not found | [C01, C02] |
| (2, 3) | C01 vs C03 | false | no | [C01, C02] |
| (2, 4) | C01 vs C02 | false | no | [C01, C02] |
| (3, 4) | C03 vs C02 | false | no | [C01, C02] |

Result: `['C01', 'C02']`. The 10 rows are all pairs with `i < j`, so the function makes **10 client-to-client comparisons** for `n = 5`. It makes 2 `includes` calls, whose internal scans compare 0 and 1 entries (1 internal comparison total for this input). Loop-condition checks are 6 for `i < n` and 15 for `j < n`, giving 21. Total explicit comparisons: **31**.

#### Generalization for n sales

| Counted item | n = 5 | General n | Growth |
| --- | ---: | --- | --- |
| Client-to-client comparisons | 10 | `n(n - 1) / 2` | O(n²) |
| Loop-condition checks | 21 | `(n + 1) + n(n + 1) / 2 = (n + 1)(n + 2) / 2` | O(n²) |
| Explicit comparisons total | 31 | `n² + n + 1` | O(n²) |
| `includes` calls | 2 | at most `n(n - 1) / 2` | O(n²) |
| Internal `includes` comparisons | 1 (data-dependent) | input-dependent; worst case O(n³) | see note |

The pair count is the number of combinations of two sales, `C(n, 2) = n(n - 1) / 2`, so multiplying `n` by 10 multiplies the client comparisons by about 100. This is why the nested loops put `recurringClients` in **O(n²)**, the first quadratic example in this project (the instrumented functions were O(1) and O(n)).

Note on the cost model: `includes` scans the current `recurring` array. In this trace it adds only 1 internal comparison. If those internal comparisons are counted and many repeated clients are placed after many distinct clients, each of the O(n²) matching pairs can scan O(n) entries, giving an O(n³) worst case. The usual classification based on the explicit pair comparisons remains O(n²), and the trace above uses that rule.

#### Execution time of `recurringClients`

| n | Pairs `n(n - 1) / 2` | Time (ms) | Factor vs previous n | Factor vs n = 1000 | Pair factor vs n = 1000 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1000 | 499500 | 10.212 | - | 1.00x | 1.00x |
| 2000 | 1999000 | 27.884 | 2.73x | 2.73x | 4.00x |
| 4000 | 7998000 | 104.985 | 3.77x | 10.28x | 16.01x |
| 8000 | 31996000 | 660.349 | 6.29x | 64.66x | 64.06x |
| 16000 | 127992000 | 3059 | 4.63x | 299.55x | 256.24x |

#### Effect of doubling n on the measured time

If the time grows like `n²`, then doubling `n` should make the time about 4 times longer. The measured factors were 2.73x, 3.77x, 6.29x and 4.63x. They vary quite a bit, but they are much closer to 4 than to 2 (what we would expect if the time grew in a straight line with `n`) or to 1 (if the time did not change at all).

The measurements are not perfectly regular, and there are possible reasons for that, although I did not check them:

- **The first step (2.73x) is low.** At small sizes the times are very short (10 to 28 ms), and the first run is slower than normal because Node needs a moment to optimize the code the first time it runs.
- **The 6.29x step is high.** Possible causes are Node's automatic memory cleanup running in the middle of the test, and the computer handling larger amounts of data less efficiently. Another cause is that each `recurring.includes` check gets slower as the `recurring` list grows.
The overall picture is clearer than the individual steps. From `n = 1000` to `n = 16000`, the input grows 16 times and the time grows 299.55 times. If the program were linear, we would expect about 16 times. The number of pairs to check grows 256.24 times, and the measured time is only about 17% above that (299.55 / 256.24 ≈ 1.17), which is a small difference. This confirms that the time grows with the number of pairs, as expected for O(n²).

#### Extrapolation to larger inputs

Using the measured point `T(16000) = 3059 ms` and the quadratic model `T(n) ≈ c · n²`:

| n | Scaling factor from n = 16000 | Estimated time |
| ---: | ---: | ---: |
| 100000 | ~39x | ~119500 ms (about 2.0 minutes) |
| 1000000 | ~3900x | ~11950000 ms (about 3.3 hours) |

#### Hidden cost of `recurring.includes`

The O(n²) classification counts only the explicit `client === client` comparisons in the nested loops. The second part of the `if` is also work: `recurring.includes(...)` walks the `recurring` array from the start until it finds the client or reaches the end. `recurring` can grow to `k`, the number of distinct clients (`k ≤ n`), so one call can cost up to O(n) comparisons.

`includes` is only evaluated when a pair of sales already has the same client. The number of such matching pairs can be O(n²). In the worst case those matches happen after `recurring` has already collected many distinct clients, so each of the O(n²) calls can scan O(n) entries. The hidden cost is therefore O(n² · n) = O(n³), not O(n²).

Concrete worst case: take `k = n/4` filler clients with 2 sales each (that uses `n/2` sales). Each filler group produces one match, and after them `recurring` holds k clients. Then put `m = n/2` sales of one new client X. For X, the first matching pair scans the k filler entries and pushes X; the remaining `C(m, 2) - 1` pairs scan about k + 1 entries each. The cost is roughly `(k + 1) · C(m, 2) ≈ (n/4) · (n²/8) = n³/32`, which dominates the small `k²` cost of the filler phase. So the true worst case of this implementation is O(n³).

Why the measurements did not show it: `salesGenerator` spreads sales over many clients with only a few sales each, so `recurring` stays modest and the scans are short. The five-sale trace also hides it: the two `includes` calls scan 0 and 1 entries (1 internal comparison). The O(n²) label remains correct for the explicit pair comparisons, but the full operation count of this implementation is O(n³) in the worst case.

A `Set` would remove this hidden term: `seen.has(client)` and `seen.add(client)` are O(1) on average, so the nested pair comparisons would again be the only quadratic part.

#### CONCLUSION

The report slows down because, to find customers who bought more than once, it checks every sale against every other sale. With 1,000 sales that is about half a million checks; with 16,000 it is nearly 128 million. Doubling the number of sales does not double the work — it roughly quadruples it. On top of that, each time it finds a repeat customer it goes back through the list of customers already found, and that list keeps growing, which makes the slowest cases worse. In our test, 16,000 sales took 3 seconds; 100,000 would take about 2 minutes and one million several hours. To keep the report fast as sales grow, the way repeated customers are looked up should be changed so it does not review everything over and over.

### Minireto 7

#### City totals: how much work each version does

Four functions in `src/analytics.js` calculate the total sales value for one city:

| Function | How it works |
| --- | --- |
| `salesByCity(sales, city)` | One explicit loop over the sales. |
| `saleByCityM(sales, city)` | `filter` and then `reduce`. |
| `totalCityChain(sales, city)` | `map`, then `filter`, then `map`, then `reduce`, one after another. |
| `totalCitySinglePass(sales, city)` | One explicit loop; it does not build temporary arrays. |

All four apply the same rule: normalize the requested city, return `0` if it is empty, ignore invalid sales, and add the value of each matching sale. They were checked against `salesByCity` with 10,000 generated sales in five runs, and all returned the same result.

#### Work per version

| Function | Times the data is walked | New arrays created | Time | Extra space |
| --- | --- | --- | --- | --- |
| `salesByCity` | 1 | 0 | O(n) | O(1) |
| `saleByCityM` | 2 | 1 | O(n) | O(n) |
| `totalCityChain` | 4 | 3 | O(n) | O(n) |
| `totalCitySinglePass` | 1 | 0 | O(n) | O(1) |

`n` is the number of sales and `m` is the number of sales left after filtering (`m <= n`). The chained version walks `n + n + m + m` items, at most `4n`. It also copies every sale into a new object and builds three arrays. The single-pass version only keeps two numbers while it loops: the normalized city and the running total.

These counts were confirmed with the 12-record dataset: for Medellín, the chained version called `map` twice, `filter` once and `reduce` once and created three arrays; each loop version created none. All four returned `356000`.

#### Why four walks are still O(n)

Big O describes how the work grows when the input grows, not the exact number of steps. Four walks over the data mean roughly `4 × n` steps, and the multiplier 4 is a constant: it does not change when `n` changes. The same rule removes other fixed numbers, such as the `7` in `2n + 7`. So both `n` steps and `4n` steps are written as O(n).

The four walks happen one after another, not one inside another, so no step is repeated for every sale. Doubling the sales from 1,000 to 2,000 roughly doubles the work of both versions (about 4,000 to 8,000 visited items for the chain). A quadratic result would quadruple it, and that needs loops inside loops, which these functions do not have.

#### Extra space used by every function in the engine

"Extra space" means memory the function creates in addition to the `sales` array it receives. `n` is the number of sales. The letters `p`, `c`, `m`, `d` and `r` stand for the number of distinct products, distinct cities, sales left after a filter, sales on a given day and repeated clients. Each of them can grow up to `n`, so the classification is done for the worst case, not for the four cities in the sample file.

#### Constant extra space: O(1)

| Function | Why |
| --- | --- |
| `normalizeText` | Creates one short string at a time, bounded by the length of the name, not by the number of sales. |
| `isValidSale`, `salePrice`, `quantity`, `price` | Only numeric conversions and comparisons. |
| `countValidSales`, `unitsSold`, `unitSoldM`, `totalSold`, `totalSoldM` | One numeric accumulator. |
| `salesByCity`, `totalCitySinglePass` | One normalized city string and one running total. |
| `wholesale`, `firstSale` | Keep a reference to an existing sale; they do not copy it. |
| `averageTicket` | Two numbers: total and count. |
| `countVisit`, `countComparison` | Change a counter that already exists. |
| `totalSoldInstrumented`, `wholesaleInstrumented` | Numbers only; the counter is supplied by the caller. |

#### Space proportional to the data: O(n)

| Function | What it keeps | Why it grows |
| --- | --- | --- |
| `totalByCity` | A `Map` and a plain object with one entry per distinct city. | The number of cities is small in the current data, but nothing limits it to four. With one new city per sale, the two structures grow with `n`. |
| `topProductsPerValue` | A `Map` with every distinct product, an array built from all those products, and the final slice of the top `k`. | Asking for the top 3 does not make it O(3): all products are stored and sorted first, and only then cut down. The memory peak happens before the slice. |
| `unitsPerProcduct` | A `Map` and a plain object with one entry per distinct product. | Same reason as `totalByCity`. |
| `saleByCityM` | The array returned by `filter` with the matching sales. | Up to `n` sales can match. |
| `totalCityChain` | An array of copies of all sales, an array of matches, and an array of values, plus the copied objects themselves. | Three arrays, but the first one already holds `n` items. |
| `salesOfTheDay` | The array returned by `filter` with that day's sales. | A single day can contain all the sales. |
| `totalByCityInstrumented` | The same `Map` and plain object as `totalByCity`. | The counters do not add memory; the grouping does. |
| `recurringClients` | The list of client codes found more than once. | Up to `n` codes can be repeated. Its time is O(n²) because of the nested loops, but its memory is only O(n), because no full table of pairs is built. |

#### Which city-total version stays in the engine

+After the comparison above, `totalCitySinglePass` is the version recommended for new code: one walk and no temporary arrays. `salesByCity` remains the public name used by `test.js` and `verify.js` and keeps its own explicit loop. `saleByCityM`, `totalCityChain` and `totalCitySinglePass` also remain exported so the technical lead can inspect and reproduce the comparison; none of them is called by `src/report.js`. Their measurements and the explanation of why all four are O(n) remain in the sections above.

The choice rests on what was already measured: one walk and no temporary arrays versus four walks, three arrays and a copy of every sale. For a function that returns one number, that is a real cost, while the readability gain of the chained steps is small: the loop states the same ideas in order (normalize, validate, compare, add) without hiding allocations. Because the generator check showed that the versions are interchangeable in output, there is no accuracy reason to keep the heavier one.

### Minireto 8

Creation of `PERFORMANCE.md`: measured performance report and optimization plan.

## Miniretos 9-12

### Minireto 9

#### Understand

- **Input**  
  sales: an array of records, the only field used is `client`; `n = sales.length`.
- **Output**  
  an array of client values that ocurrence than once.
- **Constraints**
  - Comparison stays strict (`===`), without trimming, lowercasing or normalizing client codes.
  - A code appears once in the result, in the same order as the current implementation.
  - The current order is the order of the **first occurrence** of each repeated client, not the second. Verified with `['A','B','B','A'] -> ['A','B']`.
  - Invalid sales are not filtered here: `amount`, `price` and `city` play no role.
  - Missing and non-string codes (`undefined`, `null`, numbers) keep their current equality behaviour.
  - A `null` sale record still throws, as before.

#### Borderline cases

| Input | Output | Why |
| --- | --- | --- |
| `[]` | `[]` | No pairs to compare |
| `['C011]` | `[]` | One pucharse cannot repeat |
| `['C01','C02','C01','C03','C02']` | `['C01','C02']` | Both repeat once each |
| `['A','B','B','A']` | `['A','B']` | Order follows the first occurence |
| `['A','A','A','B','B']` | `['A','B']` | Three pucharses still produces one entry |
| `[undefined,'A',undefined]` | `[undefined]` | `undefined` is compared strictly like any other code. |
| `[NaN,NaN]` | `[]` | Strict equality never matches `NaN` with itself. |
| `sales` | `['C01','C02','C03']` | Same results as before the change. |

#### Brut force and complexity

The current version compares every pair with `i < j`: `n(n - 1) / 2` client to client comparisions. For every match it also runs `recurring.includes(code)`, which scans the accumulated result. With many repeated codes and a large `recurring` list, that hidden scan gives an O(n³) worst case; counting only the pairs gives O(n²).

#### Optimization idea

Store a count per client in a `Map` during one pass over the sales. A `Map` keeps insertion order, so a second pass over its distinct entries emits repeated codes in the exact current order.

#### Timing of the three recurring-client versions

Method: `node src/measure.js` generates one dataset per `n` with `salesGenerator`, runs the brute-force version only for `n <= 10000`, and reports the median of 3 runs for it and 5 runs for the Set and Map versions using `process.hrtime.bigint()`. The script also checks sorted equality at `n = 1000` and `n = 10000` before printing times. `salesGenerator` has no fixed seed, so absolute values are machine- and data-dependent.

| Sales | Original | Set | Map | Repeated clients |
| ---: | ---: | ---: | ---: | ---: |
| 1,000 | 10.612 ms | 0.197 ms | 0.145 ms | 29 |
| 10,000 | 694.454 ms | 1.599 ms | 0.938 ms | 2197 |
| 100,000 | ~69,445 ms estimated | 9.474 ms | 9.734 ms | 5884 |

The original was not run at 100,000 sales; the script prints an estimate using `T(10000) × 100` because the number of pairs grows quadratically. The Set and Map versions stay below the one-second requirement at 100,000 sales. Sorted results from the three versions matched at 1,000 and 10,000 sales.

#### Time-memory trade-off

Let `n` be the number of sales, `u` the number of distinct client codes, and `r` the number of repeated codes (`r <= u <= n`).

| Version | Time | Extra space | What it keeps |
| --- | --- | --- | --- |
| Brute force | O(n²), up to O(n³) with the `includes` scans | O(r) | Only the result array. |
| Set version | O(n) | O(u + r), simplified to O(u) | One `Set` of seen clients and one `Set` of repeated clients. |
| Map version | O(n) | O(u + r), simplified to O(u) | One `Map` with a count per distinct client and the result array. |

The brute-force version spends almost no extra memory: it only stores codes once they are confirmed as repeated. That is attractive when very few clients repeat, but it compares every pair of sales and rescans the result with `includes`, so the work grows quadratically and can become cubic in the worst case.

The optimized versions build a small index of clients during one pass. That index costs memory: up to one entry per distinct client, so O(u) space, which is O(n) in the worst case when every sale has a different client. The Set version needs two sets; the Map version needs one map plus the final array, and each map entry stores the original client value with its count so the output keeps the same values and order.

The trade-off is favorable for this project because the requirement is response time. At 100,000 sales, the brute-force version is estimated at about 69 seconds, while the Set and Map versions ran in about 10 ms. The extra memory is proportional to distinct clients, not to whole sale objects, and the generator keeps the client pool well below `n`. If memory were the strictest constraint and repeats were rare, brute force would use less memory, but it is not usable for the scale.

### Minireto 10

#### Complexity

Assumptions: `n` = sales, `p` = catalog products, `u` = distinct clients, `c` = distinct cities. Map `get/set/has` is O(1) on average.

| Function | Time | Extra space | Justification |
| --- | --- | --- | --- |
| `giftCombo(catalog, value)` | O(p^2) | O(1) | Brute force checks every pair with nested loops (`i < j`); returns on first match. |
| `giftComboMap(catalog, value)` | O(p) | O(p) | One pass stores seen prices in a Map and checks `complement = value - price`. |
| `topProductPerCity(sales)` | O(n) | O(n) worst case | One pass groups sales by normalized city/product and counts frequencies with Maps; second pass scans grouped products to pick the max per city. |
| `firstUniqueClient(sales)` | O(n) | O(u) | Pass 1 counts clients in a Map; pass 2 returns the first client in original order with count 1. |

#### Optimized trace (`giftComboMap`, value = 87000)

Catalog order used: Nariño 250g (26000), Huila 500g (42000), Sierra 500g (45000), Filters (18000), Mug (35000), Huila 1kg (79000), French press (95000), Manual grinder (120000).

| Step | Product | Price | Complement (`87000-price`) | Complement in `seen`? | Action | `seen` (price -> product) |
| ---: | --- | ---: | ---: | --- | --- | --- |
| 0 | - | - | - | - | initial state | `{}` |
| 1 | Origen Nariño 250 g | 26000 | 61000 | No | store price | `{26000 -> Nariño 250g}` |
| 2 | Origen Huila 500 g | 42000 | 45000 | No | store price | `{26000 -> Nariño 250g, 42000 -> Huila 500g}` |
| 3 | Origen Sierra 500 g | 45000 | 42000 | Yes (`Huila 500g`) | return pair | `{26000 -> Nariño 250g, 42000 -> Huila 500g}` |

Result: `{ productA: 'Origen Huila 500 g', productB: 'Origen Sierra 500 g', value: 87000 }` (or same two products; first is the seen complement).

### Minireto 11

#### Sliding window (fixed size) and two pointers

Sacred data (`dailySales`, thousands of COP):

```js
const dailySales = [320, 410, 280, 390, 510, 620, 700, 300, 290, 450,
  480, 530, 610, 680, 350, 330, 420, 470, 560, 640,
  710, 380, 360, 440, 500, 590, 650, 720, 400, 370];
```

#### `bruteForceBestWeek(days, k)` (brute force)

For each possible start it sums `k` days from zero.

#### `bestWeek(days, k)` (sliding window)

It computes the first window once, then slides: `newSum = previousSum + enteringDay - leavingDay`. Each day enters the window once and leaves once, so total work is linear. `O(n)`.

First 3 windows (`k=7`, 0-based start index):

| Window | Start index | Days (indices) | Calculation | Total |
| ---: | ---: | --- | --- | ---: |
| 1 | 0 | 0-6 | `320+410+280+390+510+620+700` | 3230 |
| 2 | 1 | 1-7 | `3230 - 320 + 300` | 3210 |
| 3 | 2 | 2-8 | `3210 - 410 + 290` | 3090 |

Result for September (`k=7`): `start = 23` (0-based, day 24 in the list), `total = 3670`.

#### Verification and timing (same dataset / 100000 random days)

- `bruteForceBestWeek(dailySales, 7)` and `bestWeek(dailySales, 7)` both return `{ start: 23, total: 3670 }`.
- Both also agree on 100000 random generated days (`k=7`).
- Local timing from `node src/test.js` (ms, varies by machine/run): brute force September `0.038 ms`, sliding September `0.020 ms`; brute force 100000 days `0.723 ms`, sliding 100000 days `1.202 ms` (both O(n*k) with k=7 / O(n), same result).

#### `nearestPair(prices, budget)` (two pointers)

Sorts a copy of prices ascending (numeric), then uses `left` at start and `right` at end:

- if `sum > budget`, move `right--` to reduce sum.
- if `sum <= budget`, record candidate if it is closest/largest valid sum, then move `left++` to try to get closer without exceeding budget.

Never returns a pair above budget; returns `null` when there is no valid pair. Sorting dominates: `O(p log p)` time, `O(p)` extra space for the sorted copy; the two-pointer scan is `O(p)`.

Tests: budget `100000 -> {Filtros de papel x100, Origen Huila 1 kg, 97000}`, `140000 -> {Origen Sierra 500 g, Prensa francesa, 140000}`, `40000 -> null`.

#### Two-pointer trace (budget = 100000)

Catalog sorted by price: 18000 (Filtros), 26000 (Nariño 250g), 35000 (Taza), 42000 (Huila 500g), 45000 (Sierra 500g), 79000 (Huila 1kg), 95000 (Prensa), 120000 (Molino).

| Step | Left (product, price) | Right (product, price) | Sum | <= 100000? | Action | Best |
| ---: | --- | --- | ---: | --- | --- | --- |
| 1 | Filtros, 18000 | Molino, 120000 | 138000 | No | sum too high, move `right--` | `null` |
| 2 | Filtros, 18000 | Prensa, 95000 | 113000 | No | sum too high, move `right--` | `null` |
| 3 | Filtros, 18000 | Huila 1kg, 79000 | 97000 | Yes | valid candidate (best so far), move `left++` to try closer | `Filtros + Huila 1kg = 97000` |
| 4 | Nariño 250g, 26000 | Huila 1kg, 79000 | 105000 | No | sum too high, move `right--` | `Filtros + Huila 1kg = 97000` |
| 5 | Nariño 250g, 26000 | Sierra 500g, 45000 | 71000 | Yes | valid but smaller than 97000, move `left++` | `Filtros + Huila 1kg = 97000` |
| 6 | Taza, 35000 | Sierra 500g, 45000 | 80000 | Yes | valid but smaller than 97000, move `left++` | `Filtros + Huila 1kg = 97000` |
| 7 | Huila 500g, 42000 | Sierra 500g, 45000 | 87000 | Yes | valid but smaller than 97000, move `left++` | `Filtros + Huila 1kg = 97000` |

Pointers cross (`left >= right`), stop. Result: `{ productA: 'Filtros de papel x100', productB: 'Origen Huila 1 kg', value: 97000 }`.

### Minireto 12 (cierre v1.0)

#### What was built (MiniReto summary 1-12)

1. **MiniReto 1 (data exploration):** loaded Day 1 sales dataset and explored structure/records.
2. **MiniReto 2 (base metrics):** implemented core metrics (`totalSold`, `unitsSold`, `averageTicket`, `wholesale`, `salesByCity`) with validation.
3. **MiniReto 3 (grouping):** added grouped analytics (`totalByCity`, `unitsPerProcduct`, `topProductsPerValue`) and normalization.
4. **MiniReto 4 (report/checks):** built CLI report and consistency/test scripts for reproducible checks.
5. **MiniReto 5 (methods/verification):** compared loop vs array-method implementations (`verify.js`) and kept equivalent results.
6. **MiniReto 6 (instrumentation/measurement):** measured operations/time and documented growth in `PERFORMANCE.md`.
7. **MiniReto 7 (city implementations):** compared multiple city-total implementations (chain/single-pass/filter+reduce) and selected single-pass as preferred.
8. **MiniReto 8 (performance report):** formalized performance evidence and optimization plan.
9. **MiniReto 9 (recurring clients):** brute-force recurring clients, then optimized with Set/Map (`O(n)`).
10. **MiniReto 10 (catalog combos/frequency/unique):** `giftCombo` brute force + `giftComboMap` (complement Map), `topProductPerCity`, `firstUniqueClient`, with complexity table and 87000 trace.
11. **MiniReto 11 (window/two pointers):** `bruteForceBestWeek` vs `bestWeek` (sliding window) and `nearestPair` (sorted two pointers), with traces and timings.
12. **MiniReto 12 (delivery v1.0):** integrated optimized report (`node src/report.js [n]`), random-date generator for realistic data, v0.1 vs v1.0 measurements, product README, and final bitacora.

#### Optimization strategy (by case)

- **Validation + normalization once per value:** avoid invalid data and group city/product variants safely.
- **Single-pass accumulation:** totals/counters use O(1) extra state when possible.
- **Map/Set lookup (average O(1)):** replaced repeated searches/pair scans (`recurringClients`, `giftComboMap`, `topProductPerCity`, `firstUniqueClient`).
- **Sliding fixed window:** `bestWeek` reuses previous sum (`+entering -leaving`) instead of recomputing each window (`O(n)` vs `O(n*k)`).
- **Two pointers after numeric sort:** `nearestPair` moves pointers by sum vs budget (`O(p log p)` total, sort dominates).
- **Realistic generated data:** generator now emits random September 2026 dates per sale (no static date).

#### Delivery notes

- The final report uses optimized/non-quadratic functions; brute-force versions remain for comparison/tests.
- `node src/report.js 100000` runs under 5 seconds locally (measured ~263 ms end-to-end).
- Commit history was not rewritten to force "one commit per MiniReto"; this is an accepted process debt (as agreed).

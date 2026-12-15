/**
 * Manual test script for analytics functions and edge cases.
 */
const { sales } = require('./data');
const { catalog } = require('./catalog');
const { salesGenerator } = require('./generator');
const {
  totalSold,
  totalByCity,
  unitsSold,
  wholesale,
  averageTicket,
  salesByCity,
  recurringClients,
  totalCityChain,
  totalCitySinglePass,
  recurringClientSet,
  recurringClientsMap,
  giftCombo,
  giftComboMap,
  topProductPerCity,
  firstUniqueClient,
  nearestPair,
  bestWeek,
  bruteForceBestWeek,
  bestGrossWeek,
} = require('./analytics');

const cases = [
  { name: 'Full (12)', data: sales },
  { name: 'Single element', data: [sales[0]] },
  { name: 'Empty', data: [] },
];

const clients = (...codes) => codes.map((client, id) => ({ id: id + 1, client }));

const generatedSales = salesGenerator(5000);

const dailySales = [
  320, 410, 280, 390, 510, 620, 700, 300, 290, 450,
  480, 530, 610, 680, 350, 330, 420, 470, 560, 640,
  710, 380, 360, 440, 500, 590, 650, 720, 400, 370,
];

const randomDailySales100k = Array.from({ length: 100000 }, () => Math.floor(Math.random() * 1000));

const random100k = [];
for (let i = 0; i < 100000; i++) {
  random100k.push(Math.floor(Math.random() * 1000));
}

const sameClientsSorted = (a, b) =>
  JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

function describeSale(sale) {
  return sale === null ? 'null' : `id ${sale.id} (${sale.amount * sale.price})`;
}

console.log('=== Results by input ===');
const rows = [];
for (const testCase of cases) {
  rows.push({
    input: testCase.name,
    totalSold: totalSold(testCase.data),
    unitsSold: unitsSold(testCase.data),
    wholesale: describeSale(wholesale(testCase.data)),
    averageTicket: Number(averageTicket(testCase.data).toFixed(2)),
    'salesByCity(Medellín)': salesByCity(testCase.data, 'Medellín'),
    totalByCity: JSON.stringify(totalByCity(testCase.data)),
    recurringClients: JSON.stringify(recurringClients(testCase.data)),
    firstUniqueClient: firstUniqueClient(testCase.data),
  });
}
console.table(rows);

const checks = [
  ['totalSold([sales[0]]) = 84000', totalSold([sales[0]]) === 84000],
  ['totalSold([zero-quantity sale]) = 0', totalSold([sales[7]]) === 0],
  [
    'totalByCity groups case variants and skips invalid sales',
    JSON.stringify(totalByCity(sales)) ===
    JSON.stringify({ Medellín: 356000, Bogotá: 276000, Cali: 185000, Pereira: 168000 }),
  ],
  ['totalByCity([]) = {}', JSON.stringify(totalByCity([])) === '{}'],
  ['salesByCity(sales, "") = 0', salesByCity(sales, '') === 0],
  ['totalSold(sales) = 985000', totalSold(sales) === 985000],
  ['unitsSold(sales) = 21', unitsSold(sales) === 21],
  ['wholesale(sales) is id 10', wholesale(sales).id === 10],
  ['wholesale([sales[0]]) is id 1', wholesale([sales[0]]).id === 1],
  ['averageTicket(sales) = 985000 / 11', averageTicket(sales) === 985000 / 11],
  [
    'salesByCity(sales, "Medellín") = 356000 (includes "medellín")',
    salesByCity(sales, 'Medellín') === 356000,
  ],
  [
    'salesByCity ignores case and spaces ("  MEDELLÍN ") = 356000',
    salesByCity(sales, '  MEDELLÍN ') === 356000,
  ],
  ['salesByCity for a city with no sales = 0', salesByCity(sales, 'Cartagena') === 0],
  ['totalSold([]) = 0', totalSold([]) === 0],
  ['unitsSold([]) = 0', unitsSold([]) === 0],
  ['wholesale([]) = null', wholesale([]) === null],
  ['averageTicket([]) = 0 (not NaN)', averageTicket([]) === 0],
  ['salesByCity([], "Medellín") = 0', salesByCity([], 'Medellín') === 0],
  ['wholesale with no valid sales = null', wholesale([sales[7]]) === null],
  ['recurringClients(sales) = C01,C02,C03', JSON.stringify(recurringClients(sales)) === JSON.stringify(['C01', 'C02', 'C03'])],
  ['averageTicket with no valid sales = 0', averageTicket([sales[7]]) === 0],
  [
    'totalCityChain(sales, "Medellín") = 356000 (includes "medellín")',
    totalCityChain(sales, 'Medellín') === 356000,
  ],
  [
    'totalCityChain ignores case, spaces and accents ("  MEDELLÍN ") = 356000',
    totalCityChain(sales, '  MEDELLÍN ') === 356000,
  ],
  [
    'totalCityChain(sales, "Cali") = 185000 (skips zero-quantity sale)',
    totalCityChain(sales, 'Cali') === 185000,
  ],
  ['totalCityChain(sales, "Cartagena") = 0', totalCityChain(sales, 'Cartagena') === 0],
  ['totalCityChain(sales, "") = 0', totalCityChain(sales, '') === 0],
  ['totalCityChain([], "Medellín") = 0', totalCityChain([], 'Medellín') === 0],
  [
    'totalCitySinglePass(sales, "Medellín") = 356000 (includes "medellín")',
    totalCitySinglePass(sales, 'Medellín') === 356000,
  ],
  [
    'totalCitySinglePass ignores case, spaces and accents ("  MEDELLÍN ") = 356000',
    totalCitySinglePass(sales, '  MEDELLÍN ') === 356000,
  ],
  [
    'totalCitySinglePass(sales, "Cali") = 185000 (skips zero-quantity sale)',
    totalCitySinglePass(sales, 'Cali') === 185000,
  ],
  ['totalCitySinglePass(sales, "Cartagena") = 0', totalCitySinglePass(sales, 'Cartagena') === 0],
  ['totalCitySinglePass(sales, "") = 0', totalCitySinglePass(sales, '') === 0],
  ['totalCitySinglePass([], "Medellín") = 0', totalCitySinglePass([], 'Medellín') === 0],
  [
    'all three city implementations agree on every city and variant',
    ['Medellín', 'medellín', '  MEDELLÍN ', 'Bogotá', 'Cali', 'Pereira', 'Cartagena', ''].every(
      (name) =>
        salesByCity(sales, name) === totalCityChain(sales, name) &&
        salesByCity(sales, name) === totalCitySinglePass(sales, name)
    ),
  ],
  [
    'chained and single-pass implementations agree on empty input',
    totalCityChain([], 'Medellín') === totalCitySinglePass([], 'Medellín'),
  ],
  [
    'chained and single-pass implementations skip an invalid-only dataset',
    totalCityChain([sales[7]], 'Cali') === 0 && totalCitySinglePass([sales[7]], 'Cali') === 0,
  ],
  ['recurringClients([]) = []', JSON.stringify(recurringClients([])) === '[]'],
  [
    'recurringClients keeps first-occurrence order when repeats end in reverse',
    JSON.stringify(recurringClients(clients('A', 'B', 'B', 'A'))) === JSON.stringify(['A', 'B']),
  ],
  [
    'recurringClients returns a code once even with three purchases',
    JSON.stringify(recurringClients(clients('A', 'A', 'A', 'B', 'B'))) === JSON.stringify(['A', 'B']),
  ],
  [
    'recurringClients repeats missing client codes',
    JSON.stringify(recurringClients(clients(undefined, 'A', undefined))) === JSON.stringify([null]),
  ],
  [
    'recurringClients does not report NaN as a repeated client',
    recurringClients(clients(NaN, NaN)).length === 0,
  ],
  [
    'recurringClientSet keeps first-occurrence order and skips NaN',
    JSON.stringify(recurringClientSet(clients('A', 'B', 'B', 'A', NaN, NaN))) === JSON.stringify(['A', 'B']),
  ],
  [
    'three recurring versions agree on Day 1 sales (sorted)',
    sameClientsSorted(recurringClients(sales), recurringClientSet(sales)) &&
    sameClientsSorted(recurringClients(sales), recurringClientsMap(sales)),
  ],
  [
    'three recurring versions agree on 5000 generated sales (sorted)',
    sameClientsSorted(recurringClients(generatedSales), recurringClientSet(generatedSales)) &&
    sameClientsSorted(recurringClients(generatedSales), recurringClientsMap(generatedSales)),
  ],
  [
    'giftCombo(catalog, 87000) brute force finds the matching pair',
    JSON.stringify(giftCombo(catalog, 87000)) ===
    JSON.stringify({
      productA: 'Origen Huila 500 g',
      productB: 'Origen Sierra 500 g',
      value: 87000,
    }),
  ],
  [
    'giftCombo(catalog, 61000) brute force finds the matching pair',
    JSON.stringify(giftCombo(catalog, 61000)) ===
    JSON.stringify({
      productA: 'Origen Nariño 250 g',
      productB: 'Taza de cerámica',
      value: 61000,
    }),
  ],
  ['giftCombo(catalog, 100000) = null', giftCombo(catalog, 100000) === null],
  [
    'giftComboMap(catalog, 87000) = Huila 500 g + Sierra 500 g',
    JSON.stringify(giftComboMap(catalog, 87000)) ===
    JSON.stringify({
      productA: 'Origen Huila 500 g',
      productB: 'Origen Sierra 500 g',
      value: 87000,
    }),
  ],
  [
    'giftComboMap(catalog, 61000) = Nariño 250 g + Taza de cerámica',
    JSON.stringify(giftComboMap(catalog, 61000)) ===
    JSON.stringify({
      productA: 'Origen Nariño 250 g',
      productB: 'Taza de cerámica',
      value: 61000,
    }),
  ],
  ['giftComboMap(catalog, 100000) = null', giftComboMap(catalog, 100000) === null],
  [
    'brute force and Map versions agree for 87000 and 61000',
    JSON.stringify(giftCombo(catalog, 87000)) === JSON.stringify(giftComboMap(catalog, 87000)) &&
    JSON.stringify(giftCombo(catalog, 61000)) === JSON.stringify(giftComboMap(catalog, 61000)),
  ],
  ['firstUniqueClient(sales) = C04', firstUniqueClient(sales) === 'C04'],
  ['firstUniqueClient([]) = null', firstUniqueClient([]) === null],
  [
    'firstUniqueClient returns null when every client repeats',
    firstUniqueClient(clients('A', 'B', 'A', 'B')) === null,
  ],
  [
    'topProductPerCity(sales) picks the most frequent product per city',
    JSON.stringify(topProductPerCity(sales)) ===
    JSON.stringify({
      'Medellín': { product: 'Origen Huila 500 g', count: 2 },
      'Bogotá': { product: 'Origen Nariño 250 g', count: 3 },
      'Cali': { product: 'Prensa francesa', count: 1 },
      'Pereira': { product: 'Origen Huila 500 g', count: 1 },
    }),
  ],
  ['topProductPerCity([]) = {}', JSON.stringify(topProductPerCity([])) === '{}'],
  [
    'bruteForceBestWeek(dailySales, 7) = { start: 23, total: 3670 }',
    JSON.stringify(bruteForceBestWeek(dailySales, 7)) === JSON.stringify({ start: 23, total: 3670 }),
  ],
  [
    'bestWeek(dailySales, 7) = { start: 23, total: 3670 }',
    JSON.stringify(bestWeek(dailySales, 7)) === JSON.stringify({ start: 23, total: 3670 }),
  ],
  [
    'brute force and sliding window agree on September (k=7)',
    JSON.stringify(bruteForceBestWeek(dailySales, 7)) === JSON.stringify(bestWeek(dailySales, 7)),
  ],
  ['bestGrossWeek(dailySales, 7) = 3670', bestGrossWeek(dailySales, 7) === 3670],
  ['bestGrossWeek(dailySales, 1) = 720', bestGrossWeek(dailySales, 1) === 720],
  ['bestGrossWeek(dailySales, 30) = 14460', bestGrossWeek(dailySales, 30) === 14460],
  ['bestGrossWeek([], 7) = null', bestGrossWeek([], 7) === null],
  ['bestGrossWeek(dailySales, 0) = null', bestGrossWeek(dailySales, 0) === null],
  ['bestGrossWeek(dailySales, 31) = null', bestGrossWeek(dailySales, 31) === null],
  ['bestGrossWeek(dailySales, 7.5) = null', bestGrossWeek(dailySales, 7.5) === null],
  ['bruteForceBestWeek([], 7) = null', bruteForceBestWeek([], 7) === null],
  ['bruteForceBestWeek(dailySales, 0) = null', bruteForceBestWeek(dailySales, 0) === null],
  ['bruteForceBestWeek(dailySales, 31) = null', bruteForceBestWeek(dailySales, 31) === null],
  ['bestWeek([], 7) = null', bestWeek([], 7) === null],
  ['bestWeek(dailySales, 0) = null', bestWeek(dailySales, 0) === null],
  ['bestWeek(dailySales, 31) = null', bestWeek(dailySales, 31) === null],
  ['bestWeek(dailySales, 7.5) = null', bestWeek(dailySales, 7.5) === null],
  [
    'brute force and sliding window agree on 100000 random days (k=7)',
    JSON.stringify(bruteForceBestWeek(randomDailySales100k, 7)) === JSON.stringify(bestWeek(randomDailySales100k, 7)),
  ],
  [
    'nearestPair(catalog, 100000) = Filters + Huila 1 kg',
    JSON.stringify(nearestPair(catalog, 100000)) ===
    JSON.stringify({
      productA: 'Filtros de papel x100',
      productB: 'Origen Huila 1 kg',
      value: 97000,
    }),
  ],
  [
    'nearestPair(catalog, 140000) = Sierra + Prensa',
    JSON.stringify(nearestPair(catalog, 140000)) ===
    JSON.stringify({
      productA: 'Origen Sierra 500 g',
      productB: 'Prensa francesa',
      value: 140000,
    }),
  ],
  ['nearestPair(catalog, 40000) = null', nearestPair(catalog, 40000) === null],
  [
    'nearestPair does not mutate the catalog',
    catalog[0].product === 'Origen Nariño 250 g' && catalog[7].product === 'Molino manual',
  ],
];

console.log('\n=== Tests ===');
let failures = 0;
for (const [description, passed] of checks) {
  console.log(`${passed ? 'PASS  ' : 'FAIL  '}  ${description}`);
  if (!passed) failures++;
}
console.log(`\n${checks.length - failures}/${checks.length} checks passed.`);

function measureMs(label, fn) {
  const start = process.hrtime.bigint();
  const result = fn();
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  console.log(`${label}: ${ms.toFixed(3)} ms`);
  return result;
}

console.log('\n=== bestWeek timing (k=7) ===');
const bruteSeptember = measureMs('bruteForceBestWeek dailySales', () => bruteForceBestWeek(dailySales, 7));
const slidingSeptember = measureMs('bestWeek dailySales', () => bestWeek(dailySales, 7));
console.log(`September best week: start=${slidingSeptember.start}, total=${slidingSeptember.total}`);
const brute100k = measureMs('bruteForceBestWeek 100000 days', () => bruteForceBestWeek(randomDailySales100k, 7));
const sliding100k = measureMs('bestWeek 100000 days', () => bestWeek(randomDailySales100k, 7));
console.log(`100000 days agree: ${JSON.stringify(brute100k) === JSON.stringify(sliding100k)}`);

if (failures > 0) process.exitCode = 1;

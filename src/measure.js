const { salesGenerator } = require('./generator');
const {
  totalSoldInstrumented,
  wholesaleInstrumented,
  totalByCityInstrumented,
  firstSale,
  recurringClientSet,
  recurringClientsMap,
} = require('./analytics');

const SIZES = [100, 1000, 10000, 100000];
const RECURRING_SIZES = [1000, 10000, 100000];

function countOperations(measure, sales) {
  const counter = { visits: 0, comparisons: 0 };
  measure(sales, counter);
  return counter.visits + counter.comparisons;
}

function recurringClientsBruteForce(sales) {
  const recurring = [];
  for (let i = 0; i < sales.length; i++) {
    for (let j = i + 1; j < sales.length; j++) {
      if (
        sales[i].client === sales[j].client &&
        !recurring.includes(sales[i].client)
      ) {
        recurring.push(sales[i].client);
      }
    }
  }
  return recurring;
}

function median(values) {
  return values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

function benchmarkMs(measure, sales, runs) {
  measure(sales);
  const samples = [];
  for (let i = 0; i < runs; i++) {
    const started = process.hrtime.bigint();
    measure(sales);
    samples.push(Number(process.hrtime.bigint() - started) / 1e6);
  }
  return Number(median(samples).toFixed(3));
}

function sameSorted(a, b) {
  return JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
}

const rows = SIZES.map((n) => {
  const sales = salesGenerator(n);
  return {
    n,
    totalSold: countOperations(totalSoldInstrumented, sales),
    wholesale: countOperations(wholesaleInstrumented, sales),
    totalByCity: countOperations(totalByCityInstrumented, sales),
    firstSale: countOperations(firstSale, sales),
  };
});

const base = rows[0];
const growth = rows.map((row) => ({
  n: row.n,
  totalSold: row.totalSold / base.totalSold,
  wholesale: row.wholesale / base.wholesale,
  totalByCity: row.totalByCity / base.totalByCity,
  firstSale: row.firstSale / base.firstSale,
}));

const recurringRows = RECURRING_SIZES.map((n) => {
  const sales = salesGenerator(n);
  const mapResult = recurringClientsMap(sales);
  const bruteMs = n <= 10000 ? benchmarkMs(recurringClientsBruteForce, sales, 3) : 'not run';

  if (
    n <= 10000 &&
    (!sameSorted(recurringClientsBruteForce(sales), mapResult) ||
      !sameSorted(recurringClientSet(sales), mapResult))
  ) {
    throw new Error(`recurring versions differ at n = ${n}`);
  }

  return {
    n,
    repeated: mapResult.length,
    brute: bruteMs,
    set: benchmarkMs(recurringClientSet, sales, 5),
    map: benchmarkMs(recurringClientsMap, sales, 5),
  };
});

const brute10k = recurringRows.find((row) => row.n === 10000).brute;

console.log('=== Operations ===');
console.table(rows);
console.log('=== Growth factor (vs n = 100) ===');
console.table(growth);
console.log('=== Recurring clients timing (ms, median) ===');
console.table(recurringRows);
console.log(
  `Brute force at n = 100000 estimated at ~${(brute10k * 100).toFixed(1)} ms (not run).`
);
/**
 * CLI report script that prints Cafe Origen sales analytics (v1.0).
 * Usage:
 *   node src/report.js            # Day 1 real data
 *   node src/report.js 100000     # 100000 generated sales
 */
const { sales: dayOneSales } = require('./data');
const { catalog } = require('./catalog');
const { salesGenerator } = require('./generator');
const {
  totalSold,
  unitsSold,
  averageTicket,
  wholesale,
  totalByCity,
  unitsPerProcduct,
  topProductsPerValue,
  salesOfTheDay,
  recurringClientsMap,
  topProductPerCity,
  giftComboMap,
  firstUniqueClient,
  bestWeek,
} = require('./analytics');

const dailySales = [
  320, 410, 280, 390, 510, 620, 700, 300, 290, 450,
  480, 530, 610, 680, 350, 330, 420, 470, 560, 640,
  710, 380, 360, 440, 500, 590, 650, 720, 400, 370,
];

function formatCurrency(value) {
  return Number(value).toLocaleString('es-CO');
}

function parseCountArg(argv) {
  if (argv.length <= 2) return null;
  const raw = argv[2];
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error('Usage: node src/report.js [positive-integer]');
  }
  return value;
}

function pickDateWithSales(sales) {
  const found = sales.find((sale) => typeof sale?.date === 'string' && sale.date.trim() !== '');
  return found ? found.date : '2026-09-01';
}

function pickDateWithoutSales(sales) {
  const used = new Set(sales.map((sale) => sale?.date).filter((date) => typeof date === 'string'));
  const candidate = '2099-01-01';
  if (!used.has(candidate)) return candidate;
  let day = 1;
  while (day < 10000) {
    const date = `2099-01-${String(day).padStart(2, '0')}`;
    if (!used.has(date)) return date;
    day += 1;
  }
  return candidate;
}

function runReport() {
  const started = process.hrtime.bigint();
  const requestedCount = parseCountArg(process.argv);
  const sales = requestedCount ? salesGenerator(requestedCount) : dayOneSales;
  const source = requestedCount ? `Generated sales: ${requestedCount}` : 'Day 1 real data';

  const highestSale = wholesale(sales);
  const dateWithSales = pickDateWithSales(sales);
  const dateWithoutSales = pickDateWithoutSales(sales);
  const recurringClients = recurringClientsMap(sales);
  const suggestedGiftCombo = giftComboMap(catalog, 87000);
  const bestSeptemberWeek = bestWeek(dailySales, 7);

  console.log('=== Cafe Origen Analytics Report v1.0 ===');
  console.log(`Source: ${source}`);
  console.log(`Records: ${sales.length}`);

  console.log('\n=== General summary ===');
  console.table([
    {
      totalSold: formatCurrency(totalSold(sales)),
      unitsSold: unitsSold(sales),
      averageTicket: formatCurrency(Number(averageTicket(sales).toFixed(2))),
      wholesale: highestSale
        ? `id ${highestSale.id} - ${highestSale.product} (${formatCurrency(highestSale.amount * highestSale.price)})`
        : 'null',
    },
  ]);

  console.log('\n=== Sales by city ===');
  console.table(totalByCity(sales));

  console.log('\n=== Units by product ===');
  console.table(unitsPerProcduct(sales));

  console.log('\n=== Top 3 products by value ===');
  console.table(
    topProductsPerValue(sales, 3).map((item, index) => ({
      rank: index + 1,
      product: item.product,
      value: formatCurrency(item.value),
    }))
  );

  console.log('\n=== Recurring clients ===');
  console.table([{
    count: recurringClients.length,
    sample: recurringClients.slice(0, 10).join(', '),
  }]);

  console.log('\n=== Top product by city ===');
  console.table(topProductPerCity(sales));

  console.log('\n=== Suggested gift combo (target 87000) ===');
  console.table([suggestedGiftCombo || { productA: null, productB: null, value: null }]);

  console.log('\n=== Coupon client (first unique) ===');
  console.table([{ client: firstUniqueClient(sales) }]);

  console.log('\n=== Best week (September sacred dailySales, k=7) ===');
  console.table([bestSeptemberWeek || { start: null, total: null }]);

  console.log('\n=== Day summary (day with sales) ===');
  console.table([salesOfTheDay(sales, dateWithSales)]);

  console.log('\n=== Day summary (day without sales) ===');
  console.table([salesOfTheDay(sales, dateWithoutSales)]);

  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
  console.log(`\nTotal report time: ${elapsedMs.toFixed(2)} ms`);
}

try {
  runReport();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
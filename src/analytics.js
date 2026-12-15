/**
 * ======= BLOCK FOR AUXILIARY FUNCTIONS =======
 */

function normalizeText(text) {
  if (typeof text !== 'string') return ''
  return text.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

function isValidSale(sale) {
  return quantity(sale) > 0 && Number.isFinite(quantity(sale)) && Number.isFinite(price(sale));
}

function salePrice(sale) {
  return quantity(sale) * price(sale);
}

function quantity(sale) {
  if (!sale) return 0;
  const amount = Number(sale.amount);
  return Number.isFinite(amount) ? amount : 0;
}

function price(sale) {
  if (!sale) return 0;
  const price = Number(sale.price);
  return Number.isFinite(price) ? price : 0;
}

function countValidSales(sales) {
  let valid = 0;
  for (const sale of sales) {
    if (isValidSale(sale)) valid++;
  }
  return valid;
}

/**
 * ======= BLOCK FOR UNITS =======
 */

function unitsSold(sales) {
  let units = 0;
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    units += quantity(sale);
  }
  return units;
}

function unitSoldM(sales) {
  return sales.reduce((acc, sale) => {
    if (!isValidSale(sale)) return acc
    return acc + quantity(sale)
  }, 0)
}

function unitsPerProcduct(sales) {
  const totals = new Map();
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    const product = typeof sale.product === 'string' ? sale.product : '';
    const normalizeProduct = normalizeText(product);
    if (normalizeProduct === '') continue;

    const current = totals.get(normalizeProduct)
    if (current) {
      current.units += quantity(sale)
    } else {
      totals.set(normalizeProduct, { product, units: quantity(sale) });
    }
  }

  const result = {};
  for (const { product, units } of totals.values()) {
    result[product] = units
  }
  return result
}

function topProductsPerValue(sales, k) {
  const limit = Number(k);
  if (!Number.isFinite(limit) || limit <= 0) return [];

  const totals = new Map();
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    const product = typeof sale.product === 'string' ? sale.product : '';
    const normalizedProduct = normalizeText(product);
    if (normalizedProduct === '') continue;

    const current = totals.get(normalizedProduct);
    if (current) {
      current.value += salePrice(sale);
    } else {
      totals.set(normalizedProduct, { product, value: salePrice(sale) });
    }
  }

  return Array.from(totals.values())
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);

}

/**
 * ======= BLOCK FOR TOTALS =======
 */

function totalSold(sales) {
  let total = 0;
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    total += salePrice(sale);
  }
  return total;
}

function totalSoldM(sales) {
  let total = sales.reduce((acc, sale) => {
    if (!isValidSale(sale)) return acc;
    return acc + salePrice(sale);
  }, 0);
  return total;
}

function totalByCity(sales) {
  const cityTotals = new Map();
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    const city = typeof sale.city === 'string' ? sale.city : '';
    const normalizedCity = normalizeText(city);
    if (normalizedCity === '') continue;

    const current = cityTotals.get(normalizedCity);
    if (current) {
      current.total += salePrice(sale);
    } else {
      cityTotals.set(normalizedCity, { city, total: salePrice(sale) });
    }
  }

  const totals = {};
  for (const { city, total } of cityTotals.values()) {
    totals[city] = total;
  }
  return totals;
}

/**
 * ======= BLOCK FOR SALES BY CITY =======
*/

function salesByCity(sales, city) {
  const normalizedCity = normalizeText(city);
  if (normalizedCity === '') return 0;
  let total = 0;
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    if (normalizeText(sale.city) === normalizedCity) {
      total += salePrice(sale);
    }
  }
  return total;
}

function saleByCityM(sales, city) {
  const normalizedCity = normalizeText(city)
  if (normalizedCity === '') return 0;
  return sales.filter((sale) => Boolean(sale) && normalizeText(sale.city) === normalizedCity)
    .reduce((acc, sale) => acc + salePrice(sale), 0)
}

function totalCityChain(sales, city) {
  const normalizedCity = normalizeText(city);
  if (normalizedCity === '') return 0;

  return sales
    .map((sale) => ({ ...sale, normalizedCity: normalizeText(sale?.city) }))
    .filter((sale) => isValidSale(sale) && sale.normalizedCity === normalizedCity)
    .map((sale) => salePrice(sale))
    .reduce((total, value) => total + value, 0);
}

function totalCitySinglePass(sales, city) {
  const normalizedCity = normalizeText(city);
  if (normalizedCity === '') return 0;

  let total = 0;
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    if (normalizeText(sale.city) !== normalizedCity) continue;
    total += salePrice(sale);
  }
  return total;
}

/**
 * ======= BLOCK FOR SALES BY DATE =======
 */

function salesOfTheDay(sales, date) {
  const targetDate = typeof date === 'string' ? date.trim() : '';
  const daySales = sales.filter(
    (sale) => isValidSale(sale) && typeof sale?.date === 'string' && sale.date.trim() === targetDate
  );

  return {
    date: targetDate,
    salesCount: daySales.length,
    units: daySales.reduce((acc, sale) => acc + quantity(sale), 0),
    total: daySales.reduce((acc, sale) => acc + salePrice(sale), 0),
  };
}

/**
 * ======= BLOCK FOR OTHERS =======
*/

function wholesale(sales) {
  let highestSale = null;
  let highestValue = 0;
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    const value = salePrice(sale);
    if (highestSale === null || value > highestValue) {
      highestSale = sale;
      highestValue = value;
    }
  }
  return highestSale;
}

function averageTicket(sales) {
  let total = 0;
  let valid = 0;
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;
    total += salePrice(sale);
    valid += 1;
  }
  if (valid === 0) return 0;
  return total / valid;
}

function countVisit(counter) {
  if (!counter) return;
  counter.visits = (counter.visits || 0) + 1;
}

function countComparison(counter) {
  if (!counter) return;
  counter.comparisons = (counter.comparisons || 0) + 1;
}

function totalSoldInstrumented(sales, counter) {
  let total = 0;
  for (const sale of sales) {
    countVisit(counter);
    countComparison(counter);
    if (!isValidSale(sale)) continue;
    total += salePrice(sale);
  }
  return total;
}

function wholesaleInstrumented(sales, counter) {
  let highestSale = null;
  let highestValue = 0;
  for (const sale of sales) {
    countVisit(counter);
    countComparison(counter);
    if (!isValidSale(sale)) continue;
    const value = salePrice(sale);
    countComparison(counter);
    if (highestSale === null || value > highestValue) {
      highestSale = sale;
      highestValue = value;
    }
  }
  return highestSale;
}

function totalByCityInstrumented(sales, counter) {
  const cityTotals = new Map();
  for (const sale of sales) {
    countVisit(counter);
    countComparison(counter);
    if (!isValidSale(sale)) continue;
    const city = sale.city;
    const normalizedCity = normalizeText(city);
    countComparison(counter);
    if (normalizedCity === '') continue;

    const current = cityTotals.get(normalizedCity);
    countComparison(counter);
    if (current) {
      current.total += salePrice(sale);
    } else {
      cityTotals.set(normalizedCity, { city, total: salePrice(sale) });
    }
  }

  const totals = {};
  for (const { city, total } of cityTotals.values()) {
    totals[city] = total;
  }
  return totals;
}

function firstSale(sales, counter) {
  countComparison(counter);
  if (!sales || sales.length === 0) return null;
  countVisit(counter);
  return sales[0];
}

function recurringClients(sales) {
  const counts = new Map()

  for (const sale of sales) {
    const client = sale.client;
    if (Number.isNaN(client)) continue;

    const current = counts.get(client);
    if (current) {
      current.count += 1;
    } else {
      counts.set(client, { client, count: 1 });
    }
  }


  const recurring = [];

  for (const { client, count } of counts.values()) {
    if (count > 1) recurring.push(client)
  }

  return recurring;
}

function recurringClientSet(sales) {
  const seen = new Set()
  const recurring = new Set()

  for (const sale of sales) {
    const client = sale.client
    if (Number.isNaN(client)) continue;

    if (seen.has(client)) {
      recurring.add(client)
    } else {
      seen.add(client)
    }
  }

  return [...seen].filter((client) => recurring.has(client))
}

function pucharsesByClient(sales) {
  const counts = new Map();

  for (const sale of sales) {
    const client = sale.client;
    if (Number.isNaN(client)) continue;

    const current = counts.get(client);
    if (current) {
      current.count += 1;
    } else {
      counts.set(client, { client, count: 1 });
    }
  }

  return counts;
}

function recurringClientSincePucharses(sales) {
  const recurring = [];

  for (const { client, count } of sales.values()) {
    if (count > 1) recurring.push(client);
  }

  return recurring;
}

function recurringClientsMap(sales) {
  return recurringClientSincePucharses(pucharsesByClient(sales));
}

/**
 * Brute-force: tries every product pair and returns the first pair that matches the target value.
 * Time: O(p^2). Extra space: O(1).
 */
function giftCombo(catalog, value) {
  const target = Number(value);
  if (!Array.isArray(catalog) || !Number.isFinite(target)) return null;

  for (let i = 0; i < catalog.length; i++) {
    for (let j = i + 1; j < catalog.length; j++) {
      const first = catalog[i];
      const second = catalog[j];
      const priceA = Number(first?.price);
      const priceB = Number(second?.price);

      if (!Number.isFinite(priceA) || !Number.isFinite(priceB)) continue;

      if (priceA + priceB === target) {
        return {
          productA: first.product,
          productB: second.product,
          value: priceA + priceB,
        };
      }
    }
  }
  return null;
}

/**
 * Optimized with a Map of seen prices: checks complement (target - price) in one pass.
 * Time: O(p) average. Extra space: O(p).
 */
function giftComboMap(catalog, value) {
  const target = Number(value);
  if (!Array.isArray(catalog) || !Number.isFinite(target)) return null;

  const seen = new Map();
  for (const item of catalog) {
    const product = item?.product;
    const price = Number(item?.price);
    if (typeof product !== 'string' || !Number.isFinite(price)) continue;

    const complement = target - price;
    if (seen.has(complement)) {
      return {
        productA: seen.get(complement),
        productB: product,
        value: complement + price,
      };
    }
    seen.set(price, product);
  }
  return null;
}

/**
 * Counts product frequency per city with Maps and returns the top product per city.
 * Time: O(n). Extra space: O(n) worst case.
 */
function topProductPerCity(sales) {
  if (!Array.isArray(sales)) return {};

  const byCity = new Map();
  for (const sale of sales) {
    if (!isValidSale(sale)) continue;

    const city = typeof sale.city === 'string' ? sale.city : '';
    const normalizedCity = normalizeText(city);
    if (normalizedCity === '') continue;

    const product = typeof sale.product === 'string' ? sale.product : '';
    const normalizedProduct = normalizeText(product);
    if (normalizedProduct === '') continue;

    let cityGroup = byCity.get(normalizedCity);
    if (!cityGroup) {
      cityGroup = { city, products: new Map() };
      byCity.set(normalizedCity, cityGroup);
    }

    const current = cityGroup.products.get(normalizedProduct);
    if (current) {
      current.count += 1;
    } else {
      cityGroup.products.set(normalizedProduct, { product, count: 1 });
    }
  }

  const result = {};
  for (const { city, products } of byCity.values()) {
    let winner = null;
    for (const candidate of products.values()) {
      if (winner === null || candidate.count > winner.count) {
        winner = candidate;
      }
    }
    if (winner !== null) {
      result[city] = { product: winner.product, count: winner.count };
    }
  }
  return result;
}

/**
 * Returns the first client that appears exactly once, preserving sale order.
 * Uses two passes and a Map. Time: O(n). Extra space: O(u).
 */
function firstUniqueClient(sales) {
  if (!Array.isArray(sales)) return null;

  const counts = new Map();
  for (const sale of sales) {
    const client = sale?.client;
    if (Number.isNaN(client)) continue;
    counts.set(client, (counts.get(client) || 0) + 1);
  }

  for (const sale of sales) {
    const client = sale?.client;
    if (Number.isNaN(client)) continue;
    if (counts.get(client) === 1) return client;
  }

  return null;
}

/**
 * Brute force: sums each window of k days from scratch.
 * Time: O(n*k). Extra space: O(1).
 */
function bruteForceBestWeek(days, k) {
  if (!Array.isArray(days) || !Number.isInteger(k) || k <= 0 || k > days.length) return null;

  let bestTotal = -Infinity;
  let bestStart = 0;
  for (let start = 0; start + k <= days.length; start++) {
    let sum = 0;
    for (let offset = 0; offset < k; offset++) {
      const value = Number(days[start + offset]);
      if (Number.isFinite(value)) sum += value;
    }
    if (sum > bestTotal) {
      bestTotal = sum;
      bestStart = start;
    }
  }
  return { start: bestStart, total: bestTotal };
}

function bestGrossWeek(days, k) {
  const result = bruteForceBestWeek(days, k);
  return result ? result.total : null;
}

/**
 * Sliding window of fixed size k: adds entering day and subtracts leaving day.
 * Time: O(n). Extra space: O(1).
 */
function bestWeek(days, k) {
  if (!Array.isArray(days) || !Number.isInteger(k) || k <= 0 || k > days.length) return null;

  let sum = 0;
  for (let i = 0; i < k; i++) {
    const value = Number(days[i]);
    if (Number.isFinite(value)) sum += value;
  }

  let bestTotal = sum;
  let bestStart = 0;

  for (let i = k; i < days.length; i++) {
    const entering = Number(days[i]);
    const leaving = Number(days[i - k]);
    if (Number.isFinite(entering)) sum += entering;
    if (Number.isFinite(leaving)) sum -= leaving;
    if (sum > bestTotal) {
      bestTotal = sum;
      bestStart = i - k + 1;
    }
  }

  return { start: bestStart, total: bestTotal };
}

/**
 * Two pointers over prices sorted ascending. Returns the pair with the highest sum <= budget.
 * Time: O(p log p) due to sort. Extra space: O(p) for sorted copy.
 */
function nearestPair(prices, budget) {
  const limit = Number(budget);
  if (!Array.isArray(prices) || !Number.isFinite(limit)) return null;

  const items = prices
    .map((item) => {
      if (typeof item === 'number') return { product: String(item), price: item };
      return {
        product: item?.product,
        price: Number(item?.price),
      };
    })
    .filter((item) => item.product != null && Number.isFinite(item.price))
    .sort((a, b) => a.price - b.price);

  let left = 0;
  let right = items.length - 1;
  let best = null;

  while (left < right) {
    const a = items[left];
    const b = items[right];
    const sum = a.price + b.price;

    if (sum <= limit) {
      if (best === null || sum > best.value) {
        best = { productA: a.product, productB: b.product, value: sum };
      }
      left++;
    } else {
      right--;
    }
  }

  return best;
}

module.exports = {
  totalSold,
  totalByCity,
  unitsSold,
  wholesale,
  averageTicket,
  salesByCity,
  totalSoldM,
  unitSoldM,
  saleByCityM,
  topProductsPerValue,
  unitsPerProcduct,
  salesOfTheDay,
  totalSoldInstrumented,
  wholesaleInstrumented,
  totalByCityInstrumented,
  firstSale,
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
};

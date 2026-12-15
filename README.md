# Cafe Origen Analytics

JavaScript (Node.js) analytics engine for Cafe Origen sales data (v1.0). It processes in-memory sales records, validates data, normalizes city/product text for grouping, and prints a consolidated report with optimized analytics.

## Requirements

- Node.js installed (no external npm dependencies).

## Run from scratch

```bash
# 1) Clone the repository and enter the folder
git clone https://github.com/juanpab53/cafe-origen-analitica.git
cd cafe-origen-analitica

# 2) Run Day 1 report (real in-memory dataset)
node src/report.js

# 3) Run report with generated sales (random September 2026 dates)
node src/report.js 100000
```

## Main commands

```bash
# Main report (Day 1 real data)
node src/report.js

# Main report with n generated sales
node src/report.js 100000

# Manual tests/checks (includes brute-force vs optimized comparisons)
node src/test.js

# Consistency check (loop vs array-method implementations)
node src/verify.js

# Initial data exploration
node src/explore.js
```

## Questions this project answers

- Overall summary: total sold, units sold, average ticket, highest-value sale.
- Sales by city: revenue grouped by normalized city (e.g. Medellin/medellin).
- Units by product: valid units sold per product.
- Top products by value: top 3 products by total sales value.
- Recurring clients: which clients purchased more than once (optimized Map version).
- Top product by city: most frequent product per city.
- Suggested gift combo: two catalog products matching a target value (Map/complement lookup).
- Coupon client: first unique client in original sales order.
- Best week: best 7-day window from the sacred September daily sales dataset.
- Day summary: sales count, units, and total for a date with sales and a date without sales.
- Data quality: loop-based and array-method implementations return the same results (`verify.js`).

## Data sources

- `src/data.js`:  an in-memory dataset of actual sales for the first day (immutable).
- `src/catalog.js`: product catalog (immutable).
- `src/generator.js`: sales generated with random dates in September 2026 (YYYY-MM-DD), used for testing with realistic volumes.
- The daily sales for September (`dailySales`), used by `bestWeek`, are included as an immutable dataset in `report/tests`.

## Project structure

```text
.
├── README.md
├── PERFORMANCE.md
├── bitacora.md
└── src/
    ├── analytics.js   # Analytics engine (optimized functions + helpers)
    ├── catalog.js     # Product catalog
    ├── data.js        # Day 1 real sales dataset
    ├── explore.js     # Manual data exploration
    ├── generator.js   # Random sales generator
    ├── measure.js     # Timing/operation measurements
    ├── report.js      # CLI report (v1.0)
    ├── test.js        # Manual checks/tests
    └── verify.js      # Consistency checks
```

## Performance notes

- v1.0 report supports `node src/report.js 100000` and is designed to run in under 5 seconds.
- See `PERFORMANCE.md` for complexity table and v0.1 vs v1.0 measurements.

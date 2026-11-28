# Lushas Trades

Lushas Trades is a web-based trading workspace project built with Next.js, React and TypeScript. Its goal is to bring advanced charting and MT5-style account and order-management workflows into a responsive web experience.

## Current project status

- The application source code is stored in this repository.
- GitHub Actions is configured to install dependencies, run the TypeScript check and attempt a production build on pushes and pull requests to `main`.
- The project is still under development and has not yet been confirmed as deployed.
- A successful GitHub Actions run confirms that the checks in that workflow passed for that commit; it does not by itself verify live broker connectivity or every feature.

## Planned product capabilities

- Responsive chart workspace with multiple symbols and timeframes
- Candlestick charts, watchlists, indicators and drawing tools
- Market and pending order workflows
- Stop-loss, take-profit and position-management interfaces
- Account balance, equity, margin and trade-history views
- Demo mode for testing without risking real funds
- Secure connectivity to supported MT5 brokers, subject to a suitable server-side bridge or broker-approved API

The availability and completion status of individual features should be verified in the running application.

## Technology

- Next.js
- React
- TypeScript
- Lightweight Charts
- Tailwind CSS
- Drizzle ORM and PostgreSQL dependencies

## Run locally

Install Node.js 22 or a compatible supported version, then run:

```bash
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

To run the project checks:

```bash
npm run typecheck
npm run build
```

Database-backed features may require a PostgreSQL database and a valid `DATABASE_URL` environment variable. Keep secrets in environment variables; never commit credentials or `.env` files.

## Deployment

This is a Next.js application. Deploy it to a host that supports the required Next.js runtime and configure any required environment variables there. A static-only host may not support server routes or database-backed functionality.

## MT5 connectivity and security

A browser application must not connect to an MT5 account by exposing broker credentials or trading secrets in client-side code. Live trading requires a secure server-side integration and a supported MT5 connectivity bridge or broker-approved API. Credentials must be handled server-side, protected in transit and encrypted if stored.

Do not enter real broker credentials into this project unless and until a secure, tested broker integration is implemented. Use demo accounts for testing.

## Risk notice

Lushas Trades is software, not a broker or investment adviser. Trading leveraged financial products involves substantial risk, including the possible loss of your funds.
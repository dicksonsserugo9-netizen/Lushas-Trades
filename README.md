# Lushas Trades

Lushas Trades is a web-based trading workspace intended to combine advanced charting with MT5-style account and order management across supported MetaTrader 5 brokers.

## Project status

The GitHub repository has been created. The application source code still needs to be added before the project can be built or deployed.

## Planned capabilities

- Responsive chart workspace with multiple symbols and timeframes
- Candlesticks, watchlists, indicators, drawing tools and chart layouts
- Market and pending orders
- Stop-loss, take-profit and position management
- Account balance, equity, margin and trade history
- MT5 broker connectivity through a secure server-side integration
- Demo mode for testing without risking real funds

## Architecture and security

A browser application must not connect to an MT5 account by exposing broker credentials or trading secrets in client-side code. Live trading will require a secure backend and a supported MT5 connectivity bridge or broker-approved API. Credentials must be handled server-side, encrypted where stored, and never committed to this repository.

## Development

The original project files should be added to this repository before installing dependencies or running build checks. The expected frontend stack from the supplied project folder is Next.js and TypeScript; confirm the actual `package.json` scripts and dependencies before running commands.

## Important

Lushas Trades is a software project, not a broker. Live trading involves financial risk. Test with a demo account first.

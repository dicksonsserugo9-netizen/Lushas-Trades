# Security Policy

## Reporting a vulnerability

Do not publish passwords, broker credentials, API keys, access tokens, account numbers, or other private information in GitHub issues or source files.

For a security concern, contact the repository owner privately through GitHub.

## Trading credential rules

- Never put MT5 passwords, broker credentials, API keys, or private tokens in frontend code.
- Never commit real credentials or populated environment files.
- Use server-side environment variables for secrets.
- Use encrypted storage and authenticated server-side sessions if credentials must be stored.
- Do not enable live order execution until authentication, authorization, input validation, audit logging, and risk controls have been tested.
- Use a demo account during development.

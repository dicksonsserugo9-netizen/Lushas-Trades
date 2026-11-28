export default function ConnectPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div>
        <h1 className="text-xl font-bold">Broker connection</h1>
        <p className="mt-1 text-sm text-muted">Connect support is not enabled yet.</p>
      </div>
      <section className="rounded-lg border border-line bg-panel p-4">
        <div className="mb-2 inline-flex rounded bg-amber-400/15 px-2 py-1 text-xs font-bold text-amber-400">DEMO MODE · NO BROKER</div>
        <h2 className="text-base font-semibold">MT5 integration is a future phase</h2>
        <p className="mt-2 text-sm text-muted">
          This version can display charts, drawing tools, indicators and public crypto market data.
          It cannot log in to an MT5 account or send orders to a broker.
        </p>
        <p className="mt-2 text-sm text-muted">
          A real connection needs a secure server-side MT5 gateway or broker-supported API.
          Never enter or share your MT5 password on this page or in a public repository.
        </p>
      </section>
    </div>
  );
}

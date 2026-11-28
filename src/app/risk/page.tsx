export default function RiskPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div>
        <h1 className="text-xl font-bold">Risk management</h1>
        <p className="mt-1 text-sm text-muted">Risk planning guidance for trades you analyse in the terminal.</p>
      </div>
      <section className="space-y-3 rounded-lg border border-line bg-panel p-4 text-sm">
        <div>
          <h2 className="font-semibold">Before entering a trade</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            <li>Set a stop-loss before calculating position size.</li>
            <li>Choose a maximum cash risk that you can afford to lose.</li>
            <li>Calculate volume from entry price, stop distance and contract specifications.</li>
            <li>Check spread, slippage, leverage and upcoming high-impact news.</li>
            <li>Do not increase risk to recover a previous loss.</li>
          </ul>
        </div>
        <p className="border-t border-line pt-3 text-xs text-muted">
          The current terminal is in demo mode. This page does not calculate broker margin or enforce risk limits on real orders.
        </p>
      </section>
    </div>
  );
}

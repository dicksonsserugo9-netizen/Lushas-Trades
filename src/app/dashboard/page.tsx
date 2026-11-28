import { AccountInfo, TradePanel } from "@/components/panels";

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <div>
        <h1 className="text-xl font-bold">Account overview</h1>
        <p className="mt-1 text-sm text-muted">Workspace figures are local demo values. No live broker account is connected.</p>
      </div>
      <div className="overflow-hidden rounded-lg border border-line bg-panel">
        <AccountInfo />
      </div>
      <div className="overflow-hidden rounded-lg border border-line bg-panel">
        <TradePanel />
      </div>
    </div>
  );
}

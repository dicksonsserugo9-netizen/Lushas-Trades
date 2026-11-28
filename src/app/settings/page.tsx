"use client";

import { useApp, useWorkspace } from "@/components/providers";

export default function SettingsPage() {
  const { ws, update } = useWorkspace();
  const { canInstall, installed, install, swState, notifPermission, requestNotifications } = useApp();

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div>
        <h1 className="text-xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-muted">Appearance and application settings are saved on this device.</p>
      </div>
      <section className="space-y-3 rounded-lg border border-line bg-panel p-4">
        <h2 className="font-semibold">Appearance</h2>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span>Colour theme</span>
          <button
            className="rounded border border-line px-3 py-1.5 text-xs font-semibold hover:bg-panel2"
            onClick={() => update((w) => ({ ...w, theme: w.theme === "dark" ? "light" : "dark" }))}
          >
            Switch to {ws.theme === "dark" ? "light" : "dark"}
          </button>
        </div>
      </section>
      <section className="space-y-3 rounded-lg border border-line bg-panel p-4">
        <h2 className="font-semibold">Install and notifications</h2>
        <p className="text-xs text-muted">Service worker: {swState}. Notifications: {notifPermission}.</p>
        {canInstall && !installed && (
          <button className="rounded bg-accent px-3 py-2 text-xs font-semibold text-white" onClick={() => void install()}>
            Install Lushas Trades
          </button>
        )}
        {installed && <p className="text-xs text-up">App is installed on this device.</p>}
        <button
          className="rounded border border-line px-3 py-2 text-xs font-semibold hover:bg-panel2"
          onClick={() => void requestNotifications()}
          disabled={notifPermission === "granted"}
        >
          {notifPermission === "granted" ? "Notifications enabled" : "Enable notifications"}
        </button>
      </section>
    </div>
  );
}

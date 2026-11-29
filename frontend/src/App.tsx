import { appConfig } from "@/lib/config";
import { cn } from "@/lib/utils";

export interface AppProps {
  readonly useMock?: boolean;
}

export function App({ useMock = appConfig.useMock }: AppProps = {}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={cn(
        "min-h-screen bg-surface-app p-8 font-sans text-fg-primary",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-semibold">Agentica</h1>
        {useMock ? (
          <div
            role="status"
            className="inline-flex items-center gap-2 rounded-full border border-status-warning-border bg-status-warning-bg px-3 py-1 text-xs font-semibold text-status-warning-fg"
          >
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full bg-status-warning-base"
            />
            <span>Mock data</span>
          </div>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-fg-secondary">
        Multi-Agent AI Enterprise Platform
      </p>
    </main>
  );
}

export default App;

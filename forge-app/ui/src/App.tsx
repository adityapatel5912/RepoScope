import React, { useEffect, useState } from "react";
import { getForgeContext, type ForgeViewContext } from "./bridge";
import { selectSurfaceFromModuleKey, type ForgeSurface } from "./surfaceRouter";
import { ProjectControlPlane } from "./components/ProjectControlPlane";
import { IssueImpactPanel } from "./components/IssueImpactPanel";
import { ConfluenceArchMacro } from "./components/ConfluenceArchMacro";

export const App: React.FC = () => {
  const [ctx, setCtx] = useState<ForgeViewContext | null>(null);
  const [previewSurfaceOverride, setPreviewSurfaceOverride] = useState<ForgeSurface | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const resolved = await getForgeContext();
      if (mounted) {
        setCtx(resolved);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (!ctx) {
    return (
      <div className="flex min-h-[200px] items-center justify-center text-xs text-atlassian-muted">
        Initializing RepoScope Forge surface...
      </div>
    );
  }

  const activeSurface: ForgeSurface =
    previewSurfaceOverride ?? selectSurfaceFromModuleKey(ctx.moduleKey);

  return (
    <div className="min-h-screen bg-atlassian-bg text-atlassian-ink">
      {ctx.isPreviewFallback && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-atlassian-border bg-white px-4 py-1.5 text-[11px]">
          <span className="font-medium text-atlassian-muted">
            Local Preview Mode (outside Forge iframe)
          </span>
          <div className="inline-flex gap-1">
            {(["project", "issue", "macro"] as const).map((surf) => (
              <button
                key={surf}
                type="button"
                onClick={() => setPreviewSurfaceOverride(surf)}
                className={`rounded px-2 py-0.5 font-medium capitalize ${
                  activeSurface === surf
                    ? "bg-atlassian-blue text-white"
                    : "bg-atlassian-bg text-atlassian-subtle hover:text-atlassian-ink"
                }`}
              >
                {surf === "project"
                  ? "Project Page"
                  : surf === "issue"
                    ? "Issue Panel"
                    : "Confluence Macro"}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeSurface === "issue" && <IssueImpactPanel ctx={ctx} />}
      {activeSurface === "macro" && <ConfluenceArchMacro ctx={ctx} />}
      {activeSurface === "project" && <ProjectControlPlane ctx={ctx} />}
    </div>
  );
};

export default App;

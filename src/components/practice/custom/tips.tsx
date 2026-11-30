import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";

export function KeyboardShortcutsDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          aria-label="View keyboard shortcuts"
        >
          <span>
            <img
              src="/images/icons/computer.png"
              alt=""
              width={18}
              height={18}
              className="h-5 w-5 object-contain"
            />
          </span>
          <span>Keyboard Shortcuts</span>
        </button>
      </DialogTrigger>

      <DialogContent className="max-w-md bg-card text-foreground">
        <DialogHeader>
          <DialogTitle className="text-center text-3xl font-bold text-foreground">
            Keyboard Shortcuts
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-center gap-3 rounded-2xl bg-muted p-3">
            <div className="text-2xl">💡</div>
            <p className="text-sm text-muted-foreground">
              Quick keyboard guide for navigating the practice screen.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-foreground">
              Answer Selection
            </h3>
            <div className="flex items-center gap-3 py-2">
              <div className="flex gap-1">
                <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                  A
                </kbd>
                <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                  B
                </kbd>
                <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                  C
                </kbd>
                <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                  D
                </kbd>
              </div>
              <span className="text-sm text-muted-foreground">
                Select answer option
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-foreground">
              Navigation
            </h3>
            <div className="flex items-center gap-3 py-2">
              <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                P
              </kbd>
              <span className="text-sm text-muted-foreground">
                Previous question
              </span>
            </div>

            <div className="flex items-center gap-3 py-2">
              <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                N
              </kbd>
              <span className="text-sm text-muted-foreground">
                Next question
              </span>
            </div>

            <div className="flex items-center gap-3 py-2">
              <div className="flex gap-1">
                <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                  ←
                </kbd>
                <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                  →
                </kbd>
              </div>
              <span className="text-sm text-muted-foreground">
                Previous / next question
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-foreground">
              Submission
            </h3>
            <div className="flex items-center gap-3 py-2">
              <div className="flex items-center gap-2">
                <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                  S
                </kbd>
                <span className="text-xs text-muted-foreground">or</span>
                <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                  E
                </kbd>
              </div>
              <span className="text-sm text-muted-foreground">
                Open submit dialog
              </span>
            </div>

            <div className="flex items-center gap-3 py-2">
              <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                Y
              </kbd>
              <span className="text-sm text-muted-foreground">
                Confirm submission
              </span>
            </div>

            <div className="flex items-center gap-3 py-2">
              <kbd className="min-w-[28px] rounded-lg border border-border bg-card px-2 py-1 text-center font-mono text-xs font-semibold text-foreground shadow-sm">
                N
              </kbd>
              <span className="text-sm text-muted-foreground">
                Cancel submission
              </span>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <p className="text-center text-xs text-muted-foreground">
              Press{" "}
              <kbd className="rounded-lg border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                Esc
              </kbd>{" "}
              to close dialogs
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

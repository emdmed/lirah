import { Dialog, DialogContent, DialogDescription, DialogEmpty, DialogTitle } from '@/components/ui/dialog';
import { figNumber } from '@/components/instrument/figure';
import { Fig39Carried } from './Fig39Carried';
import { decisionLinks } from './decisionLinks';

const NUMBERED = /^(D\d+):\s*/;

/** Every decision of the plan in full, by the chunk that made it, with the later chunks that built on it. */
export function DecisionsDialog({ open, onOpenChange, plan }) {
  const { decisions, links } = decisionLinks(plan);
  const titleOf = new Map(plan.chunks.map((c) => [c.n, c.title]));
  const made = plan.chunks.filter((c) => c.decisions?.length);
  const total = made.reduce((n, c) => n + c.decisions.length, 0);
  const built = decisions.filter((d) => links.some((l) => l.from === d.id)).length;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="full"
        className="flex max-w-[1400px] flex-col gap-3 pt-[22px] pb-5"
        status={`${total} decisions · ${built} built on`.toUpperCase()}
        fig={figNumber('carried')}
      >
        <DialogTitle>Decisions · {plan.title}</DialogTitle>
        <DialogDescription className="sr-only">Each chunk&apos;s decisions, passed on to later chunks, and which chunks built on them.</DialogDescription>
        {made.length === 0 ? (
          <DialogEmpty className="justify-center p-8">No chunk has recorded a decision yet.</DialogEmpty>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto 2xl:flex-row 2xl:items-start">
            <div className="2xl:sticky 2xl:top-0 2xl:w-[620px] 2xl:shrink-0"><Fig39Carried plan={plan} /></div>
            <ol className="flex min-w-0 flex-1 flex-col text-xs">
              {made.map((c) => (
                <li key={c.id ?? c.n} className="flex flex-col gap-2 py-3 edge-b-engraved">
                  <div className="flex min-w-0 items-baseline gap-2">
                    <span className="shrink-0 font-[family-name:var(--font-legend)] text-[11px] tabular-nums text-muted-foreground">chunk {c.n}</span>
                    <span className="ins-name min-w-0 truncate text-[17px] leading-tight text-foreground">{c.title}</span>
                  </div>
                  <ul className="flex max-w-[90ch] flex-col gap-2">
                    {c.decisions.map((line) => {
                      const id = String(line).match(NUMBERED)?.[1];
                      const to = id ? links.filter((l) => l.from === id).map((l) => l.to) : [];
                      return (
                        <li key={line} className="flex gap-3">
                          <span className="w-8 shrink-0 tabular-nums text-muted-foreground">{id ?? '–'}</span>
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="wrap-anywhere text-foreground">{String(line).replace(NUMBERED, '')}</span>
                            {id && (
                              <span className="text-[11px] text-muted-foreground">
                                {to.length ? `built on by ${to.map((n) => `${n} · ${titleOf.get(n)}`).join(', ')}` : 'nothing built on it yet'}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

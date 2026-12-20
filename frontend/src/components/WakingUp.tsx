import { Notice } from "@/components/Notice";

/** FR-14: the hosted backend sleeps when idle, so the first request can fail or be slow. */
export function WakingUp({ what = "this page" }: { what?: string }) {
  return (
    <Notice tone="info" title="The server is waking up">
      We could not load {what} just now. Our server sleeps when it has been quiet and can take up to
      a minute to start. Please refresh the page in a moment.
    </Notice>
  );
}

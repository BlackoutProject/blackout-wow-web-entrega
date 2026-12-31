import type { VoteClickSummary } from "./directory";

/** Only sites enabled for this particular account can contribute a token.
 * An elapsed local countdown triggers a new read, never a new credit. */
export function voteProgress(summary: VoteClickSummary, remaining: (date: string | null) => number) {
  const sites = summary.providers.filter(site => site.verification).map(site => {
    const seconds = remaining(site.nextVoteAt);
    const review = site.pending === true ||
      (summary.balance === null && !!site.nextVoteAt && site.pending !== false);
    // A prior receipt can still be in review after the site reopens.
    const state = !site.nextVoteAt ? "available" : seconds === 0 ? "checking" :
      review ? "pending" : "credited";
    return { key: site.key, seconds, state, nextVoteAt: site.nextVoteAt } as const;
  });
  const upcoming = sites.filter(site => site.seconds > 0).map(site => site.seconds);
  return {
    sites,
    available: sites.filter(site => site.state === "available").length,
    credited: sites.filter(site => site.state === "credited").length,
    pending: sites.filter(site => site.state === "pending").length,
    next: upcoming.length ? Math.min(...upcoming) : null,
    expiryKey: sites.filter(site => site.nextVoteAt && site.seconds === 0)
      .map(site => site.key + site.nextVoteAt).join("|"),
  };
}

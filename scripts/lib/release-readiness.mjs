// Pure release assessment: successful queries alone do not prove an operational site.
export function assessReadiness(report, now = new Date(report.checkedAt)) {
  const blockers = [];
  if (!report.armory?.connected) blockers.push('armory_connection');
  if (!report.votes?.connected) blockers.push('votes_connection');
  for (const feature of ['armory', 'votes', 'rankings']) {
    if (report.features?.[feature] !== true) blockers.push(`feature_${feature}_disabled`);
  }
  const connected = report.armory?.connected === true && report.votes?.connected === true;
  const enabled = ['armory', 'votes', 'rankings'].every(key => report.features?.[key] === true);
  const dbClock = Date.parse(report.armory?.serverUtc ?? '');
  if (report.armory?.connected && (!Number.isFinite(dbClock) || Math.abs(now.getTime() - dbClock) > 120000)) blockers.push('database_clock');
  for (const metric of ['pvp', 'creatures', 'bosses', 'votes', 'playtime']) {
    const rank = report.armory?.rankings?.find(row => row.category === metric);
    if (!rank || rank.state !== 'ready') blockers.push(`ranking_${metric}_pending`);
    if (['pvp', 'creatures', 'playtime'].includes(metric) && rank?.state === 'ready') {
      const last = Date.parse(rank.lastRecordedAt ?? '');
      const maxAge = rank.coverage === 'counter_samples' ? 660000 : 180000;
      if (!Number.isFinite(last) || now.getTime() - last > maxAge || last - now.getTime() > 120000) blockers.push(`ranking_${metric}_stale`);
    }
  }
  if (report.armory?.connected && !(report.armory.catalogItems > 0)) blockers.push('empty_showroom');
  if (report.armory?.connected && !report.armory.profiles?.some(profile => profile.found && profile.appearance)) blockers.push('character_appearance');
  if (report.votes?.connected && report.votes.identityLookupReadable !== true) blockers.push('vote_account_lookup');
  if (report.assets?.requiredTablesAvailable !== true) blockers.push('model_assets');
  // This read-only command deliberately never grants a coin or pretends to test a login.
  return {
    readyForLiveFunctionalTest: connected && enabled,
    dataReady: blockers.length === 0,
    readyForPublication: false,
    blockers: [...new Set(blockers)],
    pendingManualChecks: ['authorized_account_login', 'one_coin_and_cooldown', 'second_account_isolation', 'live_3d_visual_review', 'owner_preview_review'],
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {assessReadiness} from './lib/release-readiness.mjs';
const now = '2026-12-12T15:00:00Z';
function healthy() {
  return {checkedAt:now,features:{armory:true,votes:true,rankings:true},votes:{connected:true,identityLookupReadable:true},assets:{requiredTablesAvailable:true},
    armory:{connected:true,serverUtc:now,catalogItems:3,profiles:[{found:true,appearance:true}],rankings:
      ['pvp','creatures','bosses','votes','playtime'].map(category=>({category,state:'ready',lastRecordedAt:now}))}};
}
test('database success never substitutes for account and visual acceptance',()=>{
  const result=assessReadiness(healthy()); assert.equal(result.dataReady,true);assert.equal(result.readyForPublication,false);
  assert.ok(result.pendingManualChecks.includes('one_coin_and_cooldown'));
});
test('unstarted and stalled monthly collectors block data readiness',()=>{
  const input=healthy();input.armory.rankings[0].state='tracking_pending';
  input.armory.rankings[1].lastRecordedAt='2026-12-12T14:50:00Z';
  const result=assessReadiness(input);assert.equal(result.dataReady,false);
  assert.ok(result.blockers.includes('ranking_pvp_pending'));assert.ok(result.blockers.includes('ranking_creatures_stale'));
});
test('a dated partial leaderboard cannot be mistaken for an active collector',()=>{
  const input=healthy();
  const activity=input.armory.rankings[0];
  Object.assign(activity,{coverage:'counter_samples',lastRecordedAt:'2026-12-12T14:55:00Z'});
  assert.equal(assessReadiness(input).dataReady,true);
  activity.state='partial';
  assert.ok(assessReadiness(input).blockers.includes('ranking_pvp_pending'));
});
test('wrong clocks and missing login lookup permissions block readiness',()=>{
  const input=healthy();input.armory.serverUtc='2026-12-12T07:00:00Z';input.votes.identityLookupReadable=false;
  const result=assessReadiness(input);assert.ok(result.blockers.includes('database_clock'));assert.ok(result.blockers.includes('vote_account_lookup'));
});
test('offline connections and disabled features cannot pass',()=>{
  const result=assessReadiness({checkedAt:now,features:{armory:true,votes:false,rankings:false},armory:{connected:false},votes:{connected:false}});
  assert.equal(result.readyForLiveFunctionalTest,false);assert.equal(result.dataReady,false);assert.equal(result.readyForPublication,false);
});
test('empty showroom and absent appearance are explicit blockers',()=>{
  const input=healthy();input.armory.catalogItems=0;input.armory.profiles=[];
  const result=assessReadiness(input);assert.ok(result.blockers.includes('empty_showroom'));assert.ok(result.blockers.includes('character_appearance'));
});
test('database records cannot substitute for missing production 3D files',()=>{
  const input=healthy();delete input.assets;assert.ok(assessReadiness(input).blockers.includes('model_assets'));
});

// Read-only pre-publication check. Credentials, player account IDs and IPs are never printed.
import nextEnv from '@next/env';
import mysql from 'mysql2/promise';
import {writeFile,open} from 'node:fs/promises';
import path from 'node:path';
import {readLiveProfile} from '../src/lib/armory/live-profile.ts';
import {readLiveDonorCatalog} from '../src/lib/donor/service.ts';
import {readMonthlyRanking} from '../src/lib/rankings/service.ts';
import {utcMonth,rankingMetrics} from '../src/lib/rankings/protocol.ts';
import {assessReadiness} from './lib/release-readiness.mjs';
import {externalAssetUrl} from '../src/lib/armory/asset-path.ts';
import {mysqlTransport} from '../src/lib/mysql-transport.ts';
nextEnv.loadEnvConfig(process.cwd());
const report={checkedAt:new Date().toISOString(),readOnly:true,publicationPerformed:false,
  features:{armory:process.env.ARMORY_ENABLED==='true',votes:process.env.VOTE_CLICKS_ENABLED==='true',rankings:process.env.RANKINGS_ENABLED==='true'},armory:{},votes:{}};
async function connection(prefix,database){
  const host=process.env[`${prefix}_DB_HOST`],user=process.env[`${prefix}_DB_USER`],password=process.env[`${prefix}_DB_PASSWORD`];
  if(!host||!user||!password)throw Object.assign(new Error('not_configured'),{code:'NOT_CONFIGURED'});
  const port=Number(process.env[`${prefix}_DB_PORT`]||3306),ca=process.env[`${prefix}_DB_CA`];
  if(!Number.isInteger(port)||port<1||port>65535)throw Object.assign(new Error('invalid_config'),{code:'INVALID_CONFIG'});
  const db=mysql.createPool({...mysqlTransport(host,port,ca),user,password,database,connectionLimit:2,queueLimit:8,connectTimeout:5000,multipleStatements:false,supportBigNumbers:true,bigNumberStrings:true,timezone:'Z'});
  return db;
}
let armory,votes;
try{
  armory=await connection('ARMORY','blackout_armory');
  const [counts]=await armory.query({sql:'SELECT source,COUNT(*) AS characters FROM characters_public GROUP BY source',timeout:5000});
  const [[totals]]=await armory.query({sql:'SELECT accounts,characters FROM totals_public',timeout:5000});
  const [[clock]]=await armory.query({sql:"SELECT DATE_FORMAT(UTC_TIMESTAMP(),'%Y-%m-%dT%H:%i:%sZ') AS serverUtc",timeout:5000});
  const catalog=await readLiveDonorCatalog(armory).catch(error=>{
    report.catalogError=String(error.code||'VALIDATION_FAILED');
    return null;
  });
  const [sample]=await armory.query({sql:"SELECT guid FROM characters_public WHERE source='new' ORDER BY guid LIMIT 3",timeout:5000});
  const profiles=[];
  for(const row of sample){const p=await readLiveProfile('new',row.guid,'es',armory);profiles.push({found:!!p,appearance:!!p?.appearance,equipment:p?.equipment.length??0,transmogs:p?.transmogs?.length??null});}
  const rankings=[];
  for(const metric of rankingMetrics){
    try {
      const result=await readMonthlyRanking(metric,utcMonth(),armory);
      rankings.push({category:metric,month:result.month,state:result.state,coverage:result.coverage,entries:result.entries.length,trackingSince:result.trackingSince,lastRecordedAt:result.lastRecordedAt});
    } catch (error) {
      rankings.push({category:metric,state:'unavailable',code:String(error.code||'VALIDATION_FAILED')});
    }
  }
  report.armory={connected:true,tlsIdentityVerified:true,serverUtc:clock.serverUtc,totals,census:counts,catalogItems:catalog?.items.length??null,profiles,rankings};
}catch(error){report.armory={connected:false,code:String(error.code||'VALIDATION_FAILED')};}
finally{await armory?.end();}
try{
  votes=await connection('VOTE','acore_auth');
  const [[totals]]=await votes.query({sql:'SELECT COUNT(*) AS clicks,COUNT(DISTINCT portal_user_id) AS votingAccounts FROM blackout_vote_click',timeout:5000});
  // Validate exactly the identity columns used after login, without reading any account.
  await votes.query({sql:'SELECT id,account_id,username FROM blackout_portal_user WHERE 1=0',timeout:5000});
  report.votes={connected:true,tlsIdentityVerified:true,identityLookupReadable:true,...totals};
}catch(error){report.votes={connected:false,code:String(error.code||'VALIDATION_FAILED')};}
finally{await votes?.end();}
const requiredTables=['itemdisplayinfo','chrraces','charsections','charhairgeosets','characterfacialhairstyles','creaturedisplayinfo','creaturemodeldata'];
try {
  const base=process.env.ARMORY_ASSET_BASE_URL, directory=process.env.ARMORY_ASSET_DIRECTORY;
  if(!base&&!directory)throw Object.assign(new Error('assets_not_configured'),{code:'NOT_CONFIGURED'});
  for(const name of requiredTables){
    const key=`dbfilesclient/${name}.dbc`;
    let header;
    if(base){
      const response=await fetch(externalAssetUrl(base,key),{headers:{Range:'bytes=0-19'},redirect:'error',signal:AbortSignal.timeout(10000)});
      const cors=response.headers.get('access-control-allow-origin');
      if(![200,206].includes(response.status)||!response.body||cors!=='*'){
        await response.body?.cancel();throw Object.assign(new Error('asset_response'),{code:'ASSETS_HTTP_OR_CORS'});
      }
      const reader=response.body.getReader(), chunks=[];let size=0;
      try {while(size<20){const part=await reader.read();if(part.done)break;const value=part.value.subarray(0,20-size);chunks.push(value);size+=value.length;}}
      finally {await reader.cancel();}
      header=Buffer.concat(chunks);
    }else{
      const file=await open(path.resolve(directory,key),'r');
      try {header=Buffer.alloc(20);const {bytesRead}=await file.read(header,0,20,0);header=header.subarray(0,bytesRead);}
      finally {await file.close();}
    }
    if(header.length!==20||header.subarray(0,4).toString()!=='WDBC'||header.readUInt32LE(12)===0)throw Object.assign(new Error('invalid_dbc'),{code:'INVALID_DBC'});
  }
  report.assets={requiredTablesAvailable:true,checkedTables:requiredTables.length,coverage:'essential_tables_only',mode:base?'https':'directory'};
}catch(error){report.assets={requiredTablesAvailable:false,code:String(error.code||'ASSET_CHECK_FAILED')};}
Object.assign(report,assessReadiness(report));
await writeFile('design/live-connection-readiness.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
if(!report.dataReady)process.exitCode=1;

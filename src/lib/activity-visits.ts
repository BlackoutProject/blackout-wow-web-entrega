import "server-only";
import {get,head,put,BlobPreconditionFailedError} from "@vercel/blob";
import {dayKey,type Activity} from "./activity";

// Separate private path for anonymous counts during setup. It never contains
// browser IDs, cookies, account fields, vote records or request metadata.
const path="activity-v1/visits.json";
const storeId=process.env.VERCEL_ENV==="production"?process.env.BLACKOUT_VOTES_STORE_ID:undefined;
const options={access:"private" as const,storeId};
type Days=Record<string,number>;

export function pendingSetup(error:unknown) {
  const code=(error as {code?:string})?.code;
  return code==="ER_SP_DOES_NOT_EXIST" || code==="ER_PROCACCESS_DENIED_ERROR";
}

async function current():Promise<{days:Days;version?:string}> {
  if(!storeId)throw new Error("storage_unavailable");
  const file=await get(path,{...options,useCache:false,headers:{"accept-encoding":"identity"}});
  if(!file)return {days:{}};
  if(file.statusCode!==200 || !file.blob.etag)throw new Error("read_failed");
  const days:Days=await new Response(file.stream).json();
  if(!days || typeof days!=="object" || Array.isArray(days) || Object.entries(days).some(([day,value])=>
    !/^20\d\d-\d\d-\d\d$/.test(day) || !Number.isSafeInteger(value) || value<0)) throw new Error("invalid_counts");
  return {days,version:file.blob.etag};
}

export async function countDuringSetup(){
  const today=dayKey(new Date());
  for(let n=0;n<4;n++){
    const {days,version}=await current();
    let match=version;
    if(version?.startsWith("W/")){
      match=(await head(path,{storeId})).etag;
      if(!match || "W/"+match!==version) continue;
    }
    days[today]=(days[today]||0)+1;
    try{
      await put(path,JSON.stringify(days),{...options,contentType:"application/json",
        addRandomSuffix:false,allowOverwrite:!!match,ifMatch:match});
      return;
    } catch (error){
      if(!(error instanceof BlobPreconditionFailedError) && match)throw error;
      // The first writer may have created the file after our initial read.
      if(!match && !(await current()).version)throw error;
    }
  }
  throw new Error("counter_busy");
}

export function mergeVisits(data:Activity,days:Days){
  for(const [key,n] of Object.entries(days)){
    const row=(data.days[key]??={});
    row.visitors=(row.visitors??0)+n;
    if(!data.starts.visitors || key<data.starts.visitors)data.starts.visitors=key;
  }
}

export async function includeEarlierVisits(data:Activity) {
  if(!storeId)return;
  const {days}=await current();
  mergeVisits(data,days);
}

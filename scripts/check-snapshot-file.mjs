import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readSnapshotFile } from '../src/lib/armory/snapshot-file.ts';

test('export cache shares concurrent reads, reloads changes and rejects missing or corrupt exports', async () => {
  const folder=await mkdtemp(join(tmpdir(),'blackout-snapshot-'));
  const file=join(folder,'export.json');
  try {
    await writeFile(file,JSON.stringify({version:1,characters:1525}));
    const values=await Promise.all(Array.from({length:12},()=>readSnapshotFile(file)));
    for(const value of values)assert.equal(value,values[0]);
    await writeFile(file,JSON.stringify({version:2,characters:1526,updated:true}));
    const changed=await readSnapshotFile(file);
    assert.equal(changed.characters,1526);assert.notEqual(changed,values[0]);
    await writeFile(file,'invalid export');
    await assert.rejects(readSnapshotFile(file));
    await assert.rejects(readSnapshotFile(file));
    await writeFile(file,JSON.stringify({version:3,characters:1527}));
    assert.equal((await readSnapshotFile(file)).characters,1527);
    await rm(file);
    await assert.rejects(readSnapshotFile(file));
  }finally{await rm(file,{force:true});await rmdir(folder);}
});

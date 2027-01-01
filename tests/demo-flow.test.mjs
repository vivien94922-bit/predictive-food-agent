import test from "node:test";
import assert from "node:assert/strict";
import {stripVTControlCharacters} from "node:util";
import {execFileSync} from "node:child_process";
test("documented integration demo changes ranking after feedback",()=>{
 const out=stripVTControlCharacters(execFileSync(process.execPath,["scripts/demo-flow.mjs"],{encoding:"utf8"}));
 assert.match(out,/模擬已送達/);
 assert.match(out,/候選 \[ '測試咖哩店', '測試咖哩二店' \]/);
 assert.match(out,/回饋後候選 \[ '測試咖哩二店', '測試咖哩店' \]/);
});

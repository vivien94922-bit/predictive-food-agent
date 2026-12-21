import test from "node:test";
import assert from "node:assert/strict";
import {buildMuseHandoff} from "../src/handoff.mjs";

test("Muse 交接保留店家與討論並要求最終確認",()=>{
 const text=buildMuseHandoff({shop:{name:"測試店",channel:"foodpanda"},
  conversation:[{mine:true,text:"想吃雞塊"}],budget:200,restrictions:["花生"]});
 assert.match(text,/測試店/);
 assert.match(text,/使用者：想吃雞塊/);
 assert.match(text,/花生/);
 assert.match(text,/明確確認/);
});

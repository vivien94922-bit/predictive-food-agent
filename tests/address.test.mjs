import test from "node:test";
import assert from "node:assert/strict";
import {formatManualAddress,normalizeAddressResults} from "../src/address.mjs";

test("地址搜尋不包含樓層，配送地址保留樓層",()=>{
 const a=formatManualAddress({city:"桃園市",district:"中壢區",road:"中北路",number:"200號",floor:"3樓"});
 assert.equal(a.base,"桃園市中壢區中北路200號");
 assert.equal(a.full,a.base+" 3樓");
 assert.throws(()=>formatManualAddress({city:"桃園市"}));
});
test("地址候選排除無座標資料",()=>{
 assert.deepEqual(normalizeAddressResults([{display_name:"地址",lat:"24.95",lon:"121.24"},
  {display_name:"未知",lat:null,lon:null}]),[{label:"地址",lat:24.95,lon:121.24}]);
});

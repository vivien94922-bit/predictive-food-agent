export function formatManualAddress({city,district,road,number,floor=""}){
 const parts=[city,district,road,number].map(x=>String(x||"").trim());
 if(parts.some(x=>!x||x.length>60)||String(floor).length>30)throw Error("請填寫縣市、行政區、路名與門牌。");
 const base=parts.join("");
 return {base,full:base+(String(floor).trim()?" "+String(floor).trim():"")};
}

export function normalizeAddressResults(rows){
 return (Array.isArray(rows)?rows:[]).filter(r=>r&&typeof r.display_name==="string"&&
  r.lat!=null&&r.lon!=null&&String(r.lat).trim()!==""&&String(r.lon).trim()!==""&&
  Number.isFinite(Number(r.lat))&&Number.isFinite(Number(r.lon))&&Math.abs(Number(r.lat))<=90&&Math.abs(Number(r.lon))<=180)
  .slice(0,5).map(r=>({label:r.display_name,lat:Number(r.lat),lon:Number(r.lon)}));
}

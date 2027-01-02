export const orderSteps=[
 {key:"pending",label:"待確認",icon:"clock"},
 {key:"preparing",label:"店家接單／製作",icon:"pot"},
 {key:"delivery",label:"外送中",icon:"scooter"},
 {key:"delivered",label:"已送達",icon:"check"}
];

// Unknown and terminal platform states must not imply delivery.
export function orderStatusProgress(status){
 const text=String(status||"").trim();
 if(/取消|cancel/i.test(text))return {kind:"cancelled",index:-1};
 if(/失敗|failed|error/i.test(text))return {kind:"failed",index:-1};
 if(/未送達|尚未送達|not\s+delivered/i.test(text))return {kind:"unknown",index:-1};
 if(/已送達|^送達$|\bdelivered\b/i.test(text))return {kind:"progress",index:3};
 if(/外送中|配送中|運送中|out for delivery|on the way|delivering/i.test(text))return {kind:"progress",index:2};
 if(/商家接單|店家接單|製作中|準備中|備餐中|preparing|accepted/i.test(text))return {kind:"progress",index:1};
 if(/待執行|待確認|處理中|pending|placed/i.test(text))return {kind:"progress",index:0};
 return {kind:"unknown",index:-1};
}

export const orderIconPaths={
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 pot:'<path d="M4 12h16l-1 6a3 3 0 0 1-3 2H8a3 3 0 0 1-3-2zM3 12h18M8 9h8M10 6h4M6 15H3m18 0h-3"/>',
 scooter:'<circle cx="5" cy="17" r="3"/><circle cx="19" cy="17" r="3"/><path d="M5 14h4l2 3h5l2-7h-3m3 0 1 4M8 11h4l2 3"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3h.01"/>',
 unknown:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 2h.01"/>'
};

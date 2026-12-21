export function buildMuseHandoff({shop,conversation=[],address="",budget=200,restrictions=[]}){
 const history=conversation.slice(-20).map(x=>(x.mine?"使用者":"飯糰助理")+"："+x.text).join("\n");
 return [
  "請依以下需求協助在 "+(shop?.channel||"foodpanda")+" 查詢餐點與準備訂單。",
  "店家："+(shop?.name||"尚未指定")+" · 平台："+(shop?.channel||"foodpanda"),
  "預算：NT$ "+budget+"（含費用，超支先詢問）",
  "飲食禁忌："+(restrictions.join("、")||"未設定"),
  "地址："+(address||"請使用者確認"),
  "討論內容：",history,
  "請核對實際供應、品項、總價、地址與付款方式。最後列出明細，取得使用者明確確認後，僅依平台允許的方式送單。無法執行時請說明。"
 ].join("\n");
}

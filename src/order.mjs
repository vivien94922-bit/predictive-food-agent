export function prepareDraft(item,details){
 if(!item||!Number.isInteger(details.quantity)||details.quantity<1||details.quantity>20)throw Error("請確認品項與數量");
 return {item,quantity:details.quantity,address:details.address||"",payment:details.payment||"",status:"待使用者確認",submitted:false};
}
// This module prepares drafts only. Live submission belongs to the authorized order service.

import {selectMenuItems} from "../menu-service.mjs";

export function decide(items,intent){
 return selectMenuItems(items,{
  query:[intent.brand,intent.query||intent.category].filter(Boolean).join(" "),
  itemQuery:intent.query||"",budget:intent.budget,hard:intent.hard||[]
 }).slice(0,3);
}

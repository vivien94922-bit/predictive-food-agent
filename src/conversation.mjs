import {intentOf} from "../agent-logic.mjs";

export function parseIntent(text,previous={}){
 const parsed=intentOf(text);
 const allergies=[...text.matchAll(/(?:對|对)([\p{L}]{1,8})過敏|(?:不要|不吃|忌口)([\p{L}]{1,8})(?=[，,。！!\s]|$)/gu)].map(m=>m[1]||m[2]);
 return {
  ...previous,
  category:parsed.category||previous.category||"",
  brand:parsed.brand||previous.brand||"",
  query:parsed.query||previous.query||"",
  budget:parsed.budget??previous.budget??200,
  hard:[...new Set([...(previous.hard||[]),...allergies])]
 };
}

import {intentOf} from "../agent-logic.mjs";

export function parseIntent(text,previous={}){
 const parsed=intentOf(text);
 const namedDrink=text.match(/波霸紅茶拿鐵|珍珠奶茶|紅茶拿鐵|美式咖啡|紅茶|綠茶|奶茶|拿鐵|咖啡|果汁|豆漿/)?.[0];
 const allergies=[...text.matchAll(/(?:對|对)([\p{L}]{1,8})過敏|(?:不要|不吃|忌口)([\p{L}]{1,8})(?=[，,。！!\s]|$)/gu)].map(m=>m[1]||m[2]);
 return {
  ...previous,
  category:parsed.category||previous.category||"",
  brand:parsed.brand||previous.brand||"",
  query:parsed.query||namedDrink||previous.query||"",
  budget:parsed.budget??previous.budget??200,
  hard:[...new Set([...(previous.hard||[]),...allergies])]
 };
}

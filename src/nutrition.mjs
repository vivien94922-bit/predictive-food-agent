import data from "./fda-nutrition.json" with {type:"json"};
export const nutritionSource=data.source;
export function nutritionReferences(text){
 const value=String(text||"");
 return data.foods.filter(food=>food.aliases.some(alias=>value.includes(alias))).slice(0,3);
}

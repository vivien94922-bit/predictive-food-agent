export function recordFeedback(profile,item,feedback){
 if(!item||!Number.isInteger(feedback.rating)||feedback.rating<1||feedback.rating>5)throw Error("請提供有效評分");
 const weights={...(profile.weights||{})};
 weights[item]=Math.max(-5,Math.min(5,(weights[item]||0)+(feedback.rating>=4?1:feedback.rating<=2?-2:0)));
 return {...profile,weights,feedback:[...(profile.feedback||[]),{item,...feedback}]};
}

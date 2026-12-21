import {reminderDecision} from "../agent-logic.mjs";

export function evaluateAlarm(state,now=new Date()){
 return reminderDecision({...state,now});
}

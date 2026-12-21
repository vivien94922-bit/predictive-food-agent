export function createRegistry(tools){
 return {
  names:()=>Object.keys(tools),
  async call(name,args){
   if(!Object.hasOwn(tools,name))throw Error("未知工具");
   return tools[name](args);
  }
 };
}

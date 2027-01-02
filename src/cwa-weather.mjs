export function nearestCwaObservation(payload,lat,lon,now=Date.now()){
 const stations=payload?.records?.Station;
 if(!Array.isArray(stations))return null;
 const candidates=[];
 for(const s of stations){
  const coords=s.GeoInfo?.Coordinates?.find(c=>c.CoordinateName==="WGS84")||s;
  if(coords.StationLatitude==null||coords.StationLongitude==null||s.WeatherElement?.AirTemperature==null)continue;
  const y=Number(coords.StationLatitude),x=Number(coords.StationLongitude);
  const element=s.WeatherElement||{};
  const temperature=Number(element.AirTemperature),weather=String(element.Weather||"").trim();
  const time=Date.parse(s.ObsTime?.DateTime||s.DateTime||"");
  if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90||
   !Number.isFinite(temperature)||temperature< -20||temperature>55||!weather||weather==="X"||
   !Number.isFinite(time)||time>now+300000||now-time>10800000)continue;
  const distance=Math.hypot((x-lon)*Math.cos(lat*Math.PI/180),y-lat)*111;
  if(distance<=80)candidates.push({temperature,weather,station:s.StationName||"",observedAt:new Date(time).toISOString(),distance});
 }
 return candidates.sort((a,b)=>a.distance-b.distance)[0]||null;
}
export function createCwaWeather({key=process.env.CWA_API_KEY,request=fetch,clock=Date.now}={}){
 let cached=null,expires=0,pending=null;
 return async (lat,lon)=>{
  if(!key)return {status:"not_configured"};
  try{
   if(!cached||clock()>=expires){
    if(!pending)pending=(async()=>{
     const url=new URL("https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0001-001");
     url.searchParams.set("Authorization",key);
     const r=await request(url,{signal:AbortSignal.timeout(12000)});
     if(!r.ok)throw Error();
     const data=await r.json();if(data.success!=="true"&&data.success!==true)throw Error();
     cached=data;expires=clock()+600000;
    })().finally(()=>{pending=null;});
    await pending;
   }
   const observation=nearestCwaObservation(cached,lat,lon,clock());
   return observation?{status:"ok",observation,source:"中央氣象署"}:{status:"unavailable"};
  }catch{return {status:"unavailable"};}
 };
}

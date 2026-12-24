/* 探针：判断项目能不能跑服务器函数，以及函数出口在哪个地区
   访问 你的域名/api/ping
   egress 显示的是函数访问外网时的出口 IP 与归属地，
   如果不在中国大陆，抓数英网这类国内站会失败 */
export async function onRequest(context){
  const u=(context&&context.request&&context.request.url)||'';
  let egress=null;
  try{
    const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},4000);
    const r=await fetch('http://ip-api.com/json/?lang=zh-CN&fields=status,country,regionName,city,isp,query',{signal:c.signal});
    const j=await r.json();
    if(j&&j.status==='success')egress={ip:j.query,country:j.country,region:j.regionName,city:j.city,isp:j.isp};
  }catch(e){egress={error:String((e&&e.message)||e).slice(0,80)}}
  return new Response(JSON.stringify({
    ok:true,
    msg:'pong',
    runtime:'server-function',
    egress,
    url:u,
    time:new Date().toISOString()
  },null,2),{
    headers:{'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}
  });
}
export default onRequest;

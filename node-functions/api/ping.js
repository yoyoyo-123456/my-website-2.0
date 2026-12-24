/* 探针：用来判断你的项目到底能不能跑服务器函数
   部署后访问 你的域名/api/ping
   看到 {"ok":true,"msg":"pong"} → 函数正常，其它接口的 404 就是别的原因
   看到 404 页面 → 这个项目不支持函数（项目类型不对），和代码无关 */
export async function onRequest(context){
  const u=(context&&context.request&&context.request.url)||'';
  return new Response(JSON.stringify({
    ok:true,
    msg:'pong',
    runtime:'server-function',
    url:u,
    time:new Date().toISOString()
  },null,2),{
    headers:{'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}
  });
}
export default onRequest;

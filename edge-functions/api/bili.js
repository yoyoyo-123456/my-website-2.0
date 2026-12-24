/* B站达人视频：直接搜 search/type 会被 412 反爬，必须先访问主页拿到 buvid3 cookie 再请求 */
function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'};
const ok=d=>new Response(JSON.stringify({ok:true,...d}),{headers:JH});
const fail=m=>new Response(JSON.stringify({ok:false,error:m}),{headers:JH});
let COOKIE='';

async function getCookie(){
  if(COOKIE)return COOKIE;
  try{
    const r=await fetch('https://www.bilibili.com/',{headers:UA,signal:SIG(8000)});
    const raw=typeof r.headers.getSetCookie==='function'?r.headers.getSetCookie():[];
    const arr=raw.length?raw:(r.headers.get('set-cookie')||'').split(/,(?=\s*[A-Za-z_]+=)/);
    const pick=arr.map(s=>String(s).split(';')[0].trim()).filter(s=>/^(buvid3|b_nut|buvid4|_uuid)=/.test(s));
    COOKIE=pick.join('; ');
  }catch(e){COOKIE=''}
  return COOKIE;
}

export async function onRequest(context){
  const q=new URL(context.request.url).searchParams.get('q')||'';
  if(!q)return fail('no q');
  const ck=await getCookie();
  const url='https://api.bilibili.com/x/web-interface/search/type?search_type=video&order=pubdate&page=1&keyword='+encodeURIComponent(q);
  try{
    const r=await fetch(url,{headers:{...UA,Referer:'https://search.bilibili.com/all?keyword='+encodeURIComponent(q),Cookie:ck,'Accept':'application/json'},signal:SIG(10000)});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const txt=await r.text();
    if(txt.trim().startsWith('<'))throw new Error('被 B 站反爬拦截（返回 HTML）');
    const j=JSON.parse(txt);
    if(j.code!==0)throw new Error('bili code '+j.code+' '+(j.message||''));
    const list=(j.data&&j.data.result||[]).filter(x=>x&&x.title).slice(0,8).map(x=>({
      title:String(x.title).replace(/<[^>]+>/g,''),
      url:x.arcurl||('https://www.bilibili.com/video/'+x.bvid),
      hot:x.play>0?(x.play>10000?Math.round(x.play/10000)+'万播放':x.play+'播放'):null,
      ts:(x.pubdate||0)*1000
    }));
    return ok({list},{'Cache-Control':'public, s-maxage=1800'});
  }catch(e){
    COOKIE=''; /* 下次重新取 cookie */
    return fail(e.message);
  }
}
/* Node Functions 需要默认导出 */
export default onRequest;

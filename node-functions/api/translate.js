/* 翻译：并发请求 + 多源降级 + 过滤垃圾返回
   源顺序：环境变量里的 OpenAI（如有）→ Google gtx（EdgeOne 海外节点通常可用）→ MyMemory
*/
function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36','Referer':'https://translate.google.com/'};
const ok=(d,x)=>new Response(JSON.stringify({ok:true,...d}),{headers:{...JH,...(x||{})}});
const fail=m=>new Response(JSON.stringify({ok:false,error:m}),{headers:JH});
/* 译文可用性判断：非空、不是配额提示、不是超长垃圾 */
const junk=t=>!t||typeof t!=='string'||/MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE USE|^\s*$/i.test(t)||t.length>500;

async function gtx(q){
  const r=await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q='+encodeURIComponent(q),{headers:UA,signal:SIG(9000)});
  if(!r.ok)throw new Error('gtx HTTP '+r.status);
  const j=await r.json();
  const t=(j[0]||[]).map(s=>s&&s[0]?s[0]:'').join('').trim();
  if(junk(t))throw new Error('gtx 空结果');
  return t;
}
async function mymem(q){
  const r=await fetch('https://api.mymemory.translated.net/get?q='+encodeURIComponent(q.slice(0,480))+'&langpair=en|zh-CN',{headers:UA,signal:SIG(8000)});
  if(!r.ok)throw new Error('mymem HTTP '+r.status);
  const j=await r.json();
  const t=((j.responseData&&j.responseData.translatedText)||'').trim();
  if(junk(t))throw new Error('mymem 不可用');
  return t;
}
async function one(q,env){
  if(env&&env.OPENAI_API_KEY){
    try{
      const r=await fetch((env.OPENAI_BASE_URL||'https://api.openai.com/v1')+'/chat/completions',{method:'POST',headers:{'Authorization':'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL||'gpt-4o-mini',messages:[{role:'user',content:'把下面内容翻译成简体中文，只输出译文，不要解释：\n'+q}],temperature:0}),signal:SIG(12000)});
      const j=await r.json();
      const t=j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content;
      if(t&&!junk(t.trim()))return t.trim();
    }catch(e){}
  }
  for(const fn of [gtx,mymem]){
    try{const t=await fn(q);if(t&&t!==q)return t}catch(e){}
  }
  return q; /* 全失败就原样返回，前端保留英文原文，不显示乱码提示 */
}
export async function onRequest(context){
  const qs=new URL(context.request.url).searchParams.getAll('q').filter(Boolean).slice(0,12);
  if(!qs.length)return fail('no q');
  const list=await Promise.all(qs.map(async q=>({src:q,zh:await one(q.slice(0,600),context.env)})));
  return ok({list},{'Cache-Control':'public, s-maxage=604800'});
}
/* Node Functions 需要默认导出 */
export default onRequest;

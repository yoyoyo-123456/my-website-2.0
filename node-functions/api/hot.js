/* 热榜聚合 · 多源自动降级
   数据源（2026-12 实测可用）：
   - 微博   weibo.com 官方接口 / 60s.viki.moe / v2.xxapi.cn
   - 知乎   60s.viki.moe
   - 抖音   60s.viki.moe / v2.xxapi.cn
   - 百度   v2.xxapi.cn
   - B站    api.bilibili.com 官方接口
*/
function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'};
const ok=(d,x)=>new Response(JSON.stringify({ok:true,...d}),{headers:{...JH,...(x||{})}});
const fail=m=>new Response(JSON.stringify({ok:false,error:m}),{headers:JH});
async function fj(u,o={},ms){const r=await fetch(u,{...o,headers:{...UA,...(o.headers||{})},signal:SIG(ms||9000)});if(!r.ok)throw new Error('HTTP '+r.status+' @'+u.split('/')[2]);return r.json()}
const normHot=n=>{const v=Number(n);if(!v||isNaN(v))return null;return v>10000?Math.round(v/10000)+'万':String(v)};
const cut=(s,n)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+'…':s};

/* 各源解析器 */
const P_WEIBO_DIRECT=j=>{
  const a=j.data?.realtime||[];if(!a.length)throw new Error('weibo direct empty');
  return a.filter(x=>x.word).slice(0,25).map(x=>({title:x.word,url:'https://s.weibo.com/weibo?q='+encodeURIComponent(x.word),hot:x.raw_hot?normHot(x.raw_hot):(x.num?normHot(x.num):null),tag:x.label_name||null,desc:cut(x.note,80)||null}));
};
const P_60=(j,keep)=>{
  const a=j.data||j.list;if(!Array.isArray(a)||!a.length)throw new Error('60s empty');
  return a.slice(0,25).map(x=>({title:x.title||x.word||x.name,url:x.link||x.url||'#',hot:x.hot_value_desc||(x.hot_value?normHot(x.hot_value):null),tag:null,desc:cut(x.detail||x.desc,100)||null})).filter(x=>x.title);
};
const P_XX=j=>{
  const a=j.data;if(!Array.isArray(a)||!a.length)throw new Error('xxapi empty:'+(j.msg||''));
  return a.slice(0,25).map(x=>({title:x.title||x.word||x.name,url:x.url||x.link||'#',hot:x.hot?String(x.hot):(x.hot_value?normHot(x.hot_value):null),tag:null,desc:cut(x.desc,100)||null})).filter(x=>x.title);
};
const P_BILI=j=>{
  const a=j.data?.list||[];if(!a.length)throw new Error('bili empty');
  return a.slice(0,25).map(x=>({title:x.title,url:'https://www.bilibili.com/video/'+x.bvid,hot:x.stat?.view?Math.round(x.stat.view/10000)+'万播放':null,tag:x.tname||null,desc:cut(x.desc,80)||null}));
};

const CHAIN={
  weibo:[
    ()=>fj('https://weibo.com/ajax/side/hotSearch',{headers:{Referer:'https://weibo.com/','Accept':'application/json'}}).then(P_WEIBO_DIRECT),
    ()=>fj('https://60s.viki.moe/v2/weibo').then(j=>P_60(j)),
    ()=>fj('https://v2.xxapi.cn/api/weibohot').then(P_XX),
  ],
  zhihu:[
    ()=>fj('https://60s.viki.moe/v2/zhihu',{},10000).then(j=>P_60(j)),
  ],
  douyin:[
    ()=>fj('https://60s.viki.moe/v2/douyin',{},10000).then(j=>P_60(j)),
    ()=>fj('https://v2.xxapi.cn/api/douyinhot').then(P_XX),
  ],
  baidu:[
    ()=>fj('https://v2.xxapi.cn/api/baiduhot').then(P_XX),
    ()=>fj('https://60s.viki.moe/v2/baidu').then(j=>P_60(j)),
  ],
  bilibili:[
    ()=>fj('https://api.bilibili.com/x/web-interface/popular?ps=25&pn=1',{headers:{Referer:'https://www.bilibili.com/'}},10000).then(P_BILI),
  ],
  toutiao:[
    ()=>fj('https://60s.viki.moe/v2/toutiao',{},10000).then(j=>P_60(j)),
  ],
};

export async function onRequest(context){
  const src=new URL(context.request.url).searchParams.get('source')||'weibo';
  if(src==='test')return ok({msg:'✅ 后端函数工作正常',time:new Date().toISOString()});
  const ps=CHAIN[src];
  if(!ps)return fail('unknown source: '+src+'（可用：'+Object.keys(CHAIN).join('/')+'）');
  const errs=[];
  for(const p of ps){
    try{
      const list=await p();
      if(list&&list.length)return ok({source:src,updated:new Date().toISOString(),list},{'Cache-Control':'public, s-maxage=180'});
    }catch(e){errs.push(e.message||String(e))}
  }
  return fail('所有源都失败：'+errs.join(' | '));
}
/* Node Functions 需要默认导出 */
export default onRequest;

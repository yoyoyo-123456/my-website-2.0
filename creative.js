function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={
  'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language':'zh-CN,zh;q=0.9'
};
const ok=(d,x)=>new Response(JSON.stringify({ok:true,...d}),{headers:{...JH,...(x||{})}});

/* 每个站只认「内容页」URL，不再做宽泛兜底，避免抓到公司列表、导航之类的垃圾 */
const SITES=[
  {name:'数英网', urls:['https://www.digitaling.com/projects','https://www.digitaling.com/'], pat:/\/(projects|articles)\/\d+/, deny:/\/(company|jobs|event|tag)s?\//},
  {name:'SocialBeta', urls:['https://socialbeta.com/'], pat:/\/article\/\d+/, deny:/\/(tag|author|channel|company)s?\//},
  {name:'TOPYS', urls:['https://www.topys.cn/'], pat:/\/article\/\d+/, deny:/\/(tag|author|topic|channel)s?\//},
  {name:'广告门', urls:['https://www.adquan.com/','https://www.adquan.com/article'], pat:/\/(article|post)\/\d+/, deny:/\/(company|agency|index|job)s?\//},
];
/* 标题里出现这些词的，一律不是案例 */
const BAD_TITLE=/广告门指数|全案服务|设计制作|品牌战略|Top Agency|顶级代理|顶级创意|登录|注册|查看更多|返回首页|下载APP|关于我们|联系我们/i;
/* 摘要被当成标题、纯日期、以句号收尾的长句，都不收 */
const isJunk=t=>BAD_TITLE.test(t)||/^\d{4}[\/\-年]\d{1,2}/.test(t)||/\d{4}\/\d{1,2}\/\d{1,2}\s*$/.test(t)||/。/.test(t)||t.split('，').length>3;

function scrape(html,site){
  const out=[],seen=new Set();
  const re=/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while((m=re.exec(html))&&out.length<8){
    const t=m[2].replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
    if(t.length<8||t.length>70)continue;
    if(isJunk(t))continue;
    if(seen.has(t))continue;
    let abs;try{abs=new URL(m[1],site.urls[0]).href}catch(e){continue}
    if(!site.pat.test(abs))continue;
    if(site.deny&&site.deny.test(abs))continue;
    seen.add(t);
    const near=html.slice(Math.max(0,m.index-900),m.index+m[0].length+250);
    const im=near.match(/<img[^>]+(?:data-original|data-src|src)=["']([^"']+)["']/i);
    let cover=im?im[1]:'';
    if(cover&&!/^https?:/.test(cover)){try{cover=new URL(cover,site.urls[0]).href}catch(e){cover=''}}
    out.push({site:site.name,title:t,url:abs,cover});
  }
  return out;
}

async function grab(site){
  let lastErr='';
  for(const u of site.urls){
    for(let attempt=0;attempt<2;attempt++){
      try{
        const r=await fetch(u,{headers:{...UA,Referer:new URL(u).origin+'/'},signal:SIG(12000),redirect:'follow'});
        if(!r.ok){lastErr='HTTP '+r.status;continue}
        const html=await r.text();
        const items=scrape(html,site);
        if(items.length)return items;
        lastErr='页面里没有案例链接';
      }catch(e){lastErr=(e&&e.message)||'fetch failed'}
    }
  }
  throw new Error(lastErr||'抓不到');
}

const key=t=>(t||'').replace(/[\s\p{P}]/gu,'').slice(0,10);
export async function onRequest(){
  const rs=await Promise.allSettled(SITES.map(s=>grab(s)));
  const items=[],failed=[];
  rs.forEach((r,i)=>{
    if(r.status==='fulfilled'&&r.value.length){items.push(...r.value)}
    else{failed.push({name:SITES[i].name,reason:String((r.reason&&r.reason.message)||r.reason||'没有抓到内容').slice(0,90)})}
  });
  const map=new Map();
  for(const x of items){
    const k=key(x.title);if(!k)continue;
    if(map.has(k)){const m=map.get(k);if(!m.platforms.includes(x.site))m.platforms.push(x.site);if(!m.cover&&x.cover)m.cover=x.cover}
    else map.set(k,{...x,platforms:[x.site]});
  }
  const list=[...map.values()].map(x=>({...x,viral:x.platforms.length>1}));
  list.sort((a,b)=>(b.viral?1:0)-(a.viral?1:0));
  return ok({updated:new Date().toISOString(),list,failed,sites:SITES.map(s=>s.name)},{'Cache-Control':'public, s-maxage=1800'});
}
export default onRequest;
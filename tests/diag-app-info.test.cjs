// `diag`: اسم الـ Custom App + الـ API version الفعلي (v2.40.0) — node tests/diag-app-info.test.cjs
const fs=require('fs'), vm=require('vm'), path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.js'),'utf8').replace(/export default/,'globalThis.__w =');

const APP={title:'Logistics-App',apiKey:'abc123'};
let served='2026-10', appFails=false;
const res=(obj)=>({ok:true,status:200,headers:{get:(k)=>k==='X-Shopify-API-Version'?served:null},
  text:async()=>JSON.stringify(obj),json:async()=>obj});
const fakeFetch=async(u,o)=>{
  if(String(u).includes('oauth/access_token')) return res({access_token:'t'});
  if(String(u).includes('/admin/api/')){
    const q=JSON.parse(o.body).query;
    if(/app \{ title apiKey \}/.test(q)) return appFails ? res({errors:[{message:'denied'}]}) : res({data:{currentAppInstallation:{app:APP}}});
    if(/accessScopes/.test(q)) return res({data:{currentAppInstallation:{accessScopes:[{handle:'write_orders'}]}}});
    return res({data:{}});
  }
  return {ok:false,status:404,headers:{get:()=>null},text:async()=>'{}',json:async()=>({})};
};
const stmt=()=>({bind:()=>stmt(),run:async()=>({}),first:async()=>({n:0}),all:async()=>({results:[]})});
const ctx={console,fetch:fakeFetch,crypto:{subtle:{digest:async()=>new ArrayBuffer(32)}},TextEncoder,
  caches:{default:{match:async()=>null,put:async()=>{}}},
  Intl,Date,Math,JSON,Map,Set,Promise,Array,Number,String,Object,RegExp,Error,parseInt,parseFloat,setTimeout,URL,URLSearchParams,
  Response:class{constructor(b,i){this.body=b;this.status=i?.status??200;this.headers=i?.headers??{}}},globalThis:null};
ctx.globalThis=ctx; vm.createContext(ctx); vm.runInContext(src,ctx);

(async()=>{
  let fails=0; const ok=(l,c,e)=>{ if(c) console.log('  ✅ '+l); else {fails++; console.log('  ❌ '+l+(e!==undefined?'  → '+JSON.stringify(e):''));} };
  const diag=async()=>{
    const r=await ctx.__w.fetch({method:'GET',url:'https://w/?action=diag',headers:{get:(k)=>k==='Authorization'?'Bearer s':null}},
      {SHOP_DOMAIN:'shop',CLIENT_ID:'c',CLIENT_SECRET:'x',BOSTA_API_KEY:'k',WORKER_SECRET:'s',DB:{prepare:stmt,batch:async()=>[]}});
    const checks=JSON.parse(r.body).checks;
    return (label)=>checks.find(c=>c.label===label);
  };
  const A='تطبيق شوبيفاي (Custom App)', V='شوبيفاي API version';
  let c=await diag();
  ok('اسم التطبيق والـ Client ID', c(A)?.ok && c(A).detail.includes('Logistics-App') && c(A).detail.includes('abc123'), c(A));
  ok('المطلوب = الفعلي ← أخضر', c(V)?.ok===true && c(V).detail.includes('2026-10'), c(V));
  served='2027-01'; c=await diag();
  ok('fall forward ← أحمر وفيه الإصدارين', c(V)?.ok===false && c(V).detail.includes('2026-10') && c(V).detail.includes('2027-01'), c(V));
  served=null; c=await diag();
  ok('من غير هيدر ← أحمر', c(V)?.ok===false, c(V));
  served='2026-10'; appFails=true; c=await diag();
  ok('فشل اسم التطبيق ← سطر أحمر لوحده', c(A)?.ok===false, c(A));
  ok('وفحص الصلاحيات لسه شغّال', c('صلاحية write_orders')?.ok===true);

  console.log('\n'+(fails?'❌':'✅')+' '+(fails?fails+' فشل':'كله عدّى'));
  process.exit(fails?1:0);
})();

"use strict";
// All prices, demand weights, contract costs, and strategies are fictional game values.
const cap=(x,a,b)=>Math.max(a,Math.min(b,x)),rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),pick=a=>a[rnd(0,a.length-1)],sum=a=>a.reduce((i,j)=>i+j,0),C=n=>(n<0?"−":"")+"C "+Math.abs(Math.round(n)).toLocaleString("en-US"),pct=n=>Math.round(n*100)+"%";
const BRANDS=CATALOG;
const SKUS=BRANDS.flatMap((b,bi)=>b.v.map((v,vi)=>({bi,vi,cn:b.cn+"（"+v[0]+"）",name:v[1],retail:v[2],base:v[3],color:b.color}))).map((x,id)=>({...x,id}));
const BY_BRAND=BRANDS.map((_,bi)=>SKUS.filter(x=>x.bi===bi)),zeros=()=>SKUS.map(()=>0),brandZeros=()=>BRANDS.map(()=>0);
const TERMS=[
 {id:"flex",name:"Flexible",length:2,min:0,fee:25,ratio:.75,desc:"Short commitment; no weekly minimum."},
 {id:"steady",name:"Steady supply",length:3,min:6,fee:45,ratio:.67,desc:"Balanced cost and recurring order."},
 {id:"volume",name:"Volume contract",length:4,min:12,fee:70,ratio:.58,desc:"Lower unit cost; larger commitment."}
];
const PRICE_PLANS=[{id:"value",name:"Value",factor:.9,desc:"Lower fictional shelf price."},{id:"standard",name:"Standard",factor:1,desc:"Catalog base price."},{id:"premium",name:"Premium",factor:1.13,desc:"Higher margin; lower purchase likelihood."}];
const OUTREACH=[
 {id:"sign",name:"Restore the shop sign",desc:"Repair the neighborhood shop's worn lettering. Adds visibility in the simulation.",cost:55,boost:8,color:"#c18b59"},
 {id:"service",name:"Service training",desc:"Invest in welcoming, age-checked shop service.",cost:60,boost:10,trust:3,color:"#6f9f86"},
 {id:"hours",name:"Update hours board",desc:"Keep opening hours and store information clear.",cost:35,boost:5,color:"#87a2ad"},
 {id:"clean",name:"Refresh the storefront",desc:"Clean windows and tidy the walkway; earn goodwill.",cost:45,boost:6,trust:2,color:"#b1a07a"}
];
const EVENTS=[
 {name:"Quiet week",text:"Quieter streets across the district; lower overall activity.",factor:.87},
 {name:"Neighborhood gathering",text:"Foot traffic is higher than usual across the district.",factor:1.15},
 {name:"Rainy days",text:"Persistent rain reduces district footfall.",factor:.9},
 {name:"Unusual mix",text:"The fictional district's assortment preferences are shifting.",factor:1.02},
 {name:"Market shift",text:"Demand is shifting across catalog groups.",factor:1.07},
 {name:"Ordinary week",text:"Steady neighborhood activity is expected.",factor:1}
];
const CAPACITY=300, OVERHEAD=195, GOAL=9500, SHARE_GOAL=.28, WEEKS=12;
const termBy=id=>TERMS.find(t=>t.id===id),isActive=(shop,bi,week)=>!!shop.contracts[bi]&&shop.contracts[bi].expires>=week;
const shopStock=shop=>sum(shop.stock),shopWorth=shop=>shop.cash+sum(shop.book);
const quote=(shop,i,week)=>isActive(shop,SKUS[i].bi,week)?Math.max(2,Math.round(SKUS[i].retail*shop.contracts[SKUS[i].bi].ratio)):0;
const boostOf=s=>s.outreach.reduce((a,id)=>a+(OUTREACH.find(x=>x.id===id)?.boost||0),0);
const playerAppeal=s=>48+s.goodwill*.43+Math.min(12,activeBrands(s,s.week)*1.4)+boostOf(s);
const activeBrands=(shop,week)=>shop.contracts.filter((c,i)=>isActive(shop,i,week)).length;
const priceOf=(s,i)=>s.priceOverrides[i]??Math.max(2,Math.round(SKUS[i].retail*(PRICE_PLANS.find(p=>p.id===s.pricePlan)?.factor||1)));
const rivalPrice=(r,i)=>r.prices[i]||SKUS[i].retail;
function priceIndex(shop,s,isPlayer=false){
 let rows=SKUS.filter(x=>shop.stock[x.id]>0);
 if(!rows.length)rows=SKUS.filter(x=>isActive(shop,x.bi,s.week));
 if(!rows.length)return 1;
 return sum(rows.map(x=>(isPlayer?priceOf(s,x.id):rivalPrice(shop,x.id))/x.retail))/rows.length;
}
function shareRows(s){return [{name:"Longmen",share:s.share},...s.rivals.map(r=>({name:r.name,share:r.share}))]}
function contract(term,week,adjust=0){return {term:term.id,expires:week+term.length-1,ratio:cap(term.ratio+adjust,.48,.85),min:term.min,ordered:0}}
function makeRival(j){
 const data=[
  {name:"Jade Corner",cn:"翠角",style:"Value & turnover",strategy:"value",score:77,cash:3850,capacity:260,dealTarget:8,priceBase:.90,focus:[0,2,24,28],color:"#78b9a0"},
  {name:"North Gate",cn:"北门",style:"Wide assortment",strategy:"wide",score:80,cash:4550,capacity:300,dealTarget:12,priceBase:1.0,focus:[3,4,8,9],color:"#8da8c0"},
  {name:"Red Lantern",cn:"红灯",style:"Niche & margin",strategy:"premium",score:81,cash:4250,capacity:245,dealTarget:8,priceBase:1.14,focus:[1,7,22,33],color:"#cb9179"}
 ][j];
 return {...data,stock:zeros(),book:zeros(),prices:SKUS.map(x=>Math.round(x.retail*data.priceBase)),contracts:BRANDS.map(()=>null),lastSales:zeros(),lastRequests:zeros(),lastRevenue:0,lastProfit:0,lastOrderSpend:0,opSpend:0,last:"Opening orders planned.",share:.25,history:[],focus:data.focus.filter(b=>b<BRANDS.length),lastSold:0,lastStockouts:0};
}
function randomizeWeek(s,first=false){
 s.weekEvent=first?5:rnd(0,EVENTS.length-1);
 const ids=BRANDS.map((_,i)=>i),trend=first?[0,1,2,3,8,16,29,30].filter(i=>i<BRANDS.length):[];
 while(trend.length<9){const i=pick(ids);if(!trend.includes(i))trend.push(i)}
 s.trends=trend;
 const weights=SKUS.map(x=>x.base*(trend.includes(x.bi)?2.75:1)*(x.vi<2?1.2:1)*rnd(85,115)/100);
 const total=sum(weights),size=830*EVENTS[s.weekEvent].factor*(1+Math.min(s.week-1,18)*.012);
 s.means=weights.map(w=>w/total*size);s.noise=SKUS.map(()=>rnd(76,127)/100);
}
function marketMean(s,i){return s.means[i]||0}
function brandDemand(s,b){return sum(BY_BRAND[b].map(x=>marketMean(s,x.id)))}
function listing(shop,x,s){return shop.stock[x.id]>0||isActive(shop,x.bi,s.week)}
function weightedAppeal(s,shop,i,player=false){
 const x=SKUS[i],p=player?priceOf(s,i):rivalPrice(shop,i),score=player?playerAppeal(s):shop.score;
 let factor=cap(Math.pow(x.retail/Math.max(1,p),1.7),.55,1.75);
 let focus=player?1:shop.focus.includes(x.bi)?1.23:.97;
 return score*factor*focus;
}
function predictedRequests(s,i,shop=s,player=true,assume=true){
 const x=SKUS[i],actors=[s,...s.rivals],self=player?s:shop;
 if(!assume&&!listing(self,x,s))return 0;
 const weights=actors.map((a,j)=>a===self||listing(a,x,s)?weightedAppeal(s,a,i,j===0):0),wi=weights[actors.indexOf(self)],den=sum(weights);
 return den?marketMean(s,i)*wi/den:0;
}
function forecastRange(s,i){const m=predictedRequests(s,i);return [Math.max(0,Math.floor(m*.72)),Math.max(0,Math.ceil(m*1.32+.3))]}
function shortfallFor(shop,week){return shop.contracts.reduce((a,c,i)=>a+(isActive(shop,i,week)?Math.max(0,c.min-c.ordered)*5:0),0)}
function addInventory(shop,i,n,unit){const cost=n*unit;shop.stock[i]+=n;shop.book[i]+=cost;shop.cash-=cost;shop.contracts[SKUS[i].bi].ordered+=n;return cost}
function brandScore(s,r,b){
 const avg=sum(BY_BRAND[b].map(x=>x.retail))/BY_BRAND[b].length;
 const demand=brandDemand(s,b),focus=r.focus.includes(b)?1.29:1;
 const strategic=r.strategy==="value"?cap(32/avg,.7,1.5):r.strategy==="premium"?cap(avg/29,.7,1.5):1;
 return demand*focus*strategic*(.85+rnd(0,30)/100);
}
function prepareRivals(s){
 // Supplier deals are selected first so all shops face committed assortments.
 for(const r of s.rivals){
  r.lastOrderSpend=0;r.opSpend=0;
  const ranked=BRANDS.map((_,b)=>({b,score:brandScore(s,r,b)})).sort((a,b)=>b.score-a.score);
  const needed=Math.max(0,r.dealTarget-activeBrands(r,s.week));
  let added=0;
  for(const {b} of ranked){
   if(added>=needed||r.cash<420)break;if(isActive(r,b,s.week))continue;
   const t=r.strategy==="value"?TERMS[2]:r.strategy==="premium"?TERMS[0]:TERMS[1];
   if(r.cash<t.fee+200)break;r.cash-=t.fee;r.opSpend+=t.fee;r.contracts[b]=contract(t,s.week,rnd(-3,4)/100);added++;
  }
  r.focus=ranked.filter(o=>isActive(r,o.b,s.week)).slice(0,4).map(o=>o.b);
  // A different fictional price policy for each store; stock can persist after a deal expires.
  for(const x of SKUS){
   const unit=quote(r,x.id,s.week),held=r.stock[x.id]?r.book[x.id]/r.stock[x.id]:unit;
   let factor=r.priceBase+rnd(-4,4)/100;
   if(r.strategy==="premium"&&r.focus.includes(x.bi))factor+=.04;
   if(r.strategy==="value"&&r.stock[x.id]>7)factor-=.035;
   r.prices[x.id]=Math.max(2,Math.round(x.retail*factor),Math.ceil(held+1));
  }
  r.last=added?"Signed "+added+" supplier "+(added===1?"deal":"deals")+"; planning stock.":"Renewed the weekly inventory plan.";
 }
 // Each rival places real purchase orders against its capacity and available budget.
 for(const r of s.rivals){
  const wants=SKUS.filter(x=>isActive(r,x.bi,s.week)).map(x=>({i:x.id,w:predictedRequests(s,x.id,r,false),trend:s.trends.includes(x.bi)}));
  const factor=r.strategy==="value"?1.18:r.strategy==="wide"?1.12:.96;
  wants.sort((a,b)=>(b.w-r.stock[b.i])-(a.w-r.stock[a.i]));
  let count=shopStock(r);
  for(const x of wants){
   if(count>=r.capacity||r.cash<=OVERHEAD+80)break;
   const i=x.i,unit=quote(r,i,s.week),target=Math.max(1,Math.ceil(x.w*factor+(r.strategy==="wide"?.4:0)));
   const n=Math.max(0,Math.min(target-r.stock[i],r.capacity-count,Math.floor((r.cash-OVERHEAD-80)/unit)));
   if(n){r.lastOrderSpend+=addInventory(r,i,n,unit);count+=n}
  }
  // Minimum supplier obligations are honored when the shop can afford them.
  for(let b=0;b<BRANDS.length;b++){
   if(!isActive(r,b,s.week))continue;const c=r.contracts[b];
   let missing=Math.max(0,c.min-c.ordered);
   while(missing>0&&count<r.capacity){
    const choices=BY_BRAND[b].filter(x=>r.cash-OVERHEAD-80>=quote(r,x.id,s.week)).sort((a,b)=>predictedRequests(s,b.id,r,false)-r.stock[b.id]-(predictedRequests(s,a.id,r,false)-r.stock[a.id]));
    if(!choices.length)break;const i=choices[0].id;r.lastOrderSpend+=addInventory(r,i,1,quote(r,i,s.week));missing--;count++;
   }
  }
  r.last+=" "+shopStock(r)+" units on shelf.";
 }
}
function createState(){
 let stock=SKUS.map(x=>x.bi<3?(x.vi<2?7:x.vi<5?4:2):0);
 let s={version:4,week:1,cash:3000,stock,book:SKUS.map(x=>Math.round(x.retail*.67)*stock[x.id]),contracts:BRANDS.map((_,b)=>b<3?contract(TERMS[1],1):null),offerAdjust:brandZeros(),negotiated:BRANDS.map(()=>false),goodwill:50,share:.25,opSpend:0,orderSpend:0,outreach:[],pricePlan:"standard",priceOverrides:SKUS.map(()=>null),rivals:[0,1,2].map(makeRival),history:[],weekEvent:5,means:zeros(),noise:zeros(),pastSales:zeros(),trends:[],ticker:"Welcome to Longmen. Check the forecast, compare shops and plan your first week.",complete:false,marketUnmet:0};
 randomizeWeek(s,true);prepareRivals(s);return s
}
function weightedPick(weights){
 const total=sum(weights);if(total<=0)return -1;let z=Math.random()*total;
 for(let j=0;j<weights.length;j++){z-=weights[j];if(z<0)return j}return weights.length-1;
}
function sellOne(s,shop,i,isPlayer){
 if(shop.stock[i]<=0)return null;
 const cost=shop.stock[i]===1?shop.book[i]:Math.round(shop.book[i]/shop.stock[i]);
 shop.stock[i]--;shop.book[i]=Math.max(0,shop.book[i]-cost);
 return {revenue:isPlayer?priceOf(s,i):rivalPrice(shop,i),cost};
}
function runMarket(s){
 const actors=[s,...s.rivals],reports=actors.map(()=>({sold:0,revenue:0,cogs:0,miss:0,requests:0,sales:zeros(),requestedPer:zeros(),stockouts:0}));let market=0,totalSold=0,unmet=0;
 for(const x of SKUS){
  const i=x.id,n=Math.max(0,Math.round(marketMean(s,i)*s.noise[i]+rnd(-1,1)*.55));market+=n;
  const listed=actors.map(a=>listing(a,x,s));
  const weights=actors.map((a,j)=>listed[j]?weightedAppeal(s,a,i,j===0):0);
  for(let k=0;k<n;k++){
   let j=weightedPick(weights);
   if(j<0){unmet++;continue}
   reports[j].requests++;reports[j].requestedPer[i]++;
   if(actors[j].stock[i]<=0){reports[j].miss++;reports[j].stockouts++;if(Math.random()>.8){unmet++;continue}
    j=weightedPick(weights.map((w,idx)=>actors[idx].stock[i]>0?w:0));if(j<0){unmet++;continue}
   }
   const tx=sellOne(s,actors[j],i,j===0);if(!tx){unmet++;continue}let r=reports[j];r.sold++;r.sales[i]++;r.revenue+=tx.revenue;r.cogs+=tx.cost;totalSold++;
  }
 }
 const closingWeek=s.week,r=reports[0],pen=shortfallFor(s,s.week),profit=r.revenue-r.cogs-OVERHEAD-pen-s.opSpend;
 s.cash+=r.revenue-OVERHEAD-pen;s.share=totalSold?r.sold/totalSold:0;s.marketUnmet=unmet;
 const fulfilled=r.requests?Math.min(1,r.sold/r.requests):0;
 s.goodwill=cap(s.goodwill+Math.round(fulfilled*9-4)-(pen>0?2:0),0,100);s.pastSales=r.sales;
 const expired=s.contracts.map((c,i)=>c?.expires===closingWeek?BRANDS[i].name:null).filter(Boolean);
 const result={week:closingWeek,sold:r.sold,miss:r.miss,revenue:r.revenue,cogs:r.cogs,profit,pen,overhead:OVERHEAD,spend:s.opSpend,worth:shopWorth(s),share:s.share,market,totalSold,unmet,results:SKUS.map(x=>({i:x.id,n:r.sales[x.id],request:r.requestedPer[x.id]})),expired,ended:closingWeek===WEEKS,success:closingWeek===WEEKS&&shopWorth(s)>=GOAL&&s.share>=SHARE_GOAL,rivalResults:[]};
 for(let j=1;j<actors.length;j++){
  const a=actors[j],rp=reports[j],fine=shortfallFor(a,closingWeek),overhead=OVERHEAD+(a.strategy==="wide"?25:0);
  a.cash+=rp.revenue-overhead-fine;a.lastProfit=rp.revenue-rp.cogs-overhead-fine-a.opSpend;a.share=totalSold?rp.sold/totalSold:0;a.lastSold=rp.sold;a.lastStockouts=rp.stockouts;a.lastRevenue=rp.revenue;a.lastSales=rp.sales;a.lastRequests=rp.requestedPer;
  const q={week:closingWeek,sold:rp.sold,revenue:rp.revenue,profit:a.lastProfit,share:a.share,worth:shopWorth(a),miss:rp.miss};a.history.push(q);result.rivalResults.push({name:a.name,...q});
  a.score=cap(a.score+Math.round((rp.requests?Math.min(1,rp.sold/rp.requests):0)*5-2)+rnd(-1,1),52,114);
  // Shops adapt their price plan and available contract slots to recent performance.
  if(a.strategy==="value")a.priceBase=cap(a.priceBase+(a.lastProfit<0?.02:a.share<.22?-.015:0),.84,.99);
  if(a.strategy==="wide")a.priceBase=cap(a.priceBase+(a.lastProfit<0?.025:a.share<.22?-.015:0),.94,1.10);
  if(a.strategy==="premium")a.priceBase=cap(a.priceBase+(a.share<.18?-.025:a.lastProfit>350?.01:0),1.02,1.22);
 }
 s.history.push(result);if(result.ended)s.complete=true;
 s.week++;s.opSpend=0;s.orderSpend=0;s.outreach=[];s.negotiated=BRANDS.map(()=>false);s.offerAdjust=brandZeros();
 for(const a of actors){a.contracts.forEach((c,i)=>{if(c&&c.expires<s.week)a.contracts[i]=null;else if(c)c.ordered=0})}
 randomizeWeek(s);prepareRivals(s);return result
}

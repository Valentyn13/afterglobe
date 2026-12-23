const page=await figma.getNodeByIdAsync("5:8");await figma.setCurrentPageAsync(page);
if(page.children.some(c=>c.name.startsWith("Onboarding 1")))return {stopped:"onboarding already built"};
await Promise.all(["Regular","Semi Bold","Bold"].map(s=>figma.loadFontAsync({family:"Inter",style:s})));
const cse=await figma.getNodeByIdAsync("7:70");if(!cse)throw new Error("no components section");
const V={};for(const v of await figma.variables.getLocalVariablesAsync())V[v.name.split("/")[1]]=v;const S={};for(const s of await figma.getLocalTextStylesAsync())S[s.name]=s;
const P=(n,o=1)=>figma.variables.setBoundVariableForPaint({type:'SOLID',color:{r:0,g:0,b:0},opacity:o},'color',V[n]);
const W=(o=1)=>({type:'SOLID',color:{r:1,g:1,b:1},opacity:o});
const T=async(p,st,s,x,y,c="text-primary",w)=>{const t=figma.createText();t.fontName=S[st].fontName;t.characters=s;await t.setTextStyleIdAsync(S[st].id);t.fills=[P(c)];p.appendChild(t);t.name=s.slice(0,30);if(w){t.textAutoResize="HEIGHT";t.resize(w,t.height);}t.x=x;t.y=y;return t;};
const rect=(p,x,y,w,h,f,r=0,n="Shape")=>{const q=figma.createRectangle();q.name=n;q.resize(w,h);q.fills=f;q.cornerRadius=r;p.appendChild(q);q.x=x;q.y=y;return q;};
const IC={back:'<path d="m15 18-6-6 6-6"/>',tick:'<path d="M20 6 9 17l-5-5"/>',pin:'<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>'};
const icon=(p,k,x,y,s=20,c="#FFFFFF",w=2)=>{const i=figma.createNodeFromSvg(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">${IC[k]}</svg>`);i.name="Icon / "+k;p.appendChild(i);i.x=x;i.y=y;return i;};
const img=h=>({type:'IMAGE',imageHash:h,scaleMode:'FILL'});
const H={tram:"4ae955b5239ff280271641cb12bb91fcac572092",beach:"e895a387c46d7c2b72d9d51334dcf8e85bde9265",cove:"14c38451dd43ffb50522c5713003a108f33e841e",sunset:"4c194c24772cc81b8d5c5b05414bf9c133899bfc",bridge:"8f548cf5a2c6e35801c00868afffa88cd023d0fa",street:"28cf0e2f69ca00c583e18ed09dc56d7636ec5523",view:"22085e6917d22419c18fbbff3e4003e5b7128bf9",cafe:"05c3e5557d495d399a7360212f215bee84debd78",globe:"c90d1202df55d1fcc331d21a90c8ab3fc452906c"};
const bg={r:5/255,g:8/255,b:15/255};
const fade=(p,y,h,stops,n="Fade")=>rect(p,0,y,p.width,h,[{type:'GRADIENT_LINEAR',gradientTransform:[[0,1,0],[-1,0,1]],gradientStops:stops.map(([position,a])=>({position,color:{...bg,a}}))}],0,n);
// shared parts: answer row and answer photo
const mk=(n,w,h)=>{const c=figma.createComponent();c.name=n;c.resize(w,h);page.appendChild(c);return c;};
const tick=(p,on,x,y)=>{const k=figma.createFrame();k.name=on?"Tick":"Empty circle";k.resize(24,24);k.cornerRadius=12;k.fills=on?[P("text-primary")]:[{type:'SOLID',color:bg,opacity:.25}];if(!on){k.strokes=[W(.45)];k.strokeWeight=1.5;}p.appendChild(k);k.x=x;k.y=y;if(on)icon(k,"tick",4.5,4.5,15,"#05080F",3);return k;};
const setA=[],setB=[];
for(const on of [false,true]){
 let c=mk("State="+(on?"Selected":"Default"),345,56);c.cornerRadius=16;c.fills=[P(on?"surface-raised":"surface")];c.strokes=[P(on?"text-primary":"separator")];c.strokeWeight=on?2:1;
 let l=await T(c,"Body","Answer",18,17);l.componentPropertyReferences={characters:c.addComponentProperty("Label","TEXT","Answer")};tick(c,on,303,16);setA.push(c);
 c=mk("State="+(on?"Selected":"Default"),167,212);c.cornerRadius=18;c.clipsContent=true;c.fills=[P("surface")];rect(c,0,0,167,212,[img(H.cove)],0,"Photo");fade(c,92,120,[[0,0],[1,.88]]);
 l=await T(c,"Headline","Answer",14,178);l.componentPropertyReferences={characters:c.addComponentProperty("Label","TEXT","Answer")};
 if(on){const e=rect(c,0,0,167,212,[],18,"Selected edge");e.strokes=[P("text-primary")];e.strokeWeight=3;e.strokeAlign="INSIDE";}tick(c,on,131,12);setB.push(c);
}
let cy=Math.max(...cse.children.map(c=>c.y+c.height))+36;const sets=[];
for(const [cs,n,d] of [[setA,"Answer row","One answer in a list of choices. White means selected; amber stays for kept memories."],[setB,"Answer photo","One answer shown as a photo"]]){const s=figma.combineAsVariants(cs,page);s.name=n;s.description=d;s.layoutMode=n==="Answer row"?"VERTICAL":"HORIZONTAL";s.itemSpacing=16;s.fills=[];cse.appendChild(s);s.x=40;s.y=cy;cy+=s.height+36;sets.push(s.id);}
cse.resizeWithoutConstraints(500,cy+10);
const use=async(c,p,x,y,pr={},w,h)=>{const i=c.createInstance();p.appendChild(i);if(w)i.resize(w,h);i.x=x;i.y=y;const o={};for(const k in pr){const f=Object.keys(i.componentProperties).find(q=>q.startsWith(k+"#"));if(!f)throw new Error("no prop "+k);o[f]=pr[k];}if(Object.keys(o).length)i.setProperties(o);return i;};
const inst=async(id,...a)=>use(await figma.getNodeByIdAsync(id),...a);
const d=(c,s,a=1,y=0,r=0)=>({type:'DROP_SHADOW',color:{...c,a},offset:{x:0,y},radius:r,spread:s,visible:true,blendMode:'NORMAL'});
const glass=(p,x,y,w,h,r,n)=>{const g=figma.createFrame();g.name=n;g.resize(w,h);g.cornerRadius=r;g.fills=[{type:'SOLID',color:{r:.10,g:.13,b:.18},opacity:.62}];g.strokes=[W(.16)];g.strokeWeight=1;g.effects=[{type:'BACKGROUND_BLUR',blurType:'NORMAL',radius:28,visible:true}];p.appendChild(g);g.x=x;g.y=y;return g;};
const ids=[];
const phone=n=>{const f=figma.createFrame();f.name=n;f.resize(393,852);f.cornerRadius=55;f.clipsContent=true;f.fills=[P("background")];f.effects=[d({r:0,g:0,b:0},0,.28,30,60),d({r:.42,g:.43,b:.46},11),d({r:.05,g:.05,b:.06},9)];page.appendChild(f);f.x=6000+(ids.length%4)*500;f.y=3100+Math.floor(ids.length/4)*1000;ids.push(f.id);return f;};
const top=async(f,n)=>{const g=glass(f,16,66,44,44,22,"Back");icon(g,"back",11,12);rect(f,76,86,232,4,[W(.26)],2,"Progress track");rect(f,76,86,232*n/8,4,[P("text-primary")],2,"Progress "+n+" of 8");const t=await T(f,"Subhead strong","Skip",0,78);t.x=373-t.width;};
const end=async(f,n,label,id="7:49")=>{await inst(id,f,24,748,{Label:label},345,50);await top(f,n);await inst("7:33",f,0,0);await inst("7:45",f,0,818);};
const shade=[d({r:0,g:0,b:0},0,.9,1,5)];
const ask=async(f,y,title,body,w=345)=>{const t=await T(f,"Large title",title,24,y,"text-primary",w);const b=await T(f,"Body",body,24,y+t.height+8,"text-secondary",345);return b.y+b.height;};
const rows=async(f,y,list,sel)=>{for(let i=0;i<list.length;i++)await use(setA[i===sel?1:0],f,24,y+i*66,{Label:list[i]});return y+list.length*66-10;};
const pins=async(f,list)=>{for(const [n,x,y,c,s] of list){const i=await inst("7:57",f,x-s/2,y-s/2,{Count:c},s,s);i.cornerRadius=s/2;i.name=n+", only on phone";}};
// 1 idea
let f=phone("Onboarding 1. Every photo has a place");rect(f,0,0,393,700,[img(H.tram)],0,"Photo");fade(f,0,150,[[0,.72],[1,0]],"Top fade");fade(f,380,472,[[0,0],[.42,.94],[.6,1],[1,1]]);
{const g=glass(f,24,478,200,56,18,"Where and when");icon(g,"pin",15,18,20);const a=await T(g,"Subhead strong","Lisbon, Portugal",46,9);const b=await T(g,"Footnote","14 May 2025",46,29,"text-secondary");g.resize(46+Math.max(a.width,b.width)+18,56);}
await ask(f,560,"Every photo has a place","Your phone can save where you took it. Afterglobe takes you back there.",240);await end(f,1,"Continue");
// 2 question with photos
f=phone("Onboarding 2. Which place do you miss");{const y=await ask(f,130,"Which place do you miss most?","Pick the first one that comes to mind.")+22;const L=[["A beach",H.cove],["An old street",H.street],["A big view",H.view],["A small caf\u00e9",H.cafe]];for(let i=0;i<4;i++){const q=await use(setB[i===0?1:0],f,24+(i%2)*178,y+Math.floor(i/2)*223,{Label:L[i][0]});const p=q.findOne(k=>k.name==="Photo");if(!p)throw new Error("no photo layer");p.fills=[img(L[i][1])];}}await end(f,2,"Continue");
// 3 question, shows the photo they picked
f=phone("Onboarding 3. Who was with you");rect(f,0,0,393,330,[img(H.cove)],0,"The photo they picked");fade(f,0,150,[[0,.72],[1,0]],"Top fade");fade(f,170,162,[[0,0],[1,1]]);{const y=await ask(f,306,"Who was with you?","Think of that beach.");await rows(f,y+22,["My family","My partner","My friends","Just me"],0);}await end(f,3,"Continue");
// 4 idea
f=phone("Onboarding 4. Your photos already make a map");rect(f,0,-70,393,852,[img(H.globe)],0,"Earth");await pins(f,[["Iceland",112,271,"97",34],["Stockholm",235,319,"9",34],["Paris",168,397,"61",34],["Lviv",274,384,"214",48],["Barcelona",160,455,"43",34],["Lisbon",97,465,"126",42],["Rome",222,450,"88",38],["Crete",300,491,"52",34]]);
fade(f,470,382,[[0,0],[.22,.94],[1,1]]);await T(f,"Footnote strong","Example globe",24,528,"text-secondary");await ask(f,556,"Your photos already make a map","Keep using your normal camera. Afterglobe finds your photos and shows them where you took them.");await end(f,4,"Continue");
// 5 question with a reply
f=phone("Onboarding 5. When did you last look back");{const y=await ask(f,130,"When did you last look through your old photos?","Be honest, nobody else sees this.");const z=await rows(f,y+26,["This week","This month","Some time this year","I can\u2019t remember"],3);const g=figma.createFrame();g.name="Reply";g.resize(345,84);g.fills=[];f.appendChild(g);g.x=24;g.y=z+26;await T(g,"Title","They are still there",0,0);await T(g,"Body","You can bring them back, one place at a time.",0,34,"text-secondary",345);}await end(f,5,"Continue");
// 6 try keeping
f=phone("Onboarding 6. Which one would you keep");{const y=await ask(f,130,"Which one would you keep?","Choose the photo you would hate to lose.",280)+24;const L=[H.beach,H.sunset,H.cove,H.bridge];for(let i=0;i<4;i++){const q=await inst(i===1?"7:61":"7:59",f,24+(i%2)*176,y+Math.floor(i/2)*176,{},169,169);q.cornerRadius=14;const p=q.findOne(k=>k.name==="Photo");if(!p)throw new Error("no photo layer");p.fills=[img(L[i])];}}await end(f,6,"Keep this one","7:47");
// 7 payoff
f=phone("Onboarding 7. It lights up your globe");rect(f,0,-70,393,852,[img(H.globe)],0,"Earth");await pins(f,[["Iceland",112,271,"97",34],["Stockholm",235,319,"9",34],["Paris",168,397,"61",34],["Lviv",274,384,"214",48],["Rome",222,450,"88",38],["Crete",300,491,"52",34]]);
{const e=figma.createEllipse(),k={r:1,g:181/255,b:71/255};e.name="Glow";e.resize(230,230);e.fills=[{type:"GRADIENT_RADIAL",gradientTransform:[[1,0,0],[0,1,0]],gradientStops:[[0,.62],[.35,.34],[.7,.09],[1,0]].map(([position,a])=>({position,color:{...k,a}}))}];f.appendChild(e);e.x=101-115;e.y=450-115;}
{const i=await inst("7:53",f,73,414,{Count:"1"});i.name="Their first memory";const p=i.findOne(k=>k.name==="Photo");if(!p)throw new Error("no photo layer");p.fills=[img(H.sunset)];}
fade(f,490,362,[[0,0],[.2,.94],[1,1]]);{const t=await T(f,"Footnote strong","A beach, with my family",0,488);t.x=24;t.effects=shade;}
await ask(f,556,"It lights up your globe","Photos you keep are safe in your account, even if you lose your phone. The rest stay on your phone.");await end(f,7,"Continue");
// 8 question that sets the first older photos to offer
f=phone("Onboarding 8. Which older photos first");rect(f,0,520,393,852,[img(H.globe)],0,"Earth");fade(f,520,332,[[0,1],[.12,.15],[1,.55]]);{const y=await ask(f,130,"Which older photos should we add first?","Your globe starts with the last 2 weeks. You can add more at any time.");await rows(f,y+26,["This summer","Last year","Not now"],1);}await end(f,8,"Create account");
for(const i of ids.slice(0,4))await (await figma.getNodeByIdAsync(i)).screenshot({scale:.6});
return {createdNodeIds:ids,componentSetIds:sets};

const page=await figma.getNodeByIdAsync("5:8");await figma.setCurrentPageAsync(page);
await Promise.all(["Regular","Semi Bold","Bold"].map(s=>figma.loadFontAsync({family:"Inter",style:s})));
const V={};for(const v of await figma.variables.getLocalVariablesAsync())V[v.name.split("/")[1]]=v;const S={};for(const s of await figma.getLocalTextStylesAsync())S[s.name]=s;
const P=(n,o=1)=>figma.variables.setBoundVariableForPaint({type:'SOLID',color:{r:0,g:0,b:0},opacity:o},'color',V[n]);
const T=async(p,st,s,x,y,c="text-primary")=>{const t=figma.createText();t.fontName=S[st].fontName;t.characters=s;await t.setTextStyleIdAsync(S[st].id);t.fills=[P(c)];p.appendChild(t);t.name=s.slice(0,30);t.x=x;t.y=y;return t;};
const prop=(i,v)=>{const k=Object.keys(i.componentProperties).find(k=>k.startsWith("Label"));if(!k)throw new Error("no Label");i.setProperties({[k]:v});};
const parts=f=>{const q={title:f.children.find(c=>c.type==="TEXT"&&c.characters.startsWith("See your photos")),body:f.children.find(c=>c.type==="TEXT"&&c.characters.startsWith("Your photos and videos")),btn:f.children.find(c=>c.type==="INSTANCE"&&Math.round(c.height)===50)};for(const k in q)if(!q[k])throw new Error("missing "+k);return q;};
const w=await figma.getNodeByIdAsync("8:89");if(!w||w.type!=="FRAME")throw new Error("no first launch screen");parts(w);
// 5b photo access, copied from the first launch screen before that one changes
const a=w.clone();page.appendChild(a);a.name="5b. Photo access";a.x=1500;a.y=1000;
{const q=parts(a);a.children.filter(c=>c.name.endsWith(" photo")).forEach(c=>c.remove());q.title.characters="Put your photos on the globe";q.body.characters="Your phone will ask for access to your photos and videos. They stay on your phone. We upload only the ones you choose to keep.";q.title.y=538;q.body.y=628;}
// 5 welcome
w.name="5. Welcome";const q=parts(w);q.title.y=520;q.body.characters="Keep the ones you love and light up your globe.";q.body.y=608;prop(q.btn,"Get started");q.btn.y=688;
const l=(await figma.getNodeByIdAsync("7:51")).createInstance();w.appendChild(l);l.name="Log in";l.resize(345,50);l.x=24;l.y=748;prop(l,"Log in");
// 5c welcome without internet
const n=w.clone();page.appendChild(n);n.name="5c. Welcome, no internet";n.x=2000;n.y=1000;
for(const c of n.children.filter(c=>c.type==="INSTANCE"&&Math.round(c.height)===50))c.opacity=.45;
const g=figma.createFrame();g.name="No internet";g.resize(361,60);g.cornerRadius=22;g.fills=[P("surface",.88)];g.strokes=[{type:'SOLID',color:{r:1,g:1,b:1},opacity:.16}];g.strokeWeight=1;g.effects=[{type:'BACKGROUND_BLUR',blurType:'NORMAL',radius:28,visible:true}];n.appendChild(g);g.x=16;g.y=66;
const i=figma.createNodeFromSvg('<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/></svg>');i.name="Icon / wifi off";g.appendChild(i);i.x=18;i.y=20;
await T(g,"Subhead strong","No internet",52,10);await T(g,"Footnote","Connect to create an account or log in.",52,31,"text-secondary");
for(const f of [w,a,n])await f.screenshot({scale:.65});
return {createdNodeIds:[a.id,n.id],mutatedNodeIds:[w.id]};
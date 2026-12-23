const page=await figma.getNodeByIdAsync("5:8");await figma.setCurrentPageAsync(page);
await Promise.all(["Regular","Semi Bold","Bold"].map(s=>figma.loadFontAsync({family:"Inter",style:s})));
const V={};for(const v of await figma.variables.getLocalVariablesAsync())V[v.name.split("/")[1]]=v;const S={};for(const s of await figma.getLocalTextStylesAsync())S[s.name]=s;
const P=(n,o=1)=>figma.variables.setBoundVariableForPaint({type:'SOLID',color:{r:0,g:0,b:0},opacity:o},'color',V[n]);
const T=async(p,st,s,x,y,c="text-primary",w)=>{const t=figma.createText();t.fontName=S[st].fontName;t.characters=s;await t.setTextStyleIdAsync(S[st].id);t.fills=[P(c)];p.appendChild(t);t.name=s.slice(0,30);if(w){t.textAutoResize="HEIGHT";t.resize(w,t.height);}t.x=x;t.y=y;return t;};
const inst=async(id,p,x,y,pr={},w,h)=>{const i=(await figma.getNodeByIdAsync(id)).createInstance();p.appendChild(i);if(w)i.resize(w,h||i.height);i.x=x;i.y=y;const o={};for(const k in pr){const f=Object.keys(i.componentProperties).find(q=>q.startsWith(k+"#"));if(!f)throw new Error("no prop "+k);o[f]=pr[k];}if(Object.keys(o).length)i.setProperties(o);return i;};
const img=h=>({type:'IMAGE',imageHash:h,scaleMode:'FILL'});
const rect=(p,x,y,w,h,f,r=0,n="Photo")=>{const q=figma.createRectangle();q.name=n;q.resize(w,h);q.fills=f;q.cornerRadius=r;p.appendChild(q);q.x=x;q.y=y;return q;};
const svg=(p,b,x,y,s=20,c="#FFFFFF",n="Icon")=>{const i=figma.createNodeFromSvg(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">${b}</svg>`);i.name=n;p.appendChild(i);i.x=x;i.y=y;return i;};
const d=(c,s,a=1,y=0,r=0)=>({type:'DROP_SHADOW',color:{...c,a},offset:{x:0,y},radius:r,spread:s,visible:true,blendMode:'NORMAL'});
const ids=[];const phone=(n,c,r)=>{const f=figma.createFrame();f.name=n;f.resize(393,852);f.cornerRadius=55;f.clipsContent=true;f.fills=[P("background")];f.effects=[d({r:0,g:0,b:0},0,.28,30,60),d({r:.42,g:.43,b:.46},11),d({r:.05,g:.05,b:.06},9)];page.appendChild(f);f.x=6000+c*500;f.y=100+r*1000;ids.push(f.id);return f;};
const end=async(f,tab)=>{const TB={New:"15:395",Memories:"15:424",Profile:"15:453"};if(tab)await inst(TB[tab],f,16,764);await inst("7:33",f,0,0);await inst("7:45",f,0,818);};
const box=(f,x,y,w,h,r,n,fill="surface")=>{const b=figma.createFrame();b.name=n;b.resize(w,h);b.cornerRadius=r;b.fills=[P(fill)];f.appendChild(b);b.x=x;b.y=y;return b;};
const more=async(f,x,y,w,h,s)=>{const o=rect(f,x,y,w,h,[{type:'SOLID',color:{r:0,g:0,b:0},opacity:.5}],12,"More shade");const t=await T(f,"Title",s,0,0);t.x=x+w/2-t.width/2;t.y=y+h/2-14;};
const ROW={L:"15:503",I:"15:509",On:"15:513",Off:"15:517"};
const group=async(f,y,head,rows,foot)=>{if(head){await T(f,"Footnote strong",head,32,y,"text-secondary");y+=25;}const b=box(f,16,y,361,rows.length*50,16,head||"Group");for(let i=0;i<rows.length;i++){const [ty,l,v,c]=rows[i];const pr={Label:l};if(ty==="L"||ty==="I")pr.Value=v||" ";const r=await inst(ROW[ty],b,0,i*50,pr);r.name=l;if(c){const t=r.findOne(n=>n.type==="TEXT"&&n.characters===l);if(t)t.fills=[P(c)];}if(i)rect(b,16,i*50,345,1,[P("separator")],0,"Line");}y+=rows.length*50;if(foot){const t=await T(f,"Footnote",foot,32,y+8,"text-secondary",329);y+=8+t.height;}return y+22;};
const nav=async(f,s)=>{const g=box(f,16,66,44,44,22,"Back","surface-raised");svg(g,'<path d="m15 18-6-6 6-6"/>',11,12,20,"#FFFFFF","Icon / back");const t=await T(f,"Headline",s,0,77);t.x=196.5-t.width/2;};
const H={eve:"28cf0e2f69ca00c583e18ed09dc56d7636ec5523",opera:"9c6c82ff81e5675e4d421faf6b522d0f41d0c2d5",tram:"851fe7a1d4cfbe5527bb50e97e2010ec14ba858a",dusk:"d7d6c37846df390a65c5ef821d5c98e62c3f36cb",aerial:"22085e6917d22419c18fbbff3e4003e5b7128bf9",street:"1b22e0d4caf30a90eb9b3403a41417e1a5925b17",sun:"8473436a803d73ad015cadc7e700e115fe0cea8f",bridge:"8f548cf5a2c6e35801c00868afffa88cd023d0fa",me:"4c194c24772cc81b8d5c5b05414bf9c133899bfc"};
// 11 New
let f=phone("11. New tab",0,1);await T(f,"Large title","New",16,66);await T(f,"Subhead","20 photos and videos since your last visit",16,106,"text-secondary");
const gh=async(y,a,b)=>{await T(f,"Title",a,16,y);await T(f,"Footnote",b,16,y+27,"text-secondary");const k=await inst("7:49",f,287,y,{Label:"Choose"},90,44);k.cornerRadius=22;};
await gh(150,"Lviv","14 from today");rect(f,16,206,240,238,[img(H.eve)],12);rect(f,260,206,117,117,[img(H.opera)],12);rect(f,260,327,117,117,[img(H.tram)],12);await more(f,260,327,117,117,"+11");
await gh(470,"Rome","6 from yesterday");rect(f,16,526,117.600,117,[img(H.dusk)],12);rect(f,137.700,526,117.600,117,[img(H.aerial)],12);rect(f,259.400,526,117.600,117,[img(H.street)],12);await more(f,259.400,526,117.600,117,"+3");
{const b=box(f,16,667,361,64,16,"Photos without a location");svg(b,'<path d="M12.75 7.09a3 3 0 0 1 2.16 2.16"/><path d="M17.072 17.072c-1.634 2.17-3.527 3.912-4.471 4.727a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 1.432-4.568"/><path d="m2 2 20 20"/><path d="M8.475 2.818A8 8 0 0 1 20 10c0 1.183-.31 2.377-.81 3.533"/><path d="M9.13 9.13a3 3 0 0 0 3.74 3.74"/>',16,22,20,"#AEB6C4","Icon / no location");await T(b,"Subhead strong","6 photos have no location",50,12);await T(b,"Footnote","Place them on the map",50,33,"text-secondary");svg(b,'<path d="m9 18 6-6-6-6"/>',330,23,17,"#7E8798","Icon / open");}
await end(f,"New");
// 12 Memories
f=phone("12. Memories tab",1,1);await T(f,"Large title","Memories",16,66);await T(f,"Subhead","25 kept in 3 places",16,106,"text-secondary");
{const b=box(f,16,138,361,36,18,"View by","surface-raised");const a=box(b,2,2,178.500,32,16,"Places, selected");a.fills=[{type:'SOLID',color:{r:.36,g:.39,b:.45}}];let t=await T(a,"Footnote strong","Places",0,7);t.x=89.250-t.width/2;t=await T(b,"Footnote strong","Dates",0,9,"text-secondary");t.x=270.750-t.width/2;}
const C=[["Lviv","12 kept, September 2026",H.sun],["Lisbon","8 kept, May to June 2025",H.bridge],["Rome","5 kept, April 2024",H.dusk]];
for(let i=0;i<3;i++){const [n,s,h]=C[i];const b=box(f,16,190+i*188,361,178,16,n+" memories");b.clipsContent=true;rect(b,0,0,361,178,[img(h)],0,"Cover photo");rect(b,0,68,361,110,[{type:'GRADIENT_LINEAR',gradientTransform:[[0,1,0],[-1,0,1]],gradientStops:[{position:0,color:{r:.02,g:.03,b:.06,a:0}},{position:1,color:{r:.02,g:.03,b:.06,a:.88}}]}],0,"Shade");await T(b,"Title",n,16,118);await T(b,"Footnote",s,16,146);}
await end(f,"Memories");
// 13 Profile
f=phone("13. Profile tab",2,1);await T(f,"Large title","Profile",16,66);
rect(f,16,124,68,68,[img(H.me)],34,"Profile photo");await T(f,"Title","Olena Marchenko",100,132);await T(f,"Subhead","olena@example.com",100,161,"text-secondary");
{const b=box(f,16,216,361,134,16,"Kept memories used");await T(b,"Headline","Kept memories",16,14);for(const [i,n,u,m] of [[0,"Photos",22,500],[1,"Videos",3,50]]){const y=46+i*42;await T(b,"Subhead",n,16,y);const t=await T(b,"Subhead",u+" of "+m,0,y,"text-secondary");t.x=345-t.width;rect(b,16,y+25,329,4,[P("separator")],2,"Track");rect(b,16,y+25,Math.max(6,329*u/m),4,[P("kept")],2,"Used");}}
let y=await group(f,374,null,[["L","Settings"],["L","Hidden areas","1"],["L","See your globe on a computer"]]);await group(f,y,null,[["L","Help and support"],["L","Invite a friend"]].slice(0,1));
await end(f,"Profile");
// 14 Settings
f=phone("14. Settings",0,2);await nav(f,"Settings");
y=await group(f,130,null,[["L","Account","olena@example.com"]]);y=await group(f,y,"Globe",[["On","Show phone photos"],["L","Hidden areas","1"],["L","Photo access","All photos"]]);y=await group(f,y,"Uploads",[["Off","Use mobile data"],["I","Video quality","1080p"]],"Uploads use Wi-Fi only. Your original videos stay on your phone.");const yS=await group(f,y,"About",[["L","Help and support"],["L","Privacy and terms"]]);
await end(f,"Profile");
// 14b Account + 14c
const acc=async(n,c)=>{const f=phone(n,c,2);await nav(f,"Account");let y=await group(f,130,null,[["L","Name","Olena Marchenko"],["L","Email","olena@example.com"],["L","Password","Change"],["I","Sign in with Apple","Connected"]]);y=await group(f,y,null,[["I","Log out"]]);await group(f,y,null,[["I","Delete account","","danger"]],"This removes your 25 kept memories from our servers. Photos on your phone are not touched.");return f;};
f=await acc("14b. Account",1);await end(f,"Profile");
f=await acc("14c. Delete account",2);await inst("15:453",f,16,764);rect(f,0,0,393,852,[{type:'SOLID',color:{r:0,g:0,b:0},opacity:.58}],0,"Dim");
{const b=box(f,8,536,377,308,40,"Confirm sheet");await T(b,"Title","Delete your account?",24,26);const t=await T(b,"Body","This removes your 25 kept memories from our servers and can\u2019t be undone. 3 of them are no longer on your phone, so these are the only copies.",24,60,"text-secondary",329);let k=await inst("7:51",b,24,60+t.height+20,{Label:"Delete account"},329,48);const q=k.findOne(n=>n.type==="TEXT");if(q)q.fills=[P("danger")];k=await inst("7:51",b,24,60+t.height+76,{Label:"Cancel"},329,40);k.fills=[];b.resize(377,60+t.height+76+40+34);b.y=844-b.height;}
await end(f);
for(const i of ids.slice(0,5))await (await figma.getNodeByIdAsync(i)).screenshot({scale:.65});
return {createdNodeIds:ids,settingsBottom:yS};
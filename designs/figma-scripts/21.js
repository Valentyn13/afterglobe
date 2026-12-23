const page=await figma.getNodeByIdAsync("5:8");await figma.setCurrentPageAsync(page);
await Promise.all(["Regular","Semi Bold","Bold"].map(s=>figma.loadFontAsync({family:"Inter",style:s})));
const S={};for(const s of await figma.getLocalTextStylesAsync())S[s.name]=s;const tb=await figma.getNodeByIdAsync("15:366");
const fr=[];for(const i of ["8:8","13:478","13:201","13:293","13:387"]){const f=await figma.getNodeByIdAsync(i);if(!f||f.children.some(c=>c.name==="Tab bar"))return {stopped:i};fr.push(f);}
const get=(f,n)=>f.children.find(c=>c.name===n);
for(let i=0;i<5;i++){const f=fr[i];const pb=get(f,"Profile button");if(pb)pb.remove();const u=get(f,"Unplaced photos button"),uc=get(f,"Unplaced count");if(u)u.x=333;if(uc)uc.x=363;
 const s=get(f,"Sheet");if(!s)return {error:"no sheet",id:f.id};const g=s.children.find(c=>c.name==="Grabber");if(g)g.remove();
 if(i<2){const ph=s.children.filter(c=>c.type==="RECTANGLE");ph.slice(1).forEach(c=>c.remove());ph[0].resize(52,52);ph[0].x=14;ph[0].y=14;const a=s.children.find(c=>c.type==="TEXT"&&c.characters==="New in Lviv"),b=s.children.find(c=>c.type==="TEXT"&&c.characters.startsWith("14 photos")),k=s.children.find(c=>c.type==="INSTANCE");if(!a||!b||!k)return {error:"card parts",id:f.id};
  await a.setTextStyleIdAsync(S["Headline"].id);await b.setTextStyleIdAsync(S["Footnote"].id);a.x=b.x=78;a.y=18;b.y=42;b.characters="14 from today";s.resize(361,80);s.cornerRadius=28;s.x=16;s.y=674;k.x=361-94-14;k.y=18;for(const n of ["Show phone photos","Year filter"]){const q=get(f,n);if(q)q.y=618;}}
 else{const off=14;const kids=[...s.children];kids.forEach(c=>{c.y-=off-4;});const k=s.children.find(c=>c.type==="INSTANCE");kids.forEach(c=>{if(c.type==="INSTANCE")c.resize(321,50);if(c.type==="TEXT"&&c.width>321){c.resize(321,c.height);c.textAutoResize="HEIGHT";}});const bt=kids.filter(c=>c.type==="TEXT").sort((p,q)=>q.y-p.y)[0];k.y=bt.y+bt.height+18;s.resize(361,k.y+50+20);s.x=16;s.cornerRadius=32;s.y=754-s.height;}
 if(i===3)for(const n of ["Show phone photos","Year filter"]){const q=get(f,n);if(q)q.remove();}
 const t=tb.createInstance();t.name="Tab bar";f.insertChild(f.children.indexOf(get(f,"Status bar")),t);t.x=16;t.y=764;if(i>1){const b=t.findOne(n=>n.name==="New count");if(b)b.visible=false;}}
for(const f of fr)await f.screenshot({scale:.6});
return {mutatedNodeIds:fr.map(f=>f.id)};
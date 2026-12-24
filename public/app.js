"use strict";
const el=id=>document.getElementById(id);
function element(tag,text,cls){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;}
function stored(key){try{const v=JSON.parse(localStorage.getItem("fathom.v1."+key));return Array.isArray(v)?v:[];}catch{return [];}}
function save(key,value){try{localStorage.setItem("fathom.v1."+key,JSON.stringify(value));return true;}catch{return false;}}
const notes=stored("notes").filter(n=>typeof n?.title==="string"&&typeof n?.body==="string");
let recent=stored("recent").filter(r=>typeof r?.query==="string"&&["local","web","auto"].includes(r.mode));
let mode="local",request=0,webReady=false;
function library(){
  el("library").replaceChildren();
  for(const n of [...FathomSearch.examples,...notes]){
    const li=element("li",n.title);
    if(notes.includes(n)){
      const remove=element("button","Remove");remove.setAttribute("aria-label","Remove "+n.title);
      remove.onclick=()=>{if(!confirm("Remove "+n.title+" from this device?"))return;notes.splice(notes.indexOf(n),1);const saved=save("notes",notes);library();setMode(mode);el("status").textContent=saved?"Source removed.":"Removed for this session only.";};li.append(remove);
    }
    el("library").append(li);
  }
}
function historyList(){
  el("history").replaceChildren();
  if(!recent.length)el("history").append(element("p","Your searches will appear here."));
  for(const item of recent){const b=element("button",item.query);b.onclick=()=>{setMode(item.mode);el("question").value=item.query;el("search").requestSubmit();};el("history").append(b);}
}
function setMode(next){
  el("audit").hidden=true;save("mode",[next]);mode=next;request++;el("results").replaceChildren();el("status").textContent="";
  for(const m of ["local","web","auto"])el(m).setAttribute("aria-pressed",String(mode===m));
  el("heading").textContent=mode==="local"?"Search your notes.":"Search the web.";
  el("hint").textContent=mode==="local"?"Find the passages behind an answer, right on this device.":webReady?"Retrieve live sources and inspect the evidence.":"Start the server with a Tavily key in .env to enable live search.";
  if(mode==="auto"){
    el("heading").textContent="Research across sources.";
    el("hint").textContent="Checks your notes first. Missing questions go to live web search when configured. Notes stay here.";
  }
  el("suggestions").replaceChildren();
  if(mode==="local")for(const q of ["What is BM25?","How do database indexes work?"]){const b=element("button",q);b.onclick=()=>{el("question").value=q;el("search").requestSubmit();};el("suggestions").append(b);}
}
function show(query,sources,answer){
  const dest=el("results");dest.replaceChildren();
  if(!sources.length){el("status").textContent="No matching passages. Try a term from your source or add a new note.";return;}
  if(answer){
    const para=element("p","","answer");
    for(const part of answer.split(/(\[\d+\])/)){
      if(/^\[\d+\]$/.test(part)){
        const link=element("a",part);
        link.href="#source-"+part.slice(1,-1);para.append(link);
      }else para.append(document.createTextNode(part));
    }
    dest.append(element("h2","Cited answer"),para);
  }
  dest.append(element("h2","Evidence"));
  sources.forEach((s,i)=>{
    const card=element("article","");card.id="source-"+(i+1);card.append(element("div",s.paragraph?"PASSAGE "+s.paragraph:"WEB SOURCE","meta"));
    const title=element("h3","["+ (i+1) +"] "+s.title);
    if(s.url){const link=element("a",title.textContent);link.href=s.url;link.target="_blank";link.rel="noopener noreferrer";title.replaceChildren(link);}
    card.append(title,element("p",s.passage));dest.append(card);
  });
  const exp=element("button","Export research notes");exp.onclick=()=>{
    const md=["# "+query,answer,...sources.map((s,i)=>"## ["+(i+1)+"] "+s.title+"\n\n"+s.passage+"\n\n"+(s.url||"Notebook passage "+s.paragraph))].filter(Boolean).join("\n\n");
    const url=URL.createObjectURL(new Blob([md],{type:"text/markdown;charset=utf-8"}));const a=element("a","");a.href=url;a.download="fathom-research.md";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  };dest.append(exp);
}
el("search").onsubmit=async e=>{
  e.preventDefault();const query=el("question").value.trim();if(!query)return;
  el("audit").hidden=true;const id=++request;el("results").replaceChildren();el("status").textContent="Searching…";
  try{
    let sources,answer="",notice="";
    let data={sources:[],answer:"",trace:[],gaps:[query]};
    if(mode!=="web"){
      data=await FathomAgent.run(query,{retrieve:q=>FathomSearch.rank(q,[...FathomSearch.examples,...notes])});
    }
    if(mode==="web"||(mode==="auto"&&data.gaps?.length&&webReady)){
      if(!webReady)throw Error("Live search needs the running server and a Tavily key. Notebook search is available now.");
      const r=await fetch("/api/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:data.gaps.join("; ")})});
      const remote=await r.json();if(!r.ok)throw Error(remote.error||"Search failed.");
      data.answer=[data.answer,remote.answer.replace(/\[(\d+)\]/g,(_,n)=>"["+(Number(n)+data.sources.length)+"]")].filter(Boolean).join("\n");
      data.sources.push(...remote.sources);data.trace.push(...remote.trace);data.notice=remote.notice;
    }
    ({sources,answer,notice}=data);
    if(id!==request)return;
    recent=[{mode,query},...recent.filter(r=>r.mode!==mode||r.query!==query)].slice(0,12);save("recent",recent);historyList();
    el("status").textContent=notice||sources.length+" matching passage"+(sources.length===1?"":"s");
    el("trace").textContent=data.trace.map(item=>JSON.stringify(item)).join("\n");
    el("audit").hidden=false;
    show(query,sources,answer);
    if(!sources.length)el("status").textContent=notice||answer||"No supported answer.";
  }catch(err){if(id===request)el("status").textContent=err.message;}
};
el("add").onsubmit=e=>{
  e.preventDefault();const title=el("title").value.trim(),body=el("body").value.trim();if(!title||!body)return;
  notes.push({title,body});const saved=save("notes",notes);el("add").reset();library();setMode("local");el("status").textContent=saved?"Source saved. Search for a term from your notes.":"Source added for this session. Browser storage is unavailable.";
};
el("local").onclick=()=>setMode("local");el("web").onclick=()=>setMode("web");el("auto").onclick=()=>setMode("auto");library();historyList();setMode(stored("mode")[0]==="web"?"web":"local");
if(location.protocol!=="file:")fetch("/api/status").then(r=>r.json()).then(s=>{webReady=s.web;if(mode==="web")setMode("web");}).catch(()=>{});

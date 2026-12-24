"use strict";
const FathomAgent = (() => {
  const skip = new Set("how what were was why for with from that this and are the about compare describe explain does between current latest today recent".split(" "));
  const words = s => [...new Set((s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])
    .filter(w=>w.length>1&&!skip.has(w)).map(w=>w.replace(/(?:ation|ing|ed|es|s)$/,"").slice(0,6)))];
  function plan(query) {
    if (/^(hello|hi|thanks|thank you)[!. ]*$/i.test(query)) return [];
    return query.replace(/^compare /i,"").split(/\s+(?:and|versus|vs\.?|also)\s+|[;?\n]+/i)
      .map(q=>q.trim()).filter(Boolean).slice(0,4);
  }
  const fresh = query=>/\b(latest|today|current|recent|this week)\b/i.test(query);
  function rewrite(q,round) {
    const key=q.replace(/\b(?:how|what|why|does|do|are|is|please|explain)\b/ig," ").replace(/\s+/g," ").trim();
    return [q,key+" "+(fresh(q)?"news "+new Date().getFullYear():"definition documentation"),key+" research evidence examples"][round];
  }
  function grade(q,s) {
    const terms=words(q), body=words(s.title+" "+s.passage);
    if(fresh(q)){
      const age=Date.now()-Date.parse(s.date);
      if(!Number.isFinite(age)||age<0||age> (/\btoday\b/i.test(q)?1:30)*86400000)return 0;
    }
    return terms.filter(t=>body.includes(t)).length/Math.max(1,terms.length);
  }
  function allowed(url,domains) {
    try{
      const u=new URL(url);
      return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&
        (!domains.length||domains.some(d=>u.hostname===d||u.hostname.endsWith("."+d)));
    }catch{return false}
  }
  function validate(answer,sources) {
    const claims=answer.split(/\n+|(?<=[.!?])\s+(?!\[)/).filter(Boolean);
    return claims.length>0&&claims.every(line=>{
      const refs=[...line.matchAll(/\[(\d+)\]/g)].map(m=>sources[Number(m[1])-1]);
      if(!refs.length||refs.some(s=>!s))return false;
      const claim=words(line.replace(/\[\d+\]/g,""));
      const evidence=words(refs.map(s=>s.passage).join(" "));
      return claim.length&&claim.every(w=>evidence.includes(w));
    });
  }
  async function run(query,{retrieve,rounds=3,domains=[],generate,source="notebook"}) {
    const tasks=plan(query),trace=[{step:"plan",tasks,source}],sources=[],gaps=[];
    if(!tasks.length)return {trace,sources,answer:"Ask a research question to start.",notice:"No retrieval needed."};
    const limit=Math.max(1,Math.min(3,parseInt(rounds)||3));
    let calls=0;
    for(const task of tasks){
      let covered=false;
      for(let round=0;round<limit&&!covered&&calls<8;round++){
        const q=rewrite(task,round);
        trace.push({step:round?"rewrite":"route",query:q,round:round+1,source});
        calls++;
        let results;
        try{results=await retrieve(q,task)}
        catch(e){trace.push({step:"error",reason:e.message});break}
        const ranked=results.slice(0,8).filter(s=>s.passage&&(!s.url||allowed(s.url,domains)))
          .map(s=>({...s,grade:grade(task,s)})).sort((a,b)=>b.grade-a.grade);
        trace.push({step:"grade",received:results.length,scores:ranked.map(s=>[s.title,s.grade])});
        for(const item of ranked.filter(s=>s.grade>=.5).slice(0,2)){
          covered=true;
          if(!sources.some(s=>item.url?s.url===item.url:s.passage===item.passage)){
            sources.push({...item,passage:item.passage.slice(0,1200)});
          }
        }
      }
      if(!covered)gaps.push(task);
    }
    let answer=sources.map((s,i)=>s.passage.split(/(?<=[.!?])\s/)[0]+" ["+(i+1)+"]").join("\n");
    const notices=gaps.length?["Insufficient evidence for "+gaps.join(" · ")]:[];
    if(generate&&sources.length){
      trace.push({step:"synthesize",count:sources.length});
      try{
        const draft=await generate(sources);
        if(validate(draft,sources))answer=draft;
        else notices.push("Draft failed citation checks. Showing extracts.");
      }catch{notices.push("Answer generation failed. Showing extracts.")}
    }
    trace.push({step:"validate",calls,gaps,accepted:sources.length});
    return {sources,answer,notice:notices.join(" "),trace,gaps};
  }
  return {run,plan,grade,validate,allowed,fresh};
})();
if(typeof module!=="undefined")module.exports=FathomAgent;

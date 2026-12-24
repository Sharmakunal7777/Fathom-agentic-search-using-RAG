import test from "node:test";
import assert from "node:assert/strict";
import search from "../public/retrieval.js";
import {createServer} from "../server.mjs";

test("retrieves traceable passages from samples and added notes",()=>{
  assert.match(search.rank("BM25",search.examples)[0].title,/BM25/);
  const custom={title:"Workshop",body:"Morning session.\n\nCalibrate the spectrometer first."};
  assert.equal(search.rank("spectrometer",[custom])[0].paragraph,2);
  assert.deepEqual(search.rank("penguins",search.examples),[]);
});
async function start(t,env={},fetcher){
  const server=createServer(env,fetcher);await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));return "http://127.0.0.1:"+server.address().port;
}
const ask=(base,query)=>fetch(base+"/api/search",{method:"POST",body:JSON.stringify({query})});
test("serves the app and explains missing keys",async t=>{
  const base=await start(t);assert.match(await (await fetch(base)).text(),/Search your notes/);
  assert.equal((await ask(base,"BM25")).status,503);
  assert.equal((await fetch(base+"/.env")).status,404);
});
test("retrieves web evidence and requests cited synthesis",async t=>{
  const base=await start(t,{TAVILY_API_KEY:"test",OPENAI_API_KEY:"test"},async(url,options)=>{
    if(url.includes("tavily"))return Response.json({results:[{title:"Paper",url:"https://example.org",content:"An observation."}]});
    assert.match(options.body,/An observation/);
    return Response.json({choices:[{message:{content:"An observation [1]."}}]});
  });
  assert.equal((await ask(base,"   ")).status,400);
  const result=await (await ask(base,"What was observed?")).json();
  assert.equal(result.sources.length,1);assert.match(result.answer,/\[1\]/);
});
test("keeps evidence when synthesis fails",async t=>{
  const base=await start(t,{TAVILY_API_KEY:"test",OPENAI_API_KEY:"test"},async url=>url.includes("tavily")?Response.json({results:[{title:"A",url:"https://example.org",content:"Test evidence"}]}):new Response("",{status:429}));
  const data=await (await ask(base,"test")).json();assert.equal(data.sources.length,1);assert.match(data.notice,/generation failed/);
});

import agent from "../public/agent.js";
test("plans multiple parts, retries weak results, and records decisions",async()=>{
  const queries=[];
  const data=await agent.run("BM25 and indexes",{retrieve:q=>{
    queries.push(q);
    return queries.length===1?[]:search.rank(q,search.examples);
  }});
  assert.equal(queries.length,3);
  assert.notEqual(queries[0],queries[1]);
  assert.equal(data.gaps.length,0);
  assert.ok(data.trace.some(e=>e.step==="rewrite"));
  assert.match(data.answer,/\[2\]/);
});
test("limits retries, disallows impostor hosts and stale material",async()=>{
  assert.equal(agent.allowed("https://notexample.com",["example.com"]),false);
  assert.equal(agent.allowed("https://www.example.com/page",["example.com"]),true);
  let calls=0;
  const result=await agent.run("latest markets",{rounds:100,retrieve:()=>{
    calls++;return [{title:"markets",passage:"Markets",date:"2020-01-01"}];
  }});
  assert.equal(calls,3);assert.equal(result.sources.length,0);
  assert.equal(result.gaps.length,1);
});
test("no search for greeting and invalid citations fall back to excerpts",async()=>{
  const no=await agent.run("hello",{retrieve:()=>assert.fail()});
  assert.equal(no.trace.length,1);
  const data=await agent.run("BM25",{retrieve:q=>search.rank(q,search.examples),generate:async()=>"Invented result [99]."});
  assert.doesNotMatch(data.answer,/Invented/);
  assert.match(data.notice,/failed citation/);
});

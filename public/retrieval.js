"use strict";
const FathomSearch = (() => {
  const examples = [
    ["Retrieval-augmented generation", "Retrieval-augmented generation (RAG) finds passages relevant to a question and supplies them as evidence to a language model. Citations connect the answer to those passages so a reader can check the claims.\n\nChunking breaks a document into passages. Short chunks improve precision, while longer chunks preserve context. Evaluate chunk size using questions with known supporting passages."],
    ["Evaluating a retrieval system", "Recall at k measures the fraction of all relevant passages found in the top k results. Precision at k measures how many of the top k results are relevant.\n\nTo evaluate search quality, label relevant passages for a held-out set of questions. Compare ranking methods on the same corpus and record latency separately."],
    ["Database indexes", "A database index helps locate matching rows without scanning an entire table. Indexes consume storage and add work to writes because each index must be updated.\n\nA query planner may prefer a sequential scan when a filter matches much of a table. Compare actual timings and row counts with EXPLAIN ANALYZE to understand the choice."],
    ["Lexical search with BM25", "BM25 ranks passages by their query term frequencies, the rarity of each term across the collection, and passage length. Repeating a term has diminishing returns.\n\nLexical retrieval is effective for exact identifiers and technical terms. It can miss paraphrases when the question and the source use different words."]
  ].map(([title,body],i)=>({id:"sample-"+i,title,body}));
  const ignored = new Set("a an and are as at be by did do does for from how i in is it me of on or that the their to what which with why".split(" "));
  function tokens(text) {
    return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>!ignored.has(t));
  }
  function rank(query, notes) {
    const terms = [...new Set(tokens(query))];
    const chunks = notes.flatMap(note => note.body.split(/\n\s*\n/).flatMap(p =>
      p.trim().match(/\S+(?:\s+\S+){0,99}/g)||[]
    ).map((passage,i)=>({title:note.title, passage, paragraph:i+1, words:tokens(passage+" "+note.title)})));
    if (!chunks.length) return [];
    const mean = chunks.reduce((n,c)=>n+c.words.length,0)/chunks.length || 1;
    const weights = terms.map(t=>Math.log(1+(chunks.length-chunks.filter(c=>c.words.includes(t)).length+0.5)/(chunks.filter(c=>c.words.includes(t)).length+0.5)));
    return chunks.map(c=>{
      const score = terms.reduce((sum,t,i)=>{
        const count=c.words.filter(w=>w===t).length;
        return sum + weights[i]*count*2.2/(count+1.2*(0.25+0.75*c.words.length/mean));
      },0);
      return {title:c.title,passage:c.passage,paragraph:c.paragraph,score};
    }).filter(c=>c.score>0).sort((a,b)=>b.score-a.score).slice(0,4);
  }
  return {examples,rank};
})();
if (typeof module !== "undefined") module.exports=FathomSearch;

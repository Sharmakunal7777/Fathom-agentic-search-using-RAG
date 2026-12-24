# Fathom Research

A local research notebook with optional web retrieval and cited answer generation. Built from scratch with browser JavaScript, CSS and Node's standard library.

## Run
Open **public/index.html** in a browser for offline notebook search. On Windows, double-click **Start Fathom.cmd** to launch the server and browser together with Node.js 22.9 or later installed. From a terminal run `npm start` in this directory and visit http://127.0.0.1:4173. No dependency installation is needed.

## Try the notebook
Search “What is BM25?” to retrieve passages from the four bundled study notes. Open **Add a source**, paste your own text and search for a distinctive term. Results quote the original passage and identify its source. Export research notes as Markdown. Your notes and recent questions use browser storage, scoped to the browser and address you opened. File mode and server mode can have separate libraries. Clearing browser data erases saved notes.

## Enable live web search
Copy `.env.example` to `.env` beside server.mjs. Put your Tavily key in TAVILY_API_KEY and restart the server. Select **Live web** to send the question to Tavily and retrieve up to five source excerpts. For a synthesized answer, also supply OPENAI_API_KEY and a chat-completions model available to your account in OPENAI_MODEL. This sends the question and retrieved web excerpts to OpenAI. Notebook text stays in the browser. Provider charges and quotas apply. Check generated claims against the numbered evidence.

## Agentic research

Choose **Notebook** for private BM25 retrieval, **Live web** for Tavily, or **Auto** to check local evidence first and send only unanswered subquestions to web search when available. The launcher reads the ignored .env.local and .env files. A configured OpenAI key enables optional synthesis over web results only. Without that key answers are cited extracts. Never put private information in questions sent to a web provider.

Try “What is BM25 and how do database indexes work?” Expand **Search trace** to inspect the plan, tool calls, rewritten queries, title scores, evidence gaps and validation. Click an inline number to jump to its evidence card. Use the source link to check the original. Search state is per request. Added notes, previous queries and mode preferences use browser storage. Auto requires explicit selection each session.

The shared public/agent.js module plans up to four clauses and selects no retrieval for greetings. It scores term coverage against the original question, rejects scores under 50%, checks dates for recent queries, and retries weak results with alternate terms. Each retrieval tier allows up to eight calls and three rounds per part. Set MAX_ROUNDS=2 to reduce this or ALLOWED_DOMAINS=example.org,example.edu to restrict web results. Subdomains are included. The server limits question length, provider timeouts, context passages and model output (600 completion tokens). The validator checks citation ranges and lexical support per claim. This cannot prove entailment or source truth. The notebook uses lexical search, not embeddings. No SQL or arbitrary URL execution is exposed.

## Original notebook retrieval
Local search splits notes at paragraph boundaries and caps passages at 100 words. BM25 ranks title and passage terms using document frequency and passage length. The top four matches are candidates for grading. Notebook mode performs lexical retrieval and quotes excerpts. The agent selects up to two passages per subquestion.

## Verify
Run `npm test` with Node 22.9+. The tests cover local ranking, server configuration, validation and the web pipeline with simulated provider responses.

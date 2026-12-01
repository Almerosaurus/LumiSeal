# LumiSeal product notes

## Vision
Users learn by teaching. An AI student (a seal) asks curious questions,
requests clarification and reveals misconceptions. The assessment scores the
quality of the explanation, never the user's intelligence.

## Prototype v0.1 scope (the only thing to build now)
1. Home: profile, recent sessions, Start Learning button, basic stats
2. Create Session: topic, objectives, difficulty, PDF picker
3. Teaching Chat: user explains, AI student asks
4. Assessment: score, misconceptions, recommendations
5. Progress: session history, score trends

Core journey: Welcome → Home → Create Session → Select PDF → Teaching Chat
→ End Session → Assessment → Progress.

## Non-goals for v0.1
Backend, database, auth, payments, real LLM, PDF parsing/retrieval, TTS,
developer API, full DDD architecture.

## Roadmap (context only, do NOT implement)
| Version | Goal | Tech |
|---|---|---|
| v0.2 | Real AI conversation | NestJS + one LLM provider |
| v0.3 | PDF grounding | extraction, chunking, retrieval |
| v0.4 | Persistent data | PostgreSQL + Prisma |
| v0.5 | Extras | HG680P Piper TTS, external API, QRIS payment |
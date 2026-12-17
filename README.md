# Gestión Rural

A pilot application for a family-run cattle farm expanding its breeding herd. It turns field reports into records for human review and helps the family plan land use and cash flow.

**[Open the dashboard](https://gestion-rural-production.up.railway.app/)** · [Explore the cash flow simulator](https://gestion-rural-production.up.railway.app/#simulador)

The dashboard is in Spanish and opens without an account. It uses sample data and saves changes in the browser.

## The problem

Farm staff report births, vaccinations and repairs by phone. Details can get lost between a call and the next round of paperwork. When the project began, the farm tracked expenses in Excel and counted the herd once a year.

At lease renewal, the family faces a trade-off. Keeping more land for grazing means less rental income to cover expenses until the next calf sale.

## How it works

After a call, the person who took it can send a voice note, text or photo of a paper log through Telegram. The application drafts one entry per event. A reviewer checks each against the original and can edit, approve or reject it independently.

The sample recording mentions two newborn calves, 18 mm of rain and a water trough repair. The cost is clear, but the currency is missing. The reviewer can record the births and rainfall while leaving the expense pending.

[![A voice note and three proposed entries. The repair expense is awaiting currency confirmation.](docs/screens/revision.png)](https://gestion-rural-production.up.railway.app/#revision)

## Cash flow planning

The simulator compares land rental and cattle production scenarios and projects monthly cash balances. In the [sample scenario](docs/simulador.md), collecting payment for calves in August instead of June leaves the annual margin unchanged but increases the peak cash shortfall from **USD 2,500 to USD 4,300**.

## Implementation

- **Node.js and Express** receive Telegram reports. OpenAI transcribes audio and extracts structured entries from transcripts, messages and photos.
- **React and TypeScript** power the review screen. LangGraph pauses for approval. Validation covers the data schema (Zod), herd counts, dates and currencies.
- **PostgreSQL** stores original reports, review decisions and approved records separately to preserve an audit trail.

The live bot and OpenAI API are restricted to the farm. The public dashboard uses sample messages and processes uploads locally with Whisper and Tesseract.

**Documentation in Spanish** · [Architecture and tests](docs/arquitectura.md) · [Simulator assumptions](docs/simulador.md) · [Setup](docs/piloto.md) · [Third-party resources](docs/recursos.md)

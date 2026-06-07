# Lead Research Agent

An AI agent built with the OpenAI API that autonomously researches companies and generates personalized outreach messages for job hunting and sales prospecting.

## What It Does

Input a company name → the agent autonomously:
1. Searches for company overview, funding, team size, and tech stack
2. Finds recent news and activity
3. Identifies the best person to contact
4. Generates a personalized outreach message
5. Saves everything to a Google Sheet

## Architecture

```
Input: Company Name
  ↓
GPT-4o Agent (OpenAI function calling)
  ↓
Agentic Loop:
  - web_search tool  → researches company via Brave Search API
  - compile_research tool → structures all findings
  ↓
Output: Google Sheet row with full research brief + outreach message
```

## Why This Is An Agent (Not Just An API Call)

This uses OpenAI's function calling in an **agentic loop** — GPT-4o decides:
- Which searches to run and in what order
- When it has enough information to compile results
- How to personalize the outreach message based on findings

The agent runs autonomously until it decides the research is complete.

## Tech Stack

- **Runtime:** Node.js
- **AI:** OpenAI GPT-4o with function calling
- **Search:** Brave Search API (free tier — 2,000 searches/month)
- **Output:** Google Sheets via Google Sheets API
- **Auth:** Google Service Account

## Setup

1. Clone the repo:
```bash
git clone https://github.com/DillBts/lead-research-agent
cd lead-research-agent
```

2. Install dependencies:
```bash
npm install
```

3. Copy and fill in environment variables:
```bash
cp .env.example .env
```

4. Get your free API keys:
   - **OpenAI:** https://platform.openai.com/api-keys
   - **Brave Search (free):** https://api.search.brave.com

5. Run the agent:
```bash
node agent.js "Company Name"
```

## Example Output

```
🤖 Starting Lead Research Agent for: Odditt

🔍 Searching: Odditt AI sports betting company overview
🔍 Searching: Odditt funding team size
🔍 Searching: Odditt head of operations LinkedIn

📋 Research compiled:
{
  "company_name": "Odditt",
  "overview": "AI-powered parlay construction platform for sportsbooks...",
  "funding": "Seed stage",
  "team_size": "11-50 employees",
  "tech_stack": "React, Node.js, AWS",
  "recent_news": "Generating 100,000+ contextualized parlays daily",
  "contact_name": "Ananya Jain",
  "contact_title": "Head of Operations",
  "outreach_message": "Hi Ananya, I noticed Odditt is generating..."
}
```

## Google Sheet Output Columns

| Date | Company | Overview | Funding | Team Size | Tech Stack | Recent News | Contact Name | Contact Title | Outreach Message |

## Built By

Btsalayl Dill — AI Automation Engineer  
[aurismail.com](https://aurismail.com) | [github.com/DillBts](https://github.com/DillBts)

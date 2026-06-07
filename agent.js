require('dotenv').config();
const OpenAI = require('openai');
const { google } = require('googleapis');

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ─── Google Sheets Setup ───────────────────────────────────────────────────
async function getSheetClient() {
  const auth = new google.auth.GoogleAuth({
    keyFile: process.env.GOOGLE_SERVICE_ACCOUNT_KEY,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return google.sheets({ version: 'v4', auth });
}

async function appendToSheet(data) {
  const sheets = await getSheetClient();
  const row = [
    new Date().toISOString(),
    data.company_name,
    data.overview,
    data.funding,
    data.team_size,
    data.tech_stack,
    data.recent_news,
    data.contact_name,
    data.contact_title,
    data.outreach_message,
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId: process.env.GOOGLE_SHEET_ID,
    range: 'Sheet1!A:J',
    valueInputOption: 'RAW',
    requestBody: { values: [row] },
  });

  console.log('✅ Results saved to Google Sheet');
}

// ─── Brave Search ──────────────────────────────────────────────────────────
async function braveSearch(query) {
  console.log(`🔍 Searching: ${query}`);

  if (!process.env.BRAVE_API_KEY) {
    return `No search API configured. Add BRAVE_API_KEY to .env. Get free key at: https://api.search.brave.com`;
  }

  try {
    const response = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`,
      {
        headers: {
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip',
          'X-Subscription-Token': process.env.BRAVE_API_KEY,
        },
      }
    );

    const data = await response.json();
    const results = data.web?.results || [];
    if (results.length === 0) return 'No results found.';
    return results
      .map(r => `Title: ${r.title}\nURL: ${r.url}\nSnippet: ${r.description}`)
      .join('\n\n');
  } catch (error) {
    return `Search error: ${error.message}`;
  }
}

// ─── Tool Definitions ──────────────────────────────────────────────────────
const tools = [
  {
    type: 'function',
    function: {
      name: 'web_search',
      description: 'Search the web for information about a company. Use this to find funding, team size, tech stack, recent news, and key contacts.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'The search query to look up',
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'compile_research',
      description: 'Call this when you have gathered enough information to compile the final research report.',
      parameters: {
        type: 'object',
        properties: {
          company_name: { type: 'string', description: 'Official company name' },
          overview: { type: 'string', description: 'What the company does in 2-3 sentences' },
          funding: { type: 'string', description: 'Funding stage and amount if known' },
          team_size: { type: 'string', description: 'Approximate number of employees' },
          tech_stack: { type: 'string', description: 'Known technologies they use' },
          recent_news: { type: 'string', description: 'Most recent notable news or activity' },
          contact_name: { type: 'string', description: 'Best person to contact for automation or ops roles' },
          contact_title: { type: 'string', description: 'Their job title' },
          outreach_message: {
            type: 'string',
            description: 'A personalized 4-line LinkedIn outreach message from Btsalayl Dill, AI automation engineer, referencing something specific about the company',
          },
        },
        required: [
          'company_name', 'overview', 'funding', 'team_size',
          'tech_stack', 'recent_news', 'contact_name', 'contact_title', 'outreach_message',
        ],
      },
    },
  },
];

// ─── Agentic Loop ─────────────────────────────────────────────────────────
async function runAgent(companyName) {
  console.log(`\n🤖 Starting Lead Research Agent for: ${companyName}\n`);

  const messages = [
    {
      role: 'system',
      content: `You are a lead research agent. Your job is to research companies thoroughly using web search, then compile a structured research report. Always search multiple times to gather comprehensive information before compiling. Search for: company overview, funding, team size, tech stack, recent news, and the best contact person for an AI automation engineering role.`,
    },
    {
      role: 'user',
      content: `Research the company "${companyName}" thoroughly. Find their overview, funding, team size, tech stack, recent news, and the best person to contact for an AI automation engineering role. Then compile a complete research report and generate a personalized outreach message from Btsalayl Dill, an AI automation engineer who builds production workflow systems using n8n, Node.js, OpenAI API, and recently shipped a SaaS product called Auris (aurismail.com).`,
    },
  ];

  let finalResult = null;

  // Agentic loop
  while (true) {
    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      tools,
      messages,
      tool_choice: 'auto',
    });

    const message = response.choices[0].message;
    console.log(`📡 Agent thinking... (finish_reason: ${response.choices[0].finish_reason})`);

    // Add assistant message to history
    messages.push(message);

    // Done — no more tool calls
    if (response.choices[0].finish_reason === 'stop') {
      console.log('✅ Agent completed research');
      break;
    }

    // Process tool calls
    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const toolCall of message.tool_calls) {
        console.log(`🔧 Using tool: ${toolCall.function.name}`);

        const args = JSON.parse(toolCall.function.arguments);
        let result;

        if (toolCall.function.name === 'web_search') {
          result = await braveSearch(args.query);
        } else if (toolCall.function.name === 'compile_research') {
          finalResult = args;
          result = 'Research compiled successfully.';
          console.log('\n📋 Research compiled:');
          console.log(JSON.stringify(finalResult, null, 2));
        }

        // Add tool result to message history
        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: result,
        });
      }

      if (finalResult) break;
    }
  }

  return finalResult;
}

// ─── Main ──────────────────────────────────────────────────────────────────
async function researchCompany(companyName) {
  try {
    const result = await runAgent(companyName);

    if (result) {
      if (process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
        await appendToSheet(result);
      } else {
        console.log('\n📊 Google Sheet not configured — printing results:\n');
        console.log('Company:     ', result.company_name);
        console.log('Overview:    ', result.overview);
        console.log('Funding:     ', result.funding);
        console.log('Team Size:   ', result.team_size);
        console.log('Tech Stack:  ', result.tech_stack);
        console.log('Recent News: ', result.recent_news);
        console.log('Contact:     ', `${result.contact_name} — ${result.contact_title}`);
        console.log('\n📨 Outreach Message:\n', result.outreach_message);
      }
    }

    return result;
  } catch (error) {
    console.error('❌ Agent error:', error.message);
    throw error;
  }
}

// Run: node agent.js "Company Name"
const companyName = process.argv[2] || 'Anthropic';
researchCompany(companyName);

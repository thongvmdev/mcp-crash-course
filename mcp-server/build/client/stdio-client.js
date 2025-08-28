"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const google_1 = require("@ai-sdk/google");
const prompts_1 = require("@inquirer/prompts");
const index_js_1 = require("@modelcontextprotocol/sdk/client/index.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/client/stdio.js");
const ai_1 = require("ai");
const mcp = new index_js_1.Client({
    name: 'test-client',
    version: '1.0.0',
}, {
    capabilities: {
        sampling: {},
    },
});
const transport = new stdio_js_1.StdioClientTransport({
    command: 'node',
    args: ['build/server/mcp-stdio-server.js'],
    stderr: 'ignore',
});
const google = (0, google_1.createGoogleGenerativeAI)({
    apiKey: process.env.GEMINI_API_KEY,
});
let toolsConfig = {};
async function main() {
    // connect to the mcp server
    await mcp.connect(transport);
    // list all the tools, prompts, resources, and resource templates
    const [{ tools }, { prompts }, { resources }, { resourceTemplates }] = await Promise.all([
        mcp.listTools(),
        mcp.listPrompts(),
        mcp.listResources(),
        mcp.listResourceTemplates(),
    ]);
    toolsConfig = tools.reduce(
    // @ts-ignore
    (obj, tool) => ({
        ...obj,
        [tool.name]: {
            description: tool.description,
            inputSchema: (0, ai_1.jsonSchema)(tool.inputSchema),
            execute: async (args) => {
                return await mcp.callTool({
                    name: tool.name,
                    arguments: args,
                });
            },
        },
    }), {});
    console.log('You are connected!');
    console.log('\n🚀 MCP User Management Client');
    console.log('Available tools:', tools.map((t) => t.name).join(', '));
    console.log('Available resources:', resources.map((r) => r.name).join(', '));
    console.log('Available prompts:', prompts.map((p) => p.name).join(', '));
    while (true) {
        const option = await (0, prompts_1.select)({
            message: 'What would you like to do',
            choices: [
                { name: '🤖 AI Query', value: 'Query' },
                { name: '👤 Create User Prompt Builder', value: 'CreateUserPrompt' },
                { name: '🔧 Tools', value: 'Tools' },
                { name: '📦 Resources', value: 'Resources' },
            ],
        });
        switch (option) {
            case 'CreateUserPrompt':
                await handleCreateUserPrompt();
                break;
            case 'Tools':
                const toolName = await (0, prompts_1.select)({
                    message: 'Select a tool',
                    choices: tools.map((tool) => ({
                        name: tool.annotations?.title || tool.name,
                        value: tool.name,
                        description: tool.description,
                    })),
                });
                const tool = tools.find((t) => t.name === toolName);
                if (tool == null) {
                    console.error('Tool not found.');
                }
                else {
                    await handleTool(tool);
                }
                break;
            case 'Resources':
                const resourceUri = await (0, prompts_1.select)({
                    message: 'Select a resource',
                    choices: [
                        ...resources.map((resource) => ({
                            name: resource.name,
                            value: resource.uri,
                            description: resource.description,
                        })),
                        ...resourceTemplates.map((template) => ({
                            name: template.name,
                            value: template.uriTemplate,
                            description: template.description,
                        })),
                    ],
                });
                const uri = resources.find((r) => r.uri === resourceUri)?.uri ??
                    resourceTemplates.find((r) => r.uriTemplate === resourceUri)
                        ?.uriTemplate;
                if (uri == null) {
                    console.error('Resource not found.');
                }
                else {
                    await handleResource(uri);
                }
                break;
            case 'Query':
                await handleQuery(tools);
        }
    }
}
async function handleCreateUserPrompt() {
    console.log('\n👤 Create User Prompt Builder');
    console.log('Please enter the required information to create a new user:');
    // Collect user input with validation
    const firstName = await (0, prompts_1.input)({
        message: 'Enter first name:',
        validate: (input) => {
            if (!input.trim())
                return 'First name is required';
            if (input.trim().length < 2)
                return 'First name must be at least 2 characters';
            return true;
        },
    });
    const lastName = await (0, prompts_1.input)({
        message: 'Enter last name:',
        validate: (input) => {
            if (!input.trim())
                return 'Last name is required';
            if (input.trim().length < 2)
                return 'Last name must be at least 2 characters';
            return true;
        },
    });
    const email = await (0, prompts_1.input)({
        message: 'Enter email address:',
        validate: (input) => {
            if (!input.trim())
                return 'Email is required';
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(input.trim()))
                return 'Please enter a valid email address';
            return true;
        },
    });
    const gender = await (0, prompts_1.input)({
        message: 'Enter gender:',
        validate: (input) => {
            if (!input.trim())
                return 'Gender is required';
            return true;
        },
    });
    try {
        const response = await mcp.getPrompt({
            name: 'generate-user-prompt',
            arguments: {
                first_name: firstName,
                last_name: lastName,
                email: email,
                gender: gender,
            },
        });
        console.log('\n✅ Prompt response:', {
            response,
            messages: response.messages.map((m) => m.content),
        });
        for (const message of response.messages) {
            const result = await handleServerMessagePrompt(message);
            if (result)
                console.log(result);
        }
    }
    catch (error) {
        console.error('\n❌ Error with prompt:', error);
    }
}
async function handleQuery(tools) {
    const query = await (0, prompts_1.input)({ message: 'Enter your query' });
    const { text, toolCalls, toolResults } = await (0, ai_1.generateText)({
        model: google('gemini-2.0-flash'),
        prompt: query,
        tools: toolsConfig,
    });
    console.log('\n✅ ======= AI Response:==========');
    if (text) {
        console.log('text', { text, toolsConfig, toolCalls, toolResults });
    }
    if (toolResults && toolResults.length > 0) {
        console.log('\n🔧 Tool Results:');
        toolResults.forEach((result, index) => {
            console.log(`${index + 1}. ${JSON.stringify(result?.output, null, 2)}`);
        });
    }
    if (!text && (!toolResults || toolResults.length === 0)) {
        console.log('No text or tool results generated.');
    }
}
async function handleTool(tool) {
    const args = {};
    console.log(`\n🔧 Using tool: ${tool.annotations?.title || tool.name}`);
    console.log(`Description: ${tool.description}`);
    for (const [key, value] of Object.entries(tool.inputSchema.properties ?? {})) {
        const schema = value;
        const isOptional = !tool.inputSchema.required?.includes(key);
        const description = schema.description || '';
        if (isOptional &&
            !(await (0, prompts_1.confirm)({
                message: `Would you like to provide ${key}?`,
                default: false,
            }))) {
            continue;
        }
        let inputValue;
        if (schema.type === 'string' && schema.format === 'email') {
            inputValue = await (0, prompts_1.input)({
                message: `Enter ${key} (email format)${isOptional ? ' [optional]' : ''}: ${description}`,
                validate: (input) => {
                    if (!isOptional && !input.trim())
                        return 'This field is required';
                    if (input && !input.includes('@'))
                        return 'Please enter a valid email address';
                    return true;
                },
            });
        }
        else {
            inputValue = await (0, prompts_1.input)({
                message: `Enter ${key} (${schema.type})${isOptional ? ' [optional]' : ''}: ${description}`,
                validate: (input) => {
                    if (!isOptional && !input.trim())
                        return 'This field is required';
                    return true;
                },
            });
        }
        if (inputValue.trim()) {
            args[key] = inputValue;
        }
    }
    try {
        const res = await mcp.callTool({
            name: tool.name,
            arguments: args,
        });
        console.log('\n✅ Result:');
        console.log(res.content[0].text);
    }
    catch (error) {
        console.error('\n❌ Error:', error);
    }
}
async function handleResource(uri) {
    let finalUri = uri;
    const paramMatches = uri.match(/{([^}]+)}/g);
    console.log(`\n📦 Accessing resource: ${uri}`);
    if (paramMatches != null) {
        for (const paramMatch of paramMatches) {
            const paramName = paramMatch.replace('{', '').replace('}', '');
            const paramValue = await (0, prompts_1.input)({
                message: `Enter value for ${paramName}:`,
                validate: (input) => {
                    if (!input.trim())
                        return 'This parameter is required';
                    return true;
                },
            });
            finalUri = finalUri.replace(paramMatch, paramValue);
        }
    }
    try {
        const res = await mcp.readResource({
            uri: finalUri,
        });
        console.log('\n✅ Resource content:');
        const content = res.contents[0].text;
        try {
            // Try to parse as JSON for pretty printing
            const jsonContent = JSON.parse(content);
            console.log(JSON.stringify(jsonContent, null, 2));
        }
        catch {
            // If not JSON, display as plain text
            console.log(content);
        }
    }
    catch (error) {
        console.error('\n❌ Error accessing resource:', error);
    }
}
async function handleServerMessagePrompt(message) {
    if (message.content.type !== 'text')
        return;
    const run = await (0, prompts_1.confirm)({
        message: 'Would you like to run the above prompt',
        default: true,
    });
    if (!run)
        return;
    const { text, toolResults } = await (0, ai_1.generateText)({
        model: google('gemini-2.0-flash'),
        prompt: message.content.text,
        tools: toolsConfig,
    });
    if (toolResults && toolResults.length > 0) {
        console.log('\n🔧 Tool Results:');
        toolResults.forEach((result, index) => {
            console.log(`${index + 1}. ${JSON.stringify(result?.output, null, 2)}`);
        });
    }
    return text;
}
main();
/*
  - MCP Inspector | Postman Client

  - Stdio client
    > Demo: mcp server primititve from client
    > Simple:
      - AI interatc with MCP server: promt template + AI (use tool) to create user
      - Ask to create new user with promt manual

  - Streamable HTTP client
    [] Demo SSE
*/

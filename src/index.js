#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Embedded AWP Specification v0.1
// ---------------------------------------------------------------------------
const AWP_SPEC = `# Agent Web Protocol — Specification v0.1

**Status:** Draft RFC
**Published:** 2026-03-16
**Authors:** Agent Web Protocol contributors
**License:** MIT

## 1. Overview
Agent Web Protocol (AWP) is an open standard for declaring any digital surface — website, API, document, or authentication flow — as agent-ready. The core artifact is agent.json: a machine-readable file published at the root of any web domain, telling AI agents exactly what they can do, what inputs they need, and how to recover from errors.

## 2. Design Goals
- Discoverable — agents find it without prior configuration
- Minimal — the core is small enough to implement in an afternoon
- Recoverable — every failure state has a machine-readable recovery path
- Extensible — unknown fields are ignored, not fatal
- Stable — core fields do not change between minor versions

## 3. Discovery
A conforming agent.json file MUST be published at: https://{domain}/agent.json
Agents SHOULD attempt GET /agent.json as the first step when interacting with any new domain. The server MUST return Content-Type: application/json.

## 4. Versioning
awp_version field: MAJOR.MINOR. Minor versions add optional fields (backward compatible). Major versions may introduce breaking changes. Current version: 0.1

## 5. Top-Level Fields

### Required
| Field | Type | Description |
|-------|------|-------------|
| awp_version | string | Protocol version (e.g. "0.1") |
| domain | string | The domain this file describes |
| intent | string | Human-readable summary of what this domain offers to agents |
| actions | array | List of action objects the agent can perform |

### Optional
| Field | Type | Description |
|-------|------|-------------|
| capabilities | object | Declares supported protocol features |
| auth | object | Authentication requirements and flows |
| entities | object | Data models used across actions |
| errors | object | Global error codes and recovery instructions |
| dependencies | object | External services or APIs this domain depends on |
| agent_hints | object | Hints for agent behavior (rate limits, preferred order, etc.) |
| agent_status | object | Current operational status of the service |

## 6. Capabilities Object
Optional object declaring which protocol features this domain supports.
Fields: streaming (boolean), webhooks (boolean), batch (boolean), natural_language_input (boolean)

## 7. Auth Object
Describes authentication requirements.
Fields: type (enum: none, api_key, oauth2, cookie, custom), instructions (string)
For oauth2: token_url, authorize_url, scopes (array)
For api_key: header_name, query_param

## 8. Entities Object
Reusable data models referenced by actions. Each entity has a name and fields array.
Each field: name (string), type (string), required (boolean), description (string)

## 9. Actions (core)

Each action object describes one thing an agent can do.

### Required fields
| Field | Type | Description |
|-------|------|-------------|
| id | string | Unique identifier for this action |
| description | string | What this action does |
| auth_required | boolean | Whether authentication is needed |
| inputs | array | Input parameters |
| outputs | array | Output fields |
| endpoint | string | URL path for this action |
| method | string | HTTP method (GET, POST, PUT, DELETE, PATCH) |

### Optional fields
| Field | Type | Description |
|-------|------|-------------|
| rate_limit | object | Rate limiting info (requests, period) |
| idempotency | string | Whether the action is idempotent (yes, no, conditional) |
| execution_model | string | sync, async, or stream |
| poll_endpoint | string | For async actions, where to check status |
| sensitivity | string | standard, destructive, or irreversible |
| requires_human_confirmation | boolean | Whether agent should confirm with user first |
| reversible | boolean | Whether the action can be undone |

### Input fields
Each input: name (string), type (string), required (boolean), description (string), default (any), enum (array)

### Output fields
Each output: name (string), type (string), description (string)

## 10. Errors Object
Global error definitions. Each error: code (string), message (string), recovery (string)
Recovery provides machine-readable instructions for the agent to attempt self-healing.

## 11. Dependencies Object
Lists external services. Each dependency: service (string), required (boolean), health_check (string)

## 12. Agent Hints Object
Optional guidance for agents. Fields: preferred_action_order (array of action ids), max_concurrent_actions (number), retry_policy (object with max_retries, backoff)

## 13. Agent Status Object
Current operational status. Fields: status (enum: operational, degraded, down), message (string), updated_at (string, ISO 8601)

## 14. Error Recovery
Every action SHOULD define error responses with recovery fields. Common pattern:
- 401 → re-authenticate using auth object
- 429 → wait and retry per rate_limit
- 500 → retry with backoff per agent_hints.retry_policy

## 15. Conformance

### MUST (required for conformance)
- Valid JSON
- Include awp_version, domain, intent, actions
- Publish at /agent.json
- Return Content-Type: application/json

### SHOULD (recommended)
- Error recovery instructions
- Descriptions on every action
- Sensitivity labels on destructive/irreversible actions

### MAY (optional)
- Include additional fields (forward compatibility)
- Use any additional custom fields (they will be ignored by conforming agents)

## 16. MIME Type
Recommended: application/agent+json (with application/json as fallback)

## 17. Security Considerations
- agent.json MUST be served over HTTPS in production
- Sensitive endpoints SHOULD require authentication
- Destructive actions SHOULD set requires_human_confirmation: true
- Rate limits SHOULD be declared to prevent agent abuse

## 18. Future Extensions (planned for v0.2+)
- Webhooks for event-driven agent interaction
- Batch action execution
- Agent-to-agent delegation
- Versioned action schemas
`;

// ---------------------------------------------------------------------------
// Example agent.json files
// ---------------------------------------------------------------------------
const EXAMPLES = [
  {
    name: "Minimal",
    description: "The smallest valid agent.json — just the required fields.",
    content: {
      awp_version: "0.1",
      domain: "example.com",
      intent: "A simple example service",
      actions: [
        {
          id: "get_status",
          description: "Get the current service status",
          auth_required: false,
          inputs: [],
          outputs: [{ name: "status", type: "string", description: "Current status" }],
          endpoint: "/api/status",
          method: "GET",
        },
      ],
    },
  },
  {
    name: "E-commerce",
    description: "An e-commerce store with product search, cart management, and checkout.",
    content: {
      awp_version: "0.1",
      domain: "shop.example.com",
      intent: "Online store — search products, manage cart, and place orders",
      auth: {
        type: "api_key",
        header_name: "X-API-Key",
        instructions: "Request an API key at https://shop.example.com/developers",
      },
      actions: [
        {
          id: "search_products",
          description: "Search the product catalog",
          auth_required: false,
          inputs: [
            { name: "query", type: "string", required: true, description: "Search query" },
            { name: "category", type: "string", required: false, description: "Filter by category" },
            { name: "max_price", type: "number", required: false, description: "Maximum price" },
          ],
          outputs: [
            { name: "products", type: "array", description: "List of matching products" },
            { name: "total", type: "number", description: "Total number of results" },
          ],
          endpoint: "/api/products/search",
          method: "GET",
          rate_limit: { requests: 100, period: "minute" },
        },
        {
          id: "add_to_cart",
          description: "Add a product to the shopping cart",
          auth_required: true,
          inputs: [
            { name: "product_id", type: "string", required: true, description: "Product ID" },
            { name: "quantity", type: "number", required: true, description: "Quantity to add" },
          ],
          outputs: [{ name: "cart", type: "object", description: "Updated cart" }],
          endpoint: "/api/cart/items",
          method: "POST",
          idempotency: "no",
          reversible: true,
        },
        {
          id: "checkout",
          description: "Place an order with the current cart contents",
          auth_required: true,
          inputs: [
            { name: "shipping_address", type: "object", required: true, description: "Shipping address" },
            { name: "payment_method", type: "string", required: true, description: "Payment method ID" },
          ],
          outputs: [
            { name: "order_id", type: "string", description: "Created order ID" },
            { name: "total", type: "number", description: "Order total" },
          ],
          endpoint: "/api/orders",
          method: "POST",
          sensitivity: "destructive",
          requires_human_confirmation: true,
          reversible: false,
        },
      ],
      entities: {
        product: {
          fields: [
            { name: "id", type: "string", required: true, description: "Product ID" },
            { name: "name", type: "string", required: true, description: "Product name" },
            { name: "price", type: "number", required: true, description: "Price in USD" },
            { name: "category", type: "string", required: false, description: "Product category" },
          ],
        },
      },
      agent_hints: {
        preferred_action_order: ["search_products", "add_to_cart", "checkout"],
        retry_policy: { max_retries: 3, backoff: "exponential" },
      },
    },
  },
  {
    name: "SaaS Platform",
    description: "A SaaS platform with OAuth2 auth, async operations, and webhooks.",
    content: {
      awp_version: "0.1",
      domain: "api.saas-example.com",
      intent: "Project management platform — manage projects, tasks, and team members",
      auth: {
        type: "oauth2",
        authorize_url: "https://api.saas-example.com/oauth/authorize",
        token_url: "https://api.saas-example.com/oauth/token",
        scopes: ["projects:read", "projects:write", "tasks:read", "tasks:write"],
        instructions: "Register your app at https://api.saas-example.com/developers to get client credentials",
      },
      capabilities: {
        streaming: false,
        webhooks: true,
        batch: true,
      },
      actions: [
        {
          id: "list_projects",
          description: "List all projects the authenticated user has access to",
          auth_required: true,
          inputs: [
            { name: "status", type: "string", required: false, description: "Filter by status", enum: ["active", "archived", "all"] },
            { name: "page", type: "number", required: false, description: "Page number", default: 1 },
          ],
          outputs: [
            { name: "projects", type: "array", description: "List of projects" },
            { name: "total_pages", type: "number", description: "Total number of pages" },
          ],
          endpoint: "/api/v1/projects",
          method: "GET",
          rate_limit: { requests: 60, period: "minute" },
          idempotency: "yes",
        },
        {
          id: "create_task",
          description: "Create a new task in a project",
          auth_required: true,
          inputs: [
            { name: "project_id", type: "string", required: true, description: "Project ID" },
            { name: "title", type: "string", required: true, description: "Task title" },
            { name: "description", type: "string", required: false, description: "Task description" },
            { name: "assignee_id", type: "string", required: false, description: "User ID to assign" },
            { name: "priority", type: "string", required: false, description: "Task priority", enum: ["low", "medium", "high", "critical"], default: "medium" },
          ],
          outputs: [
            { name: "task", type: "object", description: "Created task object" },
          ],
          endpoint: "/api/v1/tasks",
          method: "POST",
          sensitivity: "standard",
          reversible: true,
        },
        {
          id: "generate_report",
          description: "Generate a project report (async — may take up to 30 seconds)",
          auth_required: true,
          inputs: [
            { name: "project_id", type: "string", required: true, description: "Project ID" },
            { name: "report_type", type: "string", required: true, description: "Type of report", enum: ["summary", "detailed", "burndown"] },
          ],
          outputs: [
            { name: "report_id", type: "string", description: "Report ID for polling" },
            { name: "status", type: "string", description: "Processing status" },
          ],
          endpoint: "/api/v1/reports",
          method: "POST",
          execution_model: "async",
          poll_endpoint: "/api/v1/reports/{report_id}/status",
        },
        {
          id: "delete_project",
          description: "Permanently delete a project and all its data",
          auth_required: true,
          inputs: [
            { name: "project_id", type: "string", required: true, description: "Project ID to delete" },
          ],
          outputs: [
            { name: "deleted", type: "boolean", description: "Whether deletion succeeded" },
          ],
          endpoint: "/api/v1/projects/{project_id}",
          method: "DELETE",
          sensitivity: "irreversible",
          requires_human_confirmation: true,
          reversible: false,
        },
      ],
      errors: {
        auth_expired: {
          code: "AUTH_EXPIRED",
          message: "OAuth token has expired",
          recovery: "Re-authenticate using the oauth2 flow defined in the auth object",
        },
        rate_limited: {
          code: "RATE_LIMITED",
          message: "Too many requests",
          recovery: "Wait for the duration specified in the Retry-After header, then retry",
        },
        not_found: {
          code: "NOT_FOUND",
          message: "Resource not found",
          recovery: "Verify the resource ID is correct by listing available resources first",
        },
      },
      agent_hints: {
        preferred_action_order: ["list_projects", "create_task", "generate_report"],
        max_concurrent_actions: 3,
        retry_policy: { max_retries: 3, backoff: "exponential" },
      },
      agent_status: {
        status: "operational",
        message: "All systems operational",
        updated_at: "2026-03-16T00:00:00Z",
      },
    },
  },
];

// ---------------------------------------------------------------------------
// Quickstart guide
// ---------------------------------------------------------------------------
const QUICKSTART = `# AWP Quickstart — Add agent.json to Your Project

## Step 1: Create the file
Create \`agent.json\` in your project's public root (the directory served at your domain root).

Common locations:
- Static site: \`/public/agent.json\` or \`/static/agent.json\`
- Next.js: \`/public/agent.json\`
- Express/Fastify: serve from root route or \`/public/agent.json\`
- Django: \`/static/agent.json\` (with static file serving configured)
- Rails: \`/public/agent.json\`

## Step 2: Required fields
Every agent.json MUST include:

\`\`\`json
{
  "awp_version": "0.1",
  "domain": "yourdomain.com",
  "intent": "One sentence describing what your service offers to AI agents",
  "actions": [
    {
      "id": "action_name",
      "description": "What this action does",
      "auth_required": false,
      "inputs": [],
      "outputs": [],
      "endpoint": "/api/your-endpoint",
      "method": "GET"
    }
  ]
}
\`\`\`

## Step 3: Add authentication (if needed)
If your API requires auth, add the \`auth\` object:

\`\`\`json
{
  "auth": {
    "type": "api_key",
    "header_name": "Authorization",
    "instructions": "Get your API key at https://yourdomain.com/settings/api"
  }
}
\`\`\`

## Step 4: Mark destructive actions
For any action that modifies or deletes data:

\`\`\`json
{
  "sensitivity": "destructive",
  "requires_human_confirmation": true,
  "reversible": false
}
\`\`\`

## Step 5: Validate
Use the awp_validate tool to check your agent.json for errors.

## Step 6: Deploy
Publish your agent.json so it's accessible at:
  https://yourdomain.com/agent.json

## Step 7: Test
Ask an AI agent to visit your domain and interact with it using the declared actions.

## Claude Code Prompt for Auto-Generation
Ask Claude Code:
> "Look at my API routes and generate an agent.json file for this project following the AWP spec."
`;

// ---------------------------------------------------------------------------
// Validation logic
// ---------------------------------------------------------------------------
function validateAgentJson(content) {
  const errors = [];
  const warnings = [];

  // Parse JSON
  let json;
  try {
    json = typeof content === "string" ? JSON.parse(content) : content;
  } catch (e) {
    return { valid: false, errors: [`Invalid JSON: ${e.message}`], warnings: [] };
  }

  // Required top-level fields
  if (!json.awp_version) errors.push("Missing required field: awp_version");
  else if (typeof json.awp_version !== "string") errors.push("awp_version must be a string");

  if (!json.domain) errors.push("Missing required field: domain");
  else if (typeof json.domain !== "string") errors.push("domain must be a string");

  if (!json.intent) errors.push("Missing required field: intent");
  else if (typeof json.intent !== "string") errors.push("intent must be a string");

  if (!json.actions) {
    errors.push("Missing required field: actions");
  } else if (!Array.isArray(json.actions)) {
    errors.push("actions must be an array");
  } else if (json.actions.length === 0) {
    warnings.push("actions array is empty — consider adding at least one action");
  } else {
    // Validate each action
    const actionIds = new Set();
    json.actions.forEach((action, i) => {
      const prefix = `actions[${i}]`;

      if (!action.id) errors.push(`${prefix}: missing required field 'id'`);
      else {
        if (actionIds.has(action.id)) errors.push(`${prefix}: duplicate action id '${action.id}'`);
        actionIds.add(action.id);
      }

      if (!action.method) errors.push(`${prefix}: missing required field 'method'`);
      else {
        const validMethods = ["GET", "POST", "PUT", "DELETE", "PATCH"];
        if (!validMethods.includes(action.method.toUpperCase())) {
          errors.push(`${prefix}: invalid method '${action.method}' (must be one of: ${validMethods.join(", ")})`);
        }
      }

      if (!action.endpoint) errors.push(`${prefix}: missing required field 'endpoint'`);
      if (!action.description) warnings.push(`${prefix}: missing 'description' (recommended)`);

      if (action.auth_required === undefined) {
        warnings.push(`${prefix}: missing 'auth_required' field (recommended)`);
      }

      if (!action.inputs) {
        warnings.push(`${prefix}: missing 'inputs' array (recommended)`);
      }

      if (!action.outputs) {
        warnings.push(`${prefix}: missing 'outputs' array (recommended)`);
      }

      // Check sensitivity
      if (action.sensitivity) {
        const validSensitivity = ["standard", "destructive", "irreversible"];
        if (!validSensitivity.includes(action.sensitivity)) {
          warnings.push(`${prefix}: unknown sensitivity '${action.sensitivity}' (expected: ${validSensitivity.join(", ")})`);
        }
      }

      if (
        (action.sensitivity === "destructive" || action.sensitivity === "irreversible") &&
        !action.requires_human_confirmation
      ) {
        warnings.push(`${prefix}: destructive/irreversible action should set requires_human_confirmation: true`);
      }

      // Check execution_model
      if (action.execution_model === "async" && !action.poll_endpoint) {
        warnings.push(`${prefix}: async action should include a poll_endpoint`);
      }
    });
  }

  // Auth validation
  if (json.auth) {
    const validAuthTypes = ["none", "api_key", "oauth2", "cookie", "custom"];
    if (json.auth.type && !validAuthTypes.includes(json.auth.type)) {
      warnings.push(`auth.type '${json.auth.type}' is not a standard type (expected: ${validAuthTypes.join(", ")})`);
    }
    if (json.auth.type === "oauth2") {
      if (!json.auth.token_url) warnings.push("auth: oauth2 should include token_url");
      if (!json.auth.authorize_url) warnings.push("auth: oauth2 should include authorize_url");
    }
    if (json.auth.type === "api_key") {
      if (!json.auth.header_name && !json.auth.query_param) {
        warnings.push("auth: api_key should include header_name or query_param");
      }
    }
  }

  // Check for actions that need auth but no auth object
  if (!json.auth && json.actions && Array.isArray(json.actions)) {
    const needsAuth = json.actions.some((a) => a.auth_required);
    if (needsAuth) {
      warnings.push("Some actions require auth but no 'auth' object is defined at the top level");
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary:
      errors.length === 0
        ? `Valid agent.json with ${warnings.length} warning(s)`
        : `Invalid agent.json: ${errors.length} error(s), ${warnings.length} warning(s)`,
  };
}

// ---------------------------------------------------------------------------
// Generator logic
// ---------------------------------------------------------------------------
function generateAgentJson({ domain, intent, actions, auth_type = "none" }) {
  const result = {
    awp_version: "0.1",
    domain,
    intent,
    actions: actions.map((a) => ({
      id: a.id,
      description: a.description || `Perform ${a.id}`,
      auth_required: auth_type !== "none",
      inputs: [],
      outputs: [],
      endpoint: a.endpoint,
      method: a.method.toUpperCase(),
    })),
  };

  if (auth_type !== "none") {
    if (auth_type === "api_key") {
      result.auth = {
        type: "api_key",
        header_name: "Authorization",
        instructions: `Provide your API key in the Authorization header`,
      };
    } else if (auth_type === "oauth2") {
      result.auth = {
        type: "oauth2",
        authorize_url: `https://${domain}/oauth/authorize`,
        token_url: `https://${domain}/oauth/token`,
        scopes: [],
        instructions: "Register your application to obtain client credentials",
      };
    } else {
      result.auth = {
        type: auth_type,
        instructions: `Authentication type: ${auth_type}`,
      };
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// MCP Server
// ---------------------------------------------------------------------------
const server = new McpServer({
  name: "awp",
  version: "0.1.0",
});

// Tool: awp_get_spec
server.tool("awp_get_spec", "Get the full Agent Web Protocol (AWP) specification", {}, async () => {
  return { content: [{ type: "text", text: AWP_SPEC }] };
});

// Tool: awp_validate
server.tool(
  "awp_validate",
  "Validate an agent.json file against the AWP specification",
  { json_content: z.string().describe("The agent.json content as a JSON string") },
  async ({ json_content }) => {
    const result = validateAgentJson(json_content);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// Tool: awp_generate
server.tool(
  "awp_generate",
  "Generate a valid agent.json file from parameters",
  {
    domain: z.string().describe("The domain this agent.json describes (e.g. 'api.example.com')"),
    intent: z.string().describe("One sentence describing what this service offers to agents"),
    actions: z
      .array(
        z.object({
          id: z.string().describe("Unique action identifier"),
          method: z.string().describe("HTTP method (GET, POST, PUT, DELETE, PATCH)"),
          endpoint: z.string().describe("URL path for this action"),
          description: z.string().optional().describe("What this action does"),
        })
      )
      .describe("List of actions the agent can perform"),
    auth_type: z
      .string()
      .optional()
      .default("none")
      .describe("Authentication type: none, api_key, oauth2, cookie, or custom"),
  },
  async ({ domain, intent, actions, auth_type }) => {
    const result = generateAgentJson({ domain, intent, actions, auth_type });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// Tool: awp_examples
server.tool("awp_examples", "Get example agent.json files for reference", {}, async () => {
  const text = EXAMPLES.map(
    (ex) =>
      `## ${ex.name}\n${ex.description}\n\n\`\`\`json\n${JSON.stringify(ex.content, null, 2)}\n\`\`\``
  ).join("\n\n---\n\n");
  return { content: [{ type: "text", text }] };
});

// Tool: awp_quickstart
server.tool(
  "awp_quickstart",
  "Get step-by-step instructions for adding agent.json to a project",
  {},
  async () => {
    return { content: [{ type: "text", text: QUICKSTART }] };
  }
);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
const transport = new StdioServerTransport();
await server.connect(transport);

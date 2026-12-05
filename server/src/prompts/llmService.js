
import { workspacePrompt } from "../prompts/workspacePrompt.js";
import { askPrompt, intentPrompt } from "../prompts/intentPrompt.js";

function createError(message, status = 502) {
  const error = new Error(message);
  error.status = status;
  return error;
}

const VALID_ACTIONS = new Set(["create", "adapt", "query", "collect_data"]);

async function callGroqJSON(systemPrompt, userContent, options = {}) {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.LLM_MODEL || "openai/gpt-oss-120b";
  const label = options.label || "llm";

  if (!apiKey) {
    throw createError("LLM API key is not configured", 503);
  }

  let response;
  const startedAt = Date.now();

  try {
    response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent },
          ],
          temperature: 0.2,
          max_completion_tokens: 3000,
          reasoning_effort: "low",
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(45000),
      },
    );

    const result = await response.json().catch(() => null);
    const latencyMs = Date.now() - startedAt;

    if (result?.usage) {
      const {
        prompt_tokens = 0,
        completion_tokens = 0,
        total_tokens = 0,
        completion_tokens_details,
      } = result.usage;
      const reasoning_tokens = completion_tokens_details?.reasoning_tokens ?? 0;
      console.log(
        `[LLM:${label}] model=${model} prompt_tokens=${prompt_tokens} completion_tokens=${completion_tokens} reasoning_tokens=${reasoning_tokens} total_tokens=${total_tokens} latencyMs=${latencyMs}`,
      );
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw createError(
          "AI rate limit reached. Please try again later.",
          429,
        );
      }

      if (response.status === 401 || response.status === 403) {
        throw createError("AI provider authentication failed.", 503);
      }

      throw createError("AI provider request failed.");
    }

    const choice = result?.choices?.[0];

    if (
      !choice ||
      choice.finish_reason !== "stop" ||
      !choice.message?.content
    ) {
      throw createError("AI returned an incomplete response.");
    }

    try {
      return JSON.parse(choice.message.content);
    } catch {
      throw createError("AI returned invalid JSON.");
    }
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw createError("AI generation timed out.", 504);
    }

    if (error.status) {
      throw error;
    }

    throw createError("Unable to communicate with AI provider.");
  }
}

function isValidWorkspaceShape(workspace) {
  if (
    !workspace ||
    typeof workspace !== "object" ||
    typeof workspace.title !== "string" ||
    !workspace.title.trim() ||
    !Array.isArray(workspace.datasets) ||
    !Array.isArray(workspace.windows) ||
    workspace.windows.length === 0
  ) {
    return false;
  }

  return workspace.windows.every(
    (win) =>
      win &&
      typeof win === "object" &&
      typeof win.title === "string" &&
      win.title.trim() !== "" &&
      typeof win.type === "string" &&
      win.type.trim() !== "",
  );
}

export async function generateWorkspaceWithLLM(prompt) {
  let workspace = await callGroqJSON(workspacePrompt, prompt);

  if (!isValidWorkspaceShape(workspace)) {
    const repairPrompt = `${prompt}\n\nPrevious output was invalid: ensure "title" is a non-empty string, "datasets" is an array, and "windows" is a non-empty array where every window has a non-empty "title", "type", and "props".`;
    workspace = await callGroqJSON(workspacePrompt, repairPrompt);
  }

  if (!isValidWorkspaceShape(workspace)) {
    throw createError("AI returned an invalid workspace structure.");
  }

  return workspace;
}

export async function generateIntentWithLLM(
  prompt,
  context = {},
  requestedMode = "auto",
) {
  if (requestedMode === "new_workspace") {
    const workspace = await generateWorkspaceWithLLM(prompt);
    return {
      action: "create",
      explanation: `Created "${workspace.title}".`,
      workspace,
    };
  }

  const userMessage = JSON.stringify({
    prompt,
    requestedMode,
    context: {
      workspaceId: context?.workspaceId ?? null,
      workspaceName: context?.workspaceName ?? "Workspace",
      interactionStage: context?.interactionStage ?? "empty",
      activeWindow: context?.activeWindow ?? null,
      activeWindowId:
        context?.activeWindowId ?? context?.activeWindow?.id ?? null,
      aliases: context?.aliases ?? { windows: {}, datasets: {} },
      windows: Array.isArray(context?.windows) ? context.windows : [],
      datasets: Array.isArray(context?.datasets) ? context.datasets : [],
      recentConversation: Array.isArray(context?.recentConversation)
        ? context.recentConversation
        : [],
      recentAdaptations: Array.isArray(context?.recentAdaptations)
        ? context.recentAdaptations
        : [],
    },
  });

  const systemPrompt = requestedMode === "ask" ? askPrompt : intentPrompt;
  const intentResponse = await callGroqJSON(systemPrompt, userMessage, {
    label: `intent:${requestedMode}`,
  });

  if (
    !intentResponse ||
    typeof intentResponse.action !== "string" ||
    !VALID_ACTIONS.has(intentResponse.action)
  ) {
    throw createError("AI returned an invalid intent action.");
  }

  if (intentResponse.action === "create") {
    if (requestedMode === "adapt") {
      throw createError(
        "Explicit Adapt mode cannot create a new workspace.",
        400,
      );
    }
    const workspace = isValidWorkspaceShape(intentResponse.workspace)
      ? intentResponse.workspace
      : await generateWorkspaceWithLLM(prompt);

    return {
      action: "create",
      explanation:
        typeof intentResponse.explanation === "string" &&
        intentResponse.explanation.trim()
          ? intentResponse.explanation
          : `Created "${workspace.title}".`,
      workspace,
    };
  }

  return intentResponse;
}

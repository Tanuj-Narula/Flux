
import { Router } from "express";
import createMockWorkspace from "../mocks/mockWorkspace.js";
import createMockIntentResponse from "../mocks/mockIntent.js";

import {
  generateIntentWithLLM,
  generateWorkspaceWithLLM,
} from "../prompts/llmService.js";

const router = Router();

router.post("/generate", async (req, res) => {
  const { prompt } = req.body ?? {};

  if (
    typeof prompt !== "string" ||
    !prompt.trim() ||
    prompt.length > 4000
  ) {
    return res.status(400).json({
      error: "Provide a valid prompt of up to 4000 characters",
    });
  }

  const mode = process.env.LLM_MODE || "mock";

  if (!["mock", "live"].includes(mode)) {
    return res.status(503).json({
      error: "Invalid LLM configuration",
    });
  }

  try {
    const workspace =
      mode === "mock"
        ? createMockWorkspace()
        : await generateWorkspaceWithLLM(prompt.trim());

    return res.json({
      success: true,
      mode,
      workspace,
    });
  } catch (error) {
    console.error(
      "Workspace generation failed:",
      error.message
    );

    return res.status(error.status || 500).json({
      success: false,
      error: error.status
        ? error.message
        : "Workspace generation failed",
    });
  }
});

router.post("/intent", async (req, res) => {
  const { prompt, context, mode: requestedMode = "auto" } = req.body ?? {};

  if (
    typeof prompt !== "string" ||
    !prompt.trim() ||
    prompt.length > 4000
  ) {
    return res.status(400).json({
      error: "Provide a valid prompt of up to 4000 characters",
    });
  }

  const mode = process.env.LLM_MODE || "mock";

  if (!["mock", "live"].includes(mode)) {
    return res.status(503).json({
      error: "Invalid LLM configuration",
    });
  }

  const safeContext =
    context && typeof context === "object" && !Array.isArray(context)
      ? context
      : { windows: [], datasets: [] };

  const safeAiMode = ["auto", "adapt", "new_workspace", "ask"].includes(
    requestedMode,
  )
    ? requestedMode
    : "auto";

  try {
    const result =
      mode === "mock"
        ? createMockIntentResponse(prompt.trim(), safeContext, safeAiMode)
        : await generateIntentWithLLM(prompt.trim(), safeContext, safeAiMode);

    return res.json({
      success: true,
      mode,
      result,
    });
  } catch (error) {
    console.error("Intent routing failed:", error.message);

    return res.status(error.status || 500).json({
      success: false,
      error: error.status ? error.message : "Intent routing failed",
    });
  }
});

export default router;


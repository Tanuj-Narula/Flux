async function request(endpoint, options = {}) {
  const response = await fetch(`/api${endpoint}`, options);

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.error || `Request failed: ${response.status}`
    );
  }

  if (!result) {
    throw new Error("Invalid server response");
  }

  return result;
}

export function checkBackendHealth() {
  return request("/health");
}

export function generateWorkspace(prompt) {
  return request("/workspace/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt }),
  });
}

export function routeWorkspaceIntent(
  prompt,
  context = { windows: [], datasets: [] },
  mode = "auto",
) {
  return request("/workspace/intent", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt, context, mode }),
  });
}
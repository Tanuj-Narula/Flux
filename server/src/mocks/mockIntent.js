function findMatchingDataset(context, keywords) {
  const datasets = Array.isArray(context?.datasets) ? context.datasets : [];
  return datasets.find((ds) => {
    if (!ds || ds.type !== "records" || !Array.isArray(ds.fields)) return false;
    const joined = ds.fields.join(" ").toLowerCase();
    return keywords.some((kw) => joined.includes(kw));
  });
}

export default function createMockIntentResponse(
  prompt,
  context = {},
  requestedMode = "auto",
) {
  const lower = prompt.toLowerCase();
  const datasets = Array.isArray(context?.datasets) ? context.datasets : [];

  if (
    lower.includes("compact") ||
    lower.includes("comfortable") ||
    lower.includes("focused") ||
    lower.includes("density")
  ) {
    const density = lower.includes("compact")
      ? "compact"
      : lower.includes("focused")
        ? "focused"
        : "comfortable";

    return {
      action: "adapt",
      explanation: `Switch workspace density to ${density} without modifying existing windows or data.`,
      operations: [{ type: "set_density", density }],
    };
  }

  if (
    requestedMode === "ask" ||
    lower.includes("how many") ||
    lower.includes("how much") ||
    lower.includes("what is my") ||
    lower.startsWith("summarize")
  ) {
    return {
      action: "query",
      answer:
        datasets.length === 0
          ? "There are currently no datasets in the workspace."
          : `You currently have ${datasets.length} dataset(s): ${datasets
              .map((d) => `${d.id} (${d.type}, ${d.recordCount ?? 0} item(s))`)
              .join("; ")}.`,
      explanation: "Computed directly from the current workspace context.",
    };
  }

  if (lower.includes("risk")) {
    const existingRisk = findMatchingDataset(context, [
      "risk",
      "likelihood",
      "impact",
      "severity",
    ]);

    if (existingRisk && existingRisk.recordCount > 0) {
      const hasScore = existingRisk.fields.includes("impact") || existingRisk.fields.includes("score");
      const numericField = existingRisk.fields.includes("impact")
        ? "impact"
        : existingRisk.fields.includes("score")
          ? "score"
          : null;
      const labelField = existingRisk.fields.includes("risk")
        ? "risk"
        : existingRisk.fields.includes("title")
          ? "title"
          : existingRisk.fields[0] || "id";

      if (!hasScore) {
        return {
          action: "collect_data",
          intent: "Focus on risk factors",
          explanation:
            "Your existing dataset does not include numeric impact scores required to rank risk factors.",
          dataset: {
            mode: "reuse",
            existingDatasetId: existingRisk.id,
            type: "records",
          },
          form: {
            title: "Add Complete Risk Assessment",
            submitLabel: "Add Risk Factor",
            fields: [
              { key: labelField, label: "Risk Factor", type: "text", required: true },
              { key: "impact", label: "Impact Score (1-10)", type: "number", required: true, min: 1, max: 10 },
              { key: "likelihood", label: "Likelihood", type: "select", required: true, options: ["Low", "Medium", "High"] },
            ],
          },
          sampleRecords: [],
          followUpIntent: "Analyze risk factors by impact score and likelihood",
          partialInfo: {
            isPartial: true,
            missingFields: ["impact"],
            limitation:
              "Existing records cannot be edited in-place. Submit updated entries with impact scores rather than duplicating partial records.",
          },
        };
      }

      return {
        action: "adapt",
        explanation:
          "Adapted your workspace to focus on the collected risk factors using summary metrics, an impact chart, and a risk register table.",
        proposal: {
          title: "Risk Factor Analysis",
          newDatasets: [],
          windows: [
            {
              title: "Risk Analysis",
              type: "stack",
              width: 560,
              height: 480,
              props: { direction: "vertical", gap: 4 },
              children: [
                {
                  id: "risk-heading",
                  type: "text",
                  props: { variant: "heading", content: "Risk Factor Analysis" },
                },
                {
                  id: "risk-metrics",
                  type: "grid",
                  props: { columns: 2, gap: 3 },
                  children: [
                    {
                      id: "risk-count",
                      type: "metric",
                      props: {
                        label: "Total Risks",
                        dataId: existingRisk.id,
                        aggregation: "count",
                      },
                    },
                    {
                      id: "risk-avg-impact",
                      type: "metric",
                      props: {
                        label: "Average Impact",
                        dataId: existingRisk.id,
                        field: numericField,
                        aggregation: "average",
                      },
                    },
                  ],
                },
                {
                  id: "risk-chart",
                  type: "chart",
                  props: {
                    title: "Impact by Risk",
                    chartType: "bar",
                    dataId: existingRisk.id,
                    labelKey: labelField,
                    valueKey: numericField,
                  },
                },
                {
                  id: "risk-table",
                  type: "table",
                  props: {
                    dataId: existingRisk.id,
                    columns: existingRisk.fields
                      .filter((f) => f !== "id")
                      .slice(0, 4)
                      .map((f) => ({ key: f, label: f })),
                  },
                },
              ],
            },
          ],
        },
      };
    }

    return {
      action: "collect_data",
      intent: "Focus on risk factors",
      explanation:
        "No risk factor records exist yet. Enter each risk, its likelihood, and a numeric impact score (1–10) so Flux can prioritize and visualize them.",
      dataset: {
        mode: "create",
        id: "risk-factors",
        type: "records",
        data: [],
      },
      form: {
        title: "Collect Risk Factors",
        submitLabel: "Add Risk Factor",
        fields: [
          { key: "risk", label: "Risk Factor", type: "text", required: true },
          {
            key: "likelihood",
            label: "Likelihood",
            type: "select",
            required: true,
            options: ["Low", "Medium", "High"],
          },
          {
            key: "impact",
            label: "Impact (1-10)",
            type: "number",
            required: true,
            min: 1,
            max: 10,
          },
        ],
      },
      sampleRecords: [
        { risk: "Scope creep", likelihood: "High", impact: 8 },
        { risk: "API downtime", likelihood: "Medium", impact: 7 },
      ],
      followUpIntent: "Analyze my collected risk factors",
      partialInfo: { isPartial: false, missingFields: [], limitation: null },
    };
  }

  if (lower.includes("analyze") && lower.includes("expense")) {
    const existingExpense = findMatchingDataset(context, ["amount", "cost", "spend"]);

    if (existingExpense && existingExpense.recordCount > 0) {
      const amountField = existingExpense.fields.includes("amount")
        ? "amount"
        : existingExpense.fields.find((f) => f.includes("cost") || f.includes("spend")) || "amount";
      const labelField = existingExpense.fields.includes("name")
        ? "name"
        : existingExpense.fields.includes("category")
          ? "category"
          : existingExpense.fields.find((f) => f !== "id" && f !== amountField) || "id";

      return {
        action: "adapt",
        explanation:
          "Generated a monthly expense analysis dashboard connected directly to your existing expense records.",
        proposal: {
          title: "Monthly Expense Analysis",
          newDatasets: [],
          windows: [
            {
              title: "Expense Analysis",
              type: "stack",
              width: 560,
              height: 500,
              props: { direction: "vertical", gap: 4 },
              children: [
                {
                  id: "exp-heading",
                  type: "text",
                  props: { variant: "heading", content: "Monthly Expense Analysis" },
                },
                {
                  id: "exp-metrics",
                  type: "grid",
                  props: { columns: 2, gap: 3 },
                  children: [
                    {
                      id: "exp-total",
                      type: "metric",
                      props: {
                        label: "Total Spending",
                        prefix: "$",
                        dataId: existingExpense.id,
                        field: amountField,
                        aggregation: "sum",
                      },
                    },
                    {
                      id: "exp-avg",
                      type: "metric",
                      props: {
                        label: "Average Expense",
                        prefix: "$",
                        dataId: existingExpense.id,
                        field: amountField,
                        aggregation: "average",
                      },
                    },
                  ],
                },
                {
                  id: "exp-chart",
                  type: "chart",
                  props: {
                    title: "Expense Breakdown",
                    chartType: "bar",
                    dataId: existingExpense.id,
                    labelKey: labelField,
                    valueKey: amountField,
                  },
                },
                {
                  id: "exp-table",
                  type: "table",
                  props: {
                    dataId: existingExpense.id,
                    columns: existingExpense.fields
                      .filter((f) => f !== "id")
                      .slice(0, 4)
                      .map((f) => ({ key: f, label: f })),
                  },
                },
              ],
            },
          ],
        },
      };
    }

    return {
      action: "collect_data",
      intent: "Analyze monthly expenses",
      explanation:
        "I need your expense records (name, category, amount, and date) before I can compute totals and visualize your monthly spending.",
      dataset: {
        mode: "create",
        id: "monthly-expenses",
        type: "records",
        data: [],
      },
      form: {
        title: "Enter Monthly Expenses",
        submitLabel: "Add Expense",
        fields: [
          { key: "name", label: "Expense Name", type: "text", required: true },
          { key: "amount", label: "Amount ($)", type: "number", required: true, min: 0 },
          {
            key: "category",
            label: "Category",
            type: "select",
            required: true,
            options: ["Food", "Housing", "Transport", "Utilities", "Other"],
          },
          { key: "date", label: "Date", type: "date", required: false },
        ],
      },
      sampleRecords: [
        { name: "Groceries", amount: 180, category: "Food", date: "2026-12-01" },
        { name: "Metro Pass", amount: 65, category: "Transport", date: "2026-12-02" },
      ],
      followUpIntent: "Analyze my monthly expenses",
      partialInfo: { isPartial: false, missingFields: [], limitation: null },
    };
  }

  if (lower.includes("exam")) {
    const existingExam = findMatchingDataset(context, [
      "subject",
      "topic",
      "exam",
      "readiness",
      "hours",
    ]);

    if (existingExam && existingExam.recordCount > 0) {
      const valueField = existingExam.fields.includes("readiness")
        ? "readiness"
        : existingExam.fields.includes("hours")
          ? "hours"
          : null;
      const labelField = existingExam.fields.includes("subject")
        ? "subject"
        : existingExam.fields[0] || "id";

      return {
        action: "adapt",
        explanation:
          "Created an exam preparation overview connected to your collected subjects and study targets.",
        proposal: {
          title: "Examination Preparation Plan",
          newDatasets: [],
          windows: [
            {
              title: "Exam Prep Dashboard",
              type: "stack",
              width: 560,
              height: 480,
              props: { direction: "vertical", gap: 4 },
              children: [
                {
                  id: "exam-heading",
                  type: "text",
                  props: { variant: "heading", content: "Exam Preparation Dashboard" },
                },
                {
                  id: "exam-metrics",
                  type: "grid",
                  props: { columns: 2, gap: 3 },
                  children: [
                    {
                      id: "exam-count",
                      type: "metric",
                      props: {
                        label: "Subjects",
                        dataId: existingExam.id,
                        aggregation: "count",
                      },
                    },
                    valueField
                      ? {
                          id: "exam-avg",
                          type: "metric",
                          props: {
                            label: `Average ${valueField}`,
                            dataId: existingExam.id,
                            field: valueField,
                            aggregation: "average",
                          },
                        }
                      : {
                          id: "exam-static-note",
                          type: "text",
                          props: { variant: "caption", content: "Study records linked" },
                        },
                  ],
                },
                ...(valueField
                  ? [
                      {
                        id: "exam-chart",
                        type: "chart",
                        props: {
                          title: "Preparation Overview",
                          chartType: "bar",
                          dataId: existingExam.id,
                          labelKey: labelField,
                          valueKey: valueField,
                        },
                      },
                    ]
                  : []),
                {
                  id: "exam-table",
                  type: "table",
                  props: {
                    dataId: existingExam.id,
                    columns: existingExam.fields
                      .filter((f) => f !== "id")
                      .slice(0, 4)
                      .map((f) => ({ key: f, label: f })),
                  },
                },
              ],
            },
          ],
        },
      };
    }

    return {
      action: "collect_data",
      intent: "Prepare for examinations",
      explanation:
        "Tell me which subjects or topics you are preparing for, their exam dates, and your current readiness so I can build a focused preparation workspace.",
      dataset: {
        mode: "create",
        id: "exam-subjects",
        type: "records",
        data: [],
      },
      form: {
        title: "Add Exam Subjects",
        submitLabel: "Add Subject",
        fields: [
          { key: "subject", label: "Subject / Topic", type: "text", required: true },
          { key: "examDate", label: "Exam Date", type: "date", required: false },
          {
            key: "readiness",
            label: "Readiness (0-100%)",
            type: "number",
            required: true,
            min: 0,
            max: 100,
          },
          {
            key: "priority",
            label: "Priority",
            type: "select",
            required: true,
            options: ["High", "Medium", "Low"],
          },
        ],
      },
      sampleRecords: [
        { subject: "Algorithms", examDate: "2026-12-15", readiness: 65, priority: "High" },
        { subject: "Databases", examDate: "2026-12-18", readiness: 80, priority: "Medium" },
      ],
      followUpIntent: "Help me prepare for examinations using my collected subjects",
      partialInfo: { isPartial: false, missingFields: [], limitation: null },
    };
  }

  return {
    action: "create",
    explanation: "Created a general workspace for your request.",
    workspace: {
      title: "Project Planner",
      datasets: [
        {
          id: "project-tasks",
          type: "tasks",
          data: [],
        },
      ],
      windows: [
        {
          title: "Project Dashboard",
          type: "stack",
          width: 500,
          height: 440,
          props: { direction: "vertical", gap: 4 },
          children: [
            {
              id: "heading",
              type: "text",
              props: { content: "Project Overview", variant: "heading" },
            },
            {
              id: "checklist",
              type: "checklist",
              props: { dataId: "project-tasks" },
            },
            {
              id: "progress",
              type: "progress",
              props: { dataId: "project-tasks" },
            },
          ],
        },
      ],
    },
  };
}

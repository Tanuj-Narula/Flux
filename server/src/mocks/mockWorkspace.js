export default function createMockWorkspace() {
  return {
    title: "Project Planner",

    datasets: [
      {
        id: "project-tasks",
        type: "tasks",
        data: [
          {
            id: "task-1",
            text: "Define project requirements",
            completed: true,
          },
          {
            id: "task-2",
            text: "Build the application",
            completed: false,
          },
          {
            id: "task-3",
            text: "Test and deploy",
            completed: false,
          },
        ],
      },
    ],

    windows: [
      {
        title: "Project Dashboard",
        type: "stack",
        width: 500,
        height: 450,
        props: {
          gap: 12,
        },
        children: [
          {
            id: "heading",
            type: "text",
            props: {
              content: "Project Overview",
              variant: "heading",
            },
          },
          {
            id: "checklist",
            type: "checklist",
            props: {
              dataId: "project-tasks",
            },
          },
          {
            id: "progress",
            type: "progress",
            props: {
              dataId: "project-tasks",
            },
          },
        ],
      },
      {
        title: "Project Notes",
        type: "editor",
        width: 400,
        height: 300,
        props: {
          initialContent: "Write your project ideas here.",
        },
      },
    ],
  };
}
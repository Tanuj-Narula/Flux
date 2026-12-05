import useDataStore from "../stores/useDataStore";
import useWindowStore from "../stores/useWindowStore";

export default function createDemoWorkspace() {
  const { createDataset } = useDataStore.getState();
  const { openWindow } = useWindowStore.getState();

  const initialTasks = [
    "Build desktop shell",
    "Implement window manager",
    "Create component registry",
    "Build shared data engine",
    "Integrate AI assistant",
  ].map((text, index) => ({
    id: crypto.randomUUID(),
    text,
    completed: index < 3,
  }));

  const taskDataId = createDataset(
    "tasks",
    initialTasks
  );

  openWindow({
    type: "tasks",
    title: "Development Tasks",
    x: 60,
    y: 60,
    width: 420,
    height: 380,
    props: {
      dataId: taskDataId,
    },
  });

  openWindow({
    type: "progress",
    title: "Development Progress",
    x: 500,
    y: 60,
    width: 340,
    height: 320,
    props: {
      dataId: taskDataId,
    },
  });

  openWindow({
    type: "tasks",
    title: "Linked Tasks",
    x: 180,
    y: 220,
    width: 420,
    height: 350,
    props: {
      dataId: taskDataId,
    },
  });
}
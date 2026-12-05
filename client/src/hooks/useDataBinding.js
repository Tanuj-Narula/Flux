import { useState } from "react";
import useDataStore from "../stores/useDataStore";

export default function useDataBinding(
  dataId,
  initialValue,
  expectedType
) {
  const [localData, setLocalData] = useState(initialValue);

  const dataset = useDataStore((state) =>
    dataId && Object.hasOwn(state.datasets, dataId)
      ? state.datasets[dataId]
      : undefined
  );

  const updateDataset = useDataStore(
    (state) => state.updateDataset
  );

  const isBound = dataId != null;

  const isValid =
    !isBound ||
    (dataset != null && dataset.type === expectedType);

  const data =
    isBound && isValid ? dataset.data : localData;

  const setData = (valueOrUpdater) => {
    if (!isBound) {
      setLocalData(valueOrUpdater);
      return;
    }

    if (isValid) {
      updateDataset(dataId, valueOrUpdater);
    }
  };

  return {
    data,
    setData,
    isBound,
    isValid,
  };
}
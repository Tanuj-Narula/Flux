import { createElement } from "react";
import { getComponent } from "../../registry/componentRegistry";

const LAYOUT_TYPES = new Set(["stack", "grid"]);
const MAX_DEPTH = 5;
const MAX_CHILDREN = 20;

function getCleanProps(componentProps) {
  if (
    componentProps == null ||
    typeof componentProps !== "object" ||
    Array.isArray(componentProps)
  ) {
    return {};
  }

  const {
    dangerouslySetInnerHTML: _ignoredHtml,
    children: _ignoredChildren,
    ...cleanProps
  } = componentProps;

  return cleanProps;
}

function getStableChildKey(childNode, depth, index, seenKeys) {
  const hasId =
    childNode != null &&
    typeof childNode === "object" &&
    !Array.isArray(childNode) &&
    (typeof childNode.id === "string" || typeof childNode.id === "number") &&
    String(childNode.id).trim() !== "";

  const baseKey = hasId ? String(childNode.id) : `node-${depth}-${index}`;
  const uniqueKey = seenKeys.has(baseKey) ? `${baseKey}-${index}` : baseKey;
  seenKeys.add(uniqueKey);
  return uniqueKey;
}

export default function ComponentRenderer({
  type,
  componentProps = {},
  children,
  depth = 0,
}) {
  const safeDepth =
    typeof depth === "number" && Number.isFinite(depth) && depth >= 0
      ? depth
      : 0;

  if (safeDepth > MAX_DEPTH) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
        Maximum nesting depth ({MAX_DEPTH}) exceeded.
      </div>
    );
  }

  const Component = typeof type === "string" ? getComponent(type) : null;

  if (!Component) {
    return (
      <div className="flex flex-col items-center justify-center min-h-24 h-full gap-2 rounded-lg border border-white/10 bg-white/5 p-4 text-center">
        <h3 className="text-sm font-medium">Unsupported component</h3>

        <p className="text-xs text-white/40">
          No component registered for "{String(type)}"
        </p>
      </div>
    );
  }

  const cleanProps = getCleanProps(componentProps);

  if (LAYOUT_TYPES.has(type)) {
    if (children != null && !Array.isArray(children)) {
      return (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          Invalid layout children configuration.
        </div>
      );
    }

    const rawChildren = Array.isArray(children) ? children : [];
    const limitedChildren = rawChildren.slice(0, MAX_CHILDREN);
    const seenKeys = new Set();

    const renderedChildren = limitedChildren.map((childNode, index) => {
      const stableKey = getStableChildKey(
        childNode,
        safeDepth + 1,
        index,
        seenKeys,
      );

      const isMalformed =
        childNode == null ||
        typeof childNode !== "object" ||
        Array.isArray(childNode) ||
        typeof childNode.type !== "string" ||
        childNode.type.trim() === "";

      if (isMalformed) {
        return (
          <div
            key={stableKey}
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300"
          >
            Malformed component node.
          </div>
        );
      }

      return (
        <ComponentRenderer
          key={stableKey}
          type={childNode.type}
          componentProps={childNode.props}
          depth={safeDepth + 1}
        >
          {childNode.children}
        </ComponentRenderer>
      );
    });

    if (rawChildren.length > MAX_CHILDREN) {
      renderedChildren.push(
        <p
          key={`limit-${safeDepth}`}
          className="text-xs text-amber-300/80"
        >
          Showing first {MAX_CHILDREN} of {rawChildren.length} items.
        </p>,
      );
    }

    return createElement(Component, cleanProps, renderedChildren);
  }

  return createElement(Component, cleanProps);
}

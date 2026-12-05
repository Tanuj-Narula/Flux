const VARIANT_CONFIG = {
  heading: {
    tag: "h1",
    className: "text-2xl font-semibold tracking-tight text-white",
  },
  subheading: {
    tag: "h2",
    className: "text-base font-medium text-zinc-200",
  },
  body: {
    tag: "p",
    className: "text-sm leading-relaxed text-zinc-300",
  },
  caption: {
    tag: "p",
    className: "text-xs text-white/50",
  },
};

export default function Text({ content = "", variant = "body" }) {
  const resolvedVariant = Object.hasOwn(VARIANT_CONFIG, variant)
    ? variant
    : "body";
  const { tag: Tag, className } = VARIANT_CONFIG[resolvedVariant];
  const plainText = content == null ? "" : String(content);

  return (
    <Tag className={`${className} whitespace-pre-wrap break-words`}>
      {plainText}
    </Tag>
  );
}

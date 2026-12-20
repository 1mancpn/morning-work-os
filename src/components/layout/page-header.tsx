import { Emoji, type EmojiName } from "@/components/common/emoji";

export function PageHeader({
  title,
  description,
  actions,
  emoji,
}: {
  title: React.ReactNode;
  description?: string;
  actions?: React.ReactNode;
  emoji?: EmojiName;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8 sm:gap-4">
      <div className="min-w-0">
        <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          {emoji && (
            <Emoji
              name={emoji}
              size={36}
              className="drop-shadow-[0_4px_16px_rgba(251,191,36,0.25)]"
            />
          )}
          <span>{title}</span>
        </h1>
        {description && <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

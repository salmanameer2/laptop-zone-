/**
 * Horizontal row of icon + title + subtitle features.
 * - variant="hero"  : compact 4-item trust row inside the hero
 * - variant="light" : 5-item service strip with dividers on desktop
 */
export default function FeatureStrip({
  items,
  variant = "light",
  className = "",
}) {
  if (variant === "hero") {
    return (
      <div
        className={`grid grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-4 ${className}`}
      >
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className={`flex items-start gap-2 ${
                index > 0 ? "sm:border-l sm:border-ink/10 sm:pl-2.5" : ""
              }`}
            >
              <Icon
                className="mt-0.5 size-5 shrink-0 text-brand"
                strokeWidth={1.7}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[12px] font-bold leading-tight text-ink">
                  {item.title}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-ink-500">
                  {item.subtitle}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-0 ${className}`}
    >
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <div
            key={item.title}
            className={`flex items-start gap-3 ${
              index > 0 ? "lg:border-l lg:border-line lg:pl-6" : ""
            }`}
          >
            <Icon
              className="mt-0.5 size-6 shrink-0 text-brand"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <div>
              <p className="text-[12.5px] font-bold leading-tight text-ink">
                {item.title}
              </p>
              <p className="mt-1 text-[10.5px] leading-snug text-ink-500">
                {item.subtitle}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

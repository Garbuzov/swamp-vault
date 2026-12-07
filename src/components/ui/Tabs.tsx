import type { KeyboardEvent } from 'react';

interface TabOption<T extends string> {
  value: T;
  label: string;
}

interface TabsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: TabOption<T>[];
  label: string;
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: Readonly<TabsProps<T>>) {
  // Roving tabindex + arrow-key navigation, the WAI-ARIA tabs keyboard pattern.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = options.findIndex((option) => option.value === value);
    if (current === -1) return;

    let next: number;
    switch (event.key) {
      case 'ArrowRight': {
        next = (current + 1) % options.length;
        break;
      }
      case 'ArrowLeft': {
        next = (current - 1 + options.length) % options.length;
        break;
      }
      case 'Home': {
        next = 0;
        break;
      }
      case 'End': {
        next = options.length - 1;
        break;
      }
      default: {
        return;
      }
    }

    event.preventDefault();
    onChange(options[next].value);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={handleKeyDown}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          className="tab"
          aria-selected={value === option.value}
          tabIndex={value === option.value ? 0 : -1}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

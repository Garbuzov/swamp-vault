interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}

export function Switch({ checked, onChange, label }: Readonly<SwitchProps>) {
  return (
    <button
      type="button"
      className={['switch', checked ? 'is-on' : ''].filter(Boolean).join(' ')}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <i />
    </button>
  );
}

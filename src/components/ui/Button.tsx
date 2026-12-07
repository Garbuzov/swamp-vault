import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LinkProps } from 'react-router-dom';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const VARIANT: Record<Variant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
};

function classes(variant: Variant, size: Size, block: boolean, extra = '') {
  return ['btn', VARIANT[variant], size === 'sm' ? 'btn-sm' : '', block ? 'btn-block' : '', extra]
    .filter(Boolean)
    .join(' ');
}

interface BaseProps {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
}

type ButtonAsButton = BaseProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'>;

type ButtonAsLink = Omit<BaseProps, 'loading'> & Omit<LinkProps, 'className'>;

export type ButtonProps = ButtonAsButton | ButtonAsLink;

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  icon,
  children,
  ...rest
}: ButtonProps) {
  const className = classes(variant, size, block);

  if ('to' in rest) {
    const { to, ...linkRest } = rest as ButtonAsLink;
    return (
      <Link to={to} className={className} {...linkRest}>
        {icon}
        {children}
      </Link>
    );
  }

  const { disabled, loading = false, ...buttonRest } = rest as ButtonAsButton;
  return (
    <button type="button" className={className} disabled={disabled || loading} {...buttonRest}>
      {icon}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  danger?: boolean;
  children?: ReactNode;
}

export function IconButton({
  label,
  danger = false,
  className = '',
  children,
  ...rest
}: Readonly<IconButtonProps>) {
  return (
    <button
      type="button"
      className={['btn-icon', danger ? 'is-danger' : '', className].filter(Boolean).join(' ')}
      aria-label={label}
      title={label}
      {...rest}
    >
      {children}
    </button>
  );
}

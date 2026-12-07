interface SpinnerProps {
  centered?: boolean;
}

export function Spinner({ centered = false }: Readonly<SpinnerProps>) {
  return (
    <div className={centered ? 'spinner-center' : ''}>
      <span className="spinner" role="status" aria-label="Loading" />
    </div>
  );
}

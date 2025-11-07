import ErrorState from '../ErrorState';

export default function ErrorStateExample() {
  return (
    <ErrorState
      message="Product not found. Please check the serial number and try again."
      onRetry={() => console.log('Retry clicked')}
      onNewSearch={() => console.log('New search clicked')}
    />
  );
}

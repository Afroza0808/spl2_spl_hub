import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/index.js';

export default function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <EmptyState
        title="This page does not exist"
        message="Check the address, or go back to your home page."
        action={
          <Link to="/" className="text-sm font-semibold text-brand-info hover:underline">
            Go to my home page
          </Link>
        }
      />
    </>
  );
}

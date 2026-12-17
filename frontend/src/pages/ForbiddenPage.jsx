import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/index.js';

export default function ForbiddenPage() {
  return (
    <>
      <h1>Access denied</h1>
      <EmptyState
        title="You do not have access to this page"
        message="Your account does not hold the role required for this area."
        action={
          <Link to="/" className="text-sm font-semibold text-brand-info hover:underline">
            Back to my home page
          </Link>
        }
      />
    </>
  );
}

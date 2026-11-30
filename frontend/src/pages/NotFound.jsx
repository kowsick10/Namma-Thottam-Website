import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';

export default function NotFound() {
  return (
    <div className="container-nt py-12">
      <EmptyState icon="🌾" title="Page not found" message="The page you are looking for has wandered off into the fields."
        action={<Link to="/" className="btn-primary">Go home</Link>} />
    </div>
  );
}

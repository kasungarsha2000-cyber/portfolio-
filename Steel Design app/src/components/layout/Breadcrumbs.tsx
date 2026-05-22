import { ChevronRight, Home } from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';

export default function Breadcrumbs() {
  const location = useLocation();
  const pathnames = location.pathname.split('/').filter((x) => x);

  return (
    <nav className="flex items-center gap-2 text-xs font-medium text-muted-foreground mb-6">
      <Link to="/" className="hover:text-primary transition-colors flex items-center gap-1">
        <Home size={14} />
        <span>Dashboard</span>
      </Link>
      
      {pathnames.map((value, index) => {
        const last = index === pathnames.length - 1;
        const to = `/${pathnames.slice(0, index + 1).join('/')}`;

        return (
          <div key={to} className="flex items-center gap-2">
            <ChevronRight size={14} className="text-muted-foreground/50" />
            {last ? (
              <span className="text-primary font-bold capitalize">
                {value.replace('-', ' ')}
              </span>
            ) : (
              <Link to={to} className="hover:text-primary transition-colors capitalize">
                {value.replace('-', ' ')}
              </Link>
            )}
          </div>
        );
      })}
    </nav>
  );
}

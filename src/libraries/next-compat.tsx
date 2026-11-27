import {
  Link as RouterLink,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams as useRouterSearchParams,
} from "react-router-dom";

// Link Component
export const Link = ({ href, ...props }: any) => {
  return <RouterLink to={href} {...props} />;
};

// useRouter Hook
export const useRouter = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const [searchParams] = useRouterSearchParams();

  return {
    push: (path: string) => navigate(path),
    replace: (path: string) => navigate(path, { replace: true }),
    back: () => navigate(-1),
    forward: () => navigate(1),
    refresh: () => {},
    pathname: location.pathname,
    query: { ...params, ...Object.fromEntries(searchParams) },
    prefetch: () => {},
  };
};

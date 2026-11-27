import Status from "./status";

export default function NotFound() {
  return (
    <Status
      image="/assets/not-found.svg"
      desc1="Page Not Found"
      desc2="The page you are looking for does not exist."
    />
  );
}

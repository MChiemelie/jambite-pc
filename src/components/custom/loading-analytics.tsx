import Status from "@/components/custom/status";

export default function LoadingHistory() {
  return (
    <Status
      image="/assets/analytics.svg"
      desc1="You have not practiced yet."
      desc2="There is nothing to analyse."
    />
  );
}

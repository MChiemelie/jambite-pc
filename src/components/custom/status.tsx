import parse from "html-react-parser";

export default function Status({
  image,
  desc1,
  desc2,
}: {
  image: string;
  desc1: string;
  desc2: string;
}) {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <div className="flex flex-col gap-6 lg:gap-10">
        <img
          src={image}
          alt="Descriptive status"
          width={100}
          height={100}
          className="mx-auto w-full"
        />
        <h1 className="text-center text-base font-medium">
          {parse(desc1)} <br className="lg:hidden" />
          {parse(desc2)}
        </h1>
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="mx-auto flex max-w-[1000px] animate-pulse flex-col gap-5 px-4 py-6 sm:px-6" aria-busy="true">
      <div className="h-14 rounded-2xl bg-line" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="h-56 rounded-[20px] bg-line" />
        <div className="h-56 rounded-[20px] bg-line" />
        <div className="hidden h-56 rounded-[20px] bg-line sm:block" />
      </div>
    </div>
  );
}

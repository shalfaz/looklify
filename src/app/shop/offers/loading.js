export default function OffersLoading() {
  return (
    <div className="min-h-screen bg-[#F9F5F6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center mb-8">
          <div className="h-9 w-64 bg-[#F3E8EE] rounded mx-auto animate-pulse mb-3" />
          <div className="h-4 w-80 bg-white rounded mx-auto animate-pulse" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-[#F1E8EC] overflow-hidden animate-pulse">
              <div className="w-full h-48 sm:h-56 bg-[#F9F5F6]" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-4/5 bg-[#F3E8EE] rounded" />
                <div className="h-5 w-1/2 bg-[#F9F5F6] rounded" />
                <div className="flex gap-2 pt-1">
                  <div className="h-9 flex-1 bg-[#F9F5F6] rounded-full" />
                  <div className="h-9 flex-1 bg-[#F3E8EE] rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

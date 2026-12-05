export default function ShopLoading() {
  return (
    <div className="min-h-screen bg-[#FFFDFD]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 py-8">
        <div className="mb-6">
          <div className="h-7 w-40 bg-[#F3E8EE] rounded animate-pulse mb-2" />
          <div className="h-4 w-56 bg-[#F9F5F6] rounded animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg border border-[#F1E8EC] p-4 space-y-4 animate-pulse">
              <div className="h-5 w-28 bg-[#F3E8EE] rounded" />
              {[...Array(5)].map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="h-3 w-20 bg-[#F9F5F6] rounded" />
                  <div className="h-8 w-full bg-[#F9F5F6] rounded" />
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-3">
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-[#F1E8EC] overflow-hidden animate-pulse">
                  <div className="w-full h-36 sm:h-40 bg-[#F9F5F6]" />
                  <div className="p-3 space-y-2">
                    <div className="h-4 w-5/6 bg-[#F3E8EE] rounded" />
                    <div className="h-4 w-1/2 bg-[#F9F5F6] rounded" />
                    <div className="flex gap-2 pt-1">
                      <div className="h-8 flex-1 bg-[#F9F5F6] rounded-full" />
                      <div className="h-8 flex-1 bg-[#F3E8EE] rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

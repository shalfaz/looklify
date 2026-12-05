export default function ShopItemLoading() {
  return (
    <div className="min-h-screen bg-[#FFFDFD]">
      <div className="max-w-6xl mx-auto px-6 sm:px-8 lg:px-12 xl:px-16 py-6">
        <div className="h-4 w-48 bg-[#F3E8EE] rounded animate-pulse mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg border border-[#F1E8EC] p-4 animate-pulse">
            <div className="aspect-square w-full bg-[#F9F5F6] rounded-lg mb-3" />
            <div className="flex gap-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="w-14 h-14 bg-[#F9F5F6] rounded" />
              ))}
            </div>
          </div>
          <div className="bg-white rounded-lg border border-[#F1E8EC] p-4 space-y-4 animate-pulse">
            <div className="h-7 w-3/4 bg-[#F3E8EE] rounded" />
            <div className="h-8 w-32 bg-[#F3E8EE] rounded" />
            <div className="h-24 w-full bg-[#F9F5F6] rounded" />
            <div className="space-y-2 pt-2">
              <div className="h-10 w-full bg-[#F9F5F6] rounded-lg" />
              <div className="h-10 w-full bg-[#F3E8EE] rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { formatINR } from "../utils/formatters";

export default function TodayBookingsTab({
  upcomingBookings = [],
  declinedBookings = [],
  handleCancelBooking,
  cancellingId,
}) {
  const activeBookings = upcomingBookings.filter(
    (b) => b.statusCode !== "CAN" && b.syncStatus !== "CANCELLED"
  );

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-3 max-w-3xl mx-auto w-full select-none">
      {/* Declined / Rejected Pre-Bookings Warning Banner */}
      {declinedBookings.length > 0 && (
        <div className="bg-rose-950/60 border-2 border-rose-600/80 rounded-xl p-3 shadow-xl space-y-2 animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="text-lg">⚠️</span>
            <h4 className="text-xs font-black text-rose-200 uppercase tracking-wide">
              Notice: Booking Declined by Server
            </h4>
          </div>
          {declinedBookings.map((d) => (
            <div
              key={d.bookId}
              className="bg-slate-950/80 border border-rose-800/60 rounded-lg p-2.5 text-left"
            >
              <div className="flex items-center justify-between text-xs font-bold text-white mb-1">
                <span>{d.serviceName} ({d.serviceDate})</span>
                {d.totalAmount != null && (
                  <span className="font-mono text-rose-300">{formatINR(d.totalAmount)}</span>
                )}
              </div>
              <p className="text-[11px] text-rose-200/90 font-mono">
                Reason: {d.syncError}
              </p>
            </div>
          ))}
          <p className="text-[10px] text-rose-300 font-medium">
            Please top up your wallet at the counter or re-try booking with available items.
          </p>
        </div>
      )}

      {activeBookings.length === 0 ? (
        <div className="bg-[#0d1838] border border-blue-900/60 rounded-2xl p-6 text-center text-slate-400 max-w-lg mx-auto w-full shadow-lg mt-4">
          <span className="text-3xl mb-2 block">🍽️</span>
          <h3 className="text-sm font-bold text-white mb-1">No Upcoming Bookings Found</h3>
          <p className="text-xs text-slate-400">
            You have no meal pre-bookings scheduled for today or tomorrow. Tap "Book Tomorrow" to place an order.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {activeBookings.map((b) => (
            <div
              key={b.bookId || b.bookNo}
              className="bg-[#0d1838] border border-blue-900/60 rounded-xl p-3 shadow-lg flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-[#091126] text-cyan-300 border border-blue-900/60">
                    #{b.bookNo || (b.bookId ? String(b.bookId).slice(0, 8).toUpperCase() : "PENDING")}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                      b.isLocalOutbox || b.syncStatus === "PENDING"
                        ? "bg-amber-950 text-amber-400 border border-amber-800"
                        : "bg-emerald-950 text-emerald-400 border border-emerald-800"
                    }`}
                  >
                    {b.isLocalOutbox || b.syncStatus === "PENDING" ? "Pending Sync" : "Confirmed"}
                  </span>
                </div>

                <h4 className="text-xs font-bold text-white mb-1 truncate">{b.serviceName || "Meal Service"}</h4>
                <p className="text-[11px] text-slate-400 mb-1">
                  📅 <span className="font-semibold text-slate-300">{b.serviceDate}</span>
                </p>
                {b.totalAmount != null && (
                  <p className="text-xs font-mono text-cyan-400 font-bold mb-2">
                    Total: {formatINR(b.totalAmount)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleCancelBooking(b.bookId)}
                disabled={cancellingId === b.bookId}
                className="w-full py-1.5 bg-rose-950/60 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs font-bold rounded-xl transition-all cursor-pointer active:scale-95"
              >
                {cancellingId === b.bookId ? "Cancelling..." : "Cancel Pre-Booking"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

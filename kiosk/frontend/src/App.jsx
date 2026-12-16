import React, { useState } from "react";
import { useSelfServiceKiosk } from "./hooks/useSelfServiceKiosk";
import { useServingCounter } from "./hooks/useServingCounter";
import { useDragScroll } from "./hooks/useDragScroll";

// Self-Service Components
import KioskScanHero from "./components/KioskScanHero";
import TodayBookingsTab from "./components/TodayBookingsTab";
import NextDayExpressTab from "./components/NextDayExpressTab";
import MiniWalletTab from "./components/MiniWalletTab";
import ConfirmationModal from "./components/ConfirmationModal";

// Staff Serving Counter Components
import CounterPasswordChange from "./components/counter/CounterPasswordChange";
import CounterShiftLogin from "./components/counter/CounterShiftLogin";
import CounterTopBar from "./components/counter/CounterTopBar";
import CounterScanHero from "./components/counter/CounterScanHero";
import ActiveOrderCard from "./components/counter/ActiveOrderCard";
import OnSpotModal from "./components/counter/OnSpotModal";
import { KIOSK_CONTENT } from "./config/kioskContent";

export default function App() {
  useDragScroll();

  // Mode: 'SELF_SERVICE' (Default Employee Booking) vs 'STAFF_COUNTER' (Serving Terminal)
  const [terminalMode, setTerminalMode] = useState("SELF_SERVICE");

  // 1. Self-Service Hook
  const selfService = useSelfServiceKiosk();

  // 2. Staff Serving Counter Hook
  const counter = useServingCounter();

  // ------------------------------------------------------------
  // MODE 1: STAFF SERVING COUNTER
  // ------------------------------------------------------------
  if (terminalMode === "STAFF_COUNTER") {
    if (counter.pendingToken) {
      return <CounterPasswordChange token={counter.pendingToken} onFinish={counter.finishPasswordChange} />;
    }
    // If not logged in or no canteen chosen, show Shift Login / Canteen Picker
    if (!counter.staffSession || !counter.selectedCanteen) {
      return (
        <CounterShiftLogin
          staffSession={counter.staffSession}
          selectedCanteen={counter.selectedCanteen}
          onSelectCanteen={counter.setSelectedCanteen}
          onLogin={counter.handleLogin}
          notice={counter.loginNotice}
          canteensList={counter.canteensList}
          onExitMode={() => setTerminalMode("SELF_SERVICE")}
        />
      );
    }

    // Active Serving Counter Interface
    return (
      <div className="kiosk-screen p-2">
        {/* Counter Top Bar */}
        <CounterTopBar
          staffSession={counter.staffSession}
          selectedCanteen={counter.selectedCanteen}
          activeSlot={counter.activeSlot}
          todaySlots={counter.todaySlots}
          onSelectSlot={counter.setActiveSlot}
          onOpenOnSpot={() => counter.setOnSpotModalOpen(true)}
          onSwitchCanteen={() => counter.setSelectedCanteen(null)}
          onLogout={() => {
            counter.handleLogout();
            setTerminalMode("SELF_SERVICE");
          }}
        />

        {/* Success Flash Banner (1.5s Auto-Dismiss) */}
        {counter.serveSuccess && (
          <div className="p-2.5 mx-2 my-1 rounded-2xl bg-emerald-500/20 border-2 border-emerald-500/50 text-emerald-300 flex items-center justify-between shadow-2xl animate-fadeIn shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">✓</span>
              <div>
                <h4 className="text-sm font-black tracking-wide text-white">
                  {counter.serveSuccess.isCancelled
                    ? KIOSK_CONTENT.counter.cancelledTitle
                    : KIOSK_CONTENT.counter.servedSuccessTitle}
                </h4>
                <p className="text-[11px] text-emerald-300/90 font-mono">
                  {counter.serveSuccess.customerName} • Ref: #{counter.serveSuccess.bookNo} • {counter.serveSuccess.time || "Dispensed"}
                </p>
              </div>
            </div>
            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/30 font-bold uppercase tracking-wider">
              {counter.serveSuccess.isCancelled
                ? KIOSK_CONTENT.counter.refundProcessedLabel
                : KIOSK_CONTENT.counter.servedReadyLabel}
            </span>
          </div>
        )}

        {/* Main Canvas: Order Card OR Scan Hero */}
        <main className="flex-1 flex flex-col items-center justify-center p-1.5 min-h-0 overflow-hidden">
          {counter.orderData ? (
            <ActiveOrderCard
              orderData={counter.orderData}
              onServe={counter.handleServe}
              serveLoading={counter.serveLoading}
              onCancelClick={() => counter.setCancelModalOpen(true)}
              onClear={counter.handleClearOrder}
            />
          ) : (
            <CounterScanHero
              inputRef={counter.scanInputRef}
              identifier={counter.identifier}
              setIdentifier={counter.setIdentifier}
              onScan={counter.handleScan}
              loading={counter.orderLoading}
              error={counter.orderError}
              disabled={Boolean(counter.onSpotModalOpen || counter.cancelModalOpen)}
              onDismissError={() => counter.setOrderError(null)}
            />
          )}
        </main>

        {/* On-Spot Surplus Food (Walk-In) Modal */}
        <OnSpotModal
          isOpen={counter.onSpotModalOpen}
          onClose={() => counter.setOnSpotModalOpen(false)}
          canteenId={counter.selectedCanteen?.canteenId}
          serviceId={counter.activeSlot?.SERVICEID}
          staffToken={counter.staffSession?.token}
          onSuccess={(res) => {
            counter.setServeSuccess({
              bookNo: res.bookNo,
              customerName: res.customerName,
              time: "On-Spot Served",
            });
            setTimeout(() => {
              counter.setServeSuccess(null);
              counter.focusScanner();
            }, 1800);
          }}
        />

        {/* Counter Cancel Confirmation Modal */}
        {counter.cancelModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md select-none animate-fadeIn">
            <div className="bg-[#0d1838] border-2 border-rose-500/80 rounded-2xl p-5 max-w-md w-full shadow-2xl text-center">
              {/* Status Icon */}
              <div className="w-12 h-12 rounded-full bg-rose-500/20 border-2 border-rose-500 text-rose-400 flex items-center justify-center mx-auto mb-2 text-2xl shadow-lg shadow-rose-500/20 animate-pulse">
                ⚠️
              </div>

              <h2 className="text-xl font-black text-white font-grotesk tracking-tight mb-1">
                Cancel Booking at Counter?
              </h2>
              <p className="text-xs text-slate-400 mb-4 leading-relaxed font-mono">
                This will cancel booking <span className="font-mono text-cyan-400 font-bold">#{counter.orderData?.HEADER?.BOOKNO}</span> for <strong className="text-white font-semibold">{counter.orderData?.HEADER?.CUSTOMERNAME}</strong> and trigger wallet refunds.
              </p>

              <div className="flex gap-2.5 justify-center">
                <button
                  type="button"
                  onClick={() => counter.setCancelModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-all cursor-pointer active:scale-95 border border-slate-700"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => counter.handleCancel("Cancelled at counter upon customer request")}
                  disabled={counter.cancelLoading}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-bold text-xs transition-all disabled:opacity-50 shadow-lg shadow-rose-600/30 cursor-pointer uppercase tracking-wider"
                >
                  {counter.cancelLoading ? "Cancelling..." : "Confirm Cancel & Refund"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="p-1 px-3 text-center border-t border-blue-900/40 text-[10px] text-slate-500 font-mono flex items-center justify-between shrink-0">
          <span>CMS Serving Counter • Active Shift Mode</span>
          <button
            onClick={() => setTerminalMode("SELF_SERVICE")}
            className="text-cyan-400 hover:text-cyan-300 font-sans underline cursor-pointer"
          >
            Switch to Employee Self-Service
          </button>
        </footer>
      </div>
    );
  }

  // ------------------------------------------------------------
  // MODE 2: EMPLOYEE SELF-SERVICE (DEFAULT)
  // ------------------------------------------------------------
  const {
    sessionActive,
    handleEndSession,
    identifier,
    setIdentifier,
    loading,
    error,
    employeeData,
    activeTab,
    setActiveTab,
    targetDate,
    availableServices,
    servicesLoading,
    selectedService,
    serviceMenu,
    menuLoading,
    selectedItems,
    bookingLoading,
    confirmation,
    setConfirmation,
    cancellingId,
    inputRef,
    handleScan,
    handleSelectService,
    handleBackToServices,
    handleQuantityChange,
    handleConfirmBooking,
    handleCancelBooking,
    showInactivityWarning,
    inactivityRemaining,
    handleContinueSession,
    handleContinueBookingMore,
    isServiceBooked,
  } = selfService;

  // 2.1 Idle Screen (Waiting for card scan)
  if (!sessionActive || !employeeData) {
    return (
      <KioskScanHero
        inputRef={inputRef}
        identifier={identifier}
        setIdentifier={setIdentifier}
        loading={loading}
        error={error}
        handleScan={handleScan}
        onSwitchToStaff={() => setTerminalMode("STAFF_COUNTER")}
      />
    );
  }

  // 2.2 Active Employee Session View
  const { customer, wallet, upcomingBookings = [], declinedBookings = [] } = employeeData;
  const activeUpcomingBookings = upcomingBookings.filter(
    (b) => b.statusCode !== "CAN" && b.syncStatus !== "CANCELLED"
  );

  return (
    <div className="h-screen w-screen bg-[#070e24] flex flex-col justify-between p-2 select-none overflow-hidden text-white font-sans">
      {/* Active Session Header: Single unified top bar with tabs */}
      <header className="px-2 pt-0.5 pb-1.5 border-b border-blue-900/40 flex items-center justify-between gap-2 shrink-0">
        {/* Left: Employee Profile Chip */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-cyan-300 font-bold text-xs shrink-0">
            {customer.displayName ? customer.displayName[0] : "E"}
          </div>
          <div className="leading-tight text-left">
            <h2 className="text-xs font-bold text-white truncate max-w-[140px] sm:max-w-[200px]">
              {customer.displayName || "Employee"}
            </h2>
            <span className="text-[10px] text-cyan-300/80 font-mono">
              ID: {customer.loginId || customer.customerId}
            </span>
          </div>
        </div>

        {/* Center: Navigation Tabs (Pill Switcher) */}
        <div className="flex rounded-xl bg-[#091126] p-0.5 border border-blue-900/60 shadow-inner">
          <button
            type="button"
            onClick={() => setActiveTab("book_next_day")}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "book_next_day"
                ? "bg-cyan-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <span>🍽️</span>
            <span>Book Tomorrow</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("bookings")}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "bookings"
                ? "bg-[#162750] text-cyan-300 border border-cyan-500/40 shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <span>My Bookings ({activeUpcomingBookings.length})</span>
            {declinedBookings.length > 0 && (
              <span className="w-3.5 h-3.5 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center animate-pulse">
                !
              </span>
            )}
          </button>

          {customer.isWalletEligible && (
            <button
              type="button"
              onClick={() => setActiveTab("wallet")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "wallet"
                  ? "bg-[#162750] text-cyan-300 border border-cyan-500/40 shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <span>💳 Wallet</span>
            </button>
          )}
        </div>

        {/* Right: End Session Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleEndSession}
            className="px-3 py-1 bg-[#101e42] hover:bg-rose-950 hover:text-rose-300 hover:border-rose-700/60 border border-blue-900/60 text-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer active:scale-95 shadow-sm"
          >
            End Session ✕
          </button>
        </div>
      </header>

      {/* Active Session Error Alert */}
      {error && (
        <div className="mx-2 my-1 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/80 text-rose-300 flex items-center justify-between text-xs font-bold shadow-lg animate-fadeIn shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-sm">⚠️</span>
            <span>{error.message || "An error occurred"}</span>
          </div>
          <button
            type="button"
            onClick={() => selfService.setError(null)}
            className="text-slate-400 hover:text-white px-1.5 py-0.5 rounded cursor-pointer text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Interactive Canvas */}
      <main className="flex-1 min-h-0 pt-1.5 overflow-hidden">
        {activeTab === "bookings" && (
          <TodayBookingsTab
            upcomingBookings={activeUpcomingBookings}
            declinedBookings={declinedBookings}
            handleCancelBooking={handleCancelBooking}
            cancellingId={cancellingId}
          />
        )}

        {activeTab === "book_next_day" && (
          <NextDayExpressTab
            targetDate={targetDate}
            availableServices={availableServices}
            servicesLoading={servicesLoading}
            selectedService={selectedService}
            serviceMenu={serviceMenu}
            menuLoading={menuLoading}
            handleSelectService={handleSelectService}
            handleBackToServices={handleBackToServices}
            selectedItems={selectedItems}
            handleQuantityChange={handleQuantityChange}
            handleConfirmBooking={handleConfirmBooking}
            bookingLoading={bookingLoading}
            isServiceBooked={isServiceBooked}
          />
        )}

        {activeTab === "wallet" && <MiniWalletTab wallet={wallet} />}
      </main>

      {/* Confirmation Modal */}
      {confirmation && (
        <ConfirmationModal
          confirmation={confirmation}
          onBookMore={handleContinueBookingMore}
          onClose={() => {
            setConfirmation(null);
            handleEndSession();
          }}
        />
      )}

      {/* 15-Second Inactivity Warning Modal */}
      {showInactivityWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/90 backdrop-blur-md select-none animate-fadeIn">
          <div className="bg-[#0d1838] border-2 border-amber-500 rounded-2xl p-4 max-w-sm w-full shadow-2xl text-center">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 border-2 border-amber-500 text-amber-400 flex items-center justify-center mx-auto mb-2 text-xl shadow-lg shadow-amber-500/20 animate-pulse">
              ⏳
            </div>
            <h3 className="text-base font-black text-white font-grotesk tracking-tight mb-1">
              Are You Still There?
            </h3>
            <p className="text-xs text-slate-300 mb-3 font-mono leading-relaxed">
              Session will close in{" "}
              <span className="text-amber-400 font-bold text-base">{inactivityRemaining}</span> seconds to protect your account.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleEndSession}
                className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition-all border border-slate-700 cursor-pointer active:scale-95"
              >
                Exit Now
              </button>
              <button
                type="button"
                onClick={handleContinueSession}
                className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/20 cursor-pointer active:scale-95"
              >
                I'm Still Ordering
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect, useRef, useMemo } from "react";
import { kioskApi } from "../../api/kioskApi";
import VirtualKeyboard from "../common/VirtualKeyboard";

export default function OnSpotModal({
  isOpen,
  onClose,
  canteenId,
  serviceId,
  staffToken,
  onSuccess,
}) {
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerError, setCustomerError] = useState(null);
  const [customer, setCustomer] = useState(null);

  const [menuLoading, setMenuLoading] = useState(false);
  const [menuItems, setMenuItems] = useState([]);
  const [selectedQuantities, setSelectedQuantities] = useState({});
  const [searchQuery, setSearchQuery] = useState("");

  // Review confirmation step before dispensing
  const [isReviewing, setIsReviewing] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const inputRef = useRef(null);
  const searchInputRef = useRef(null);
  const bufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setCustomerQuery("");
      setCustomer(null);
      setCustomerError(null);
      setMenuItems([]);
      setSelectedQuantities({});
      setSearchQuery("");
      setIsReviewing(false);
      setSubmitError(null);
      bufferRef.current = "";
    }
  }, [isOpen]);

  // Capture RFID badge scan via USB reader keystrokes (only in identify step)
  useEffect(() => {
    if (!isOpen || customer) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 80);

    const handleWindowKeyDown = (e) => {
      const now = Date.now();
      const isRapid = now - lastKeyTimeRef.current < 150;
      lastKeyTimeRef.current = now;

      if (e.key === "Enter") {
        const buffered = bufferRef.current.trim();
        const inputVal = (inputRef.current?.value || "").trim();
        const targetVal = (buffered.length >= 2 ? buffered : inputVal).toUpperCase();
        bufferRef.current = "";

        if (targetVal.length >= 2) {
          e.preventDefault();
          setCustomerQuery(targetVal);
          performLookup(targetVal);
        }
      } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (isRapid || bufferRef.current.length === 0) {
          bufferRef.current += e.key;
        } else {
          bufferRef.current = e.key;
        }
      }
    };

    const handlePointerDown = (e) => {
      // Keep input focused when tapping modal backdrop or empty area
      if (inputRef.current && !e.target.closest("button") && document.activeElement !== inputRef.current) {
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    };

    window.addEventListener("keydown", handleWindowKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", handleWindowKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen, customer]);

  // Step 1: Customer Lookup (Reusable for RFID Card Tap or Manual Submit)
  const performLookup = async (queryStr) => {
    const clean = (queryStr || "").trim();
    if (!clean) return;

    setCustomerLoading(true);
    setCustomerError(null);
    setCustomer(null);
    setMenuItems([]);
    setSelectedQuantities({});
    setSearchQuery("");
    setIsReviewing(false);

    try {
      const res = await kioskApi.counterWalkinCustomer({ query: clean }, staffToken);
      const data = res.data?.DATA || res.data;
      if (!data || !data.customerId) {
        throw new Error(`Customer with ID / Card "${clean}" not found`);
      }
      setCustomer(data);

      // Immediately fetch menu with dynamic pricing for this customer tier
      loadMenu(data.ctypeCode || "PRM");
    } catch (err) {
      const msg = err.response?.data?.MESSAGE || err.response?.data?.message || err.message || `Customer "${clean}" not found`;
      setCustomerError(msg);
      setTimeout(() => inputRef.current?.focus(), 150);
    } finally {
      setCustomerLoading(false);
    }
  };

  const handleLookupCustomer = async (e) => {
    if (e) e.preventDefault();
    await performLookup(customerQuery);
  };

  // Step 2: Load Active Menu with Tiered Prices
  const loadMenu = async (ctypeCode) => {
    setMenuLoading(true);
    try {
      const res = await kioskApi.counterWalkinMenu(
        { canteenId: canteenId || 1, ctypeCode },
        staffToken
      );
      const items = res.data?.DATA || res.data || [];
      setMenuItems(items);

      // Pre-select 1 portion of base meal if available
      const initial = {};
      const baseDish = items.find((m) => m.isBase) || items[0];
      if (baseDish) {
        initial[baseDish.dayMenuId] = 1;
      }
      setSelectedQuantities(initial);
    } catch (err) {
      setCustomerError("Failed to load today's menu dishes");
    } finally {
      setMenuLoading(false);
    }
  };

  const handleQuantityChange = (dayMenuId, delta) => {
    setSelectedQuantities((prev) => {
      const current = prev[dayMenuId] || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[dayMenuId];
        return copy;
      }
      return { ...prev, [dayMenuId]: next };
    });
  };

  // Filtered menu items based on staff search
  const filteredMenuItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return menuItems;
    return menuItems.filter(
      (m) =>
        (m.itemName && m.itemName.toLowerCase().includes(q)) ||
        (m.shortName && m.shortName.toLowerCase().includes(q))
    );
  }, [menuItems, searchQuery]);

  // Calculate order total
  const orderItemsList = useMemo(() => {
    return Object.entries(selectedQuantities).map(([dmId, qty]) => {
      const dish = menuItems.find((m) => String(m.dayMenuId) === String(dmId));
      const rate = dish ? Number(dish.price || 0) : 0;
      return {
        dayMenuId: Number(dmId),
        itemName: dish?.itemName || "Item",
        isBase: Boolean(dish?.isBase),
        isSpecial: Boolean(dish?.isSpecial),
        qty,
        rate,
        amount: rate * qty,
      };
    });
  }, [selectedQuantities, menuItems]);

  const totalAmount = useMemo(
    () => orderItemsList.reduce((acc, it) => acc + it.amount, 0),
    [orderItemsList]
  );
  const totalQty = useMemo(
    () => orderItemsList.reduce((acc, it) => acc + it.qty, 0),
    [orderItemsList]
  );

  const isContractorOrVisitor = customer?.ctypeCode === "CNT" || customer?.ctypeCode === "VIS";
  const walletBalance = Number(customer?.walletBalance || 0);
  const hasInsufficientWallet = isContractorOrVisitor && totalAmount > walletBalance;

  // Step 3: Instant On-Spot Serve
  const handleConfirmServe = async () => {
    if (!customer?.customerId || totalQty === 0) return;
    if (hasInsufficientWallet) {
      setSubmitError(
        `Insufficient wallet balance. Required: ₹${totalAmount.toFixed(2)}, Available: ₹${walletBalance.toFixed(2)}`
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const payload = {
        customerId: customer.customerId,
        canteenId: canteenId || 1,
        serviceId: menuItems[0]?.serviceId || serviceId || 2,
        items: orderItemsList.map((it) => ({
          dayMenuId: it.dayMenuId,
          qty: it.qty,
        })),
      };

      const res = await kioskApi.counterWalkinServe(payload, staffToken);
      const data = res.data?.DATA || res.data;

      onClose();

      if (typeof onSuccess === "function") {
        try {
          onSuccess({
            bookNo: data?.bookNo || "WI-ONSPOT",
            customerName: customer.dispName,
            totalAmount,
            walletDeducted: isContractorOrVisitor ? totalAmount : 0,
          });
        } catch (callbackErr) {
          console.warn("Error running onSuccess callback:", callbackErr);
        }
      }
    } catch (err) {
      const msg = err.response?.data?.MESSAGE || err.message || "Failed to dispense on-spot food";
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Crucial guard: do not render modal when closed
  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 bg-slate-950/85 backdrop-blur-md select-none animate-fadeIn font-sans"
    >
      <div className="w-full max-w-4xl bg-[#070e24] border-2 border-amber-500/60 rounded-2xl p-2.5 sm:p-3 shadow-2xl flex flex-col h-[94vh] max-h-[96vh] overflow-hidden text-white">
        {/* Modal Top Bar */}
        <div className="pb-2 mb-2 border-b border-blue-900/40 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center text-amber-300 font-bold text-sm shrink-0">
              🍲
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white font-grotesk tracking-tight leading-tight">
                On-Spot Surplus Food Dispensing
              </h3>
              <p className="text-[10px] text-slate-400 font-mono">
                {!customer
                  ? "Step 1: Identify Customer (Tap Badge or Type ID)"
                  : `Step 2: Select Dishes for ${customer.dispName}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="w-8 h-8 rounded-xl bg-[#101e42] hover:bg-rose-950 hover:text-rose-300 border border-blue-900/60 text-slate-300 flex items-center justify-center font-bold text-sm transition-colors cursor-pointer active:scale-95 shrink-0"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* ================================================================= */}
        {/* STEP 1: Customer Lookup (2-Column Landscape Split)                 */}
        {/* ================================================================= */}
        {!customer ? (
          <div className="flex-1 flex gap-2.5 sm:gap-3 min-h-0">
            {/* Left Column: Customer ID & RFID Status (~36% Width) */}
            <div className="w-[36%] bg-[#0d1838] border-2 border-amber-500/40 rounded-2xl p-3 flex flex-col justify-between shadow-2xl relative">
              <div>
                <h4 className="text-base font-black text-white tracking-tight font-grotesk">
                  Identify Customer
                </h4>
                <p className="text-[11px] text-slate-400 font-mono mb-2">
                  Tap Smart Card or Enter ID
                </p>

                {/* Error Banner */}
                {customerError && (
                  <div
                    role="alert"
                    className="mb-2 p-2 rounded-xl bg-rose-950/90 border border-rose-500 text-rose-200 text-[11px] font-bold text-center font-mono break-words leading-snug"
                  >
                    {customerError}
                  </div>
                )}

                {/* RFID Reader Status Graphic */}
                <div className="my-1.5 p-2 rounded-xl bg-[#091126] border border-blue-900/50 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-amber-500/10 border border-amber-400/50 flex items-center justify-center shrink-0">
                    <span className="text-base">💳</span>
                  </div>
                  <div className="text-[10px] text-slate-300 font-mono leading-tight">
                    <span className="text-amber-300 font-bold block">RFID Scanner Ready</span>
                    <span>Tap badge on reader anytime</span>
                  </div>
                </div>

                {/* Identification Input */}
                <div className="mt-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block mb-1">
                    Staff ID / Employee Code
                  </label>
                  <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#091126] border-2 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.3)]">
                    <span className="text-amber-400 text-xs">🔍</span>
                    <input
                      ref={inputRef}
                      type="text"
                      value={customerQuery}
                      inputMode="none"
                      readOnly
                      placeholder="e.g. EMP001 / TAP CARD"
                      className="w-full bg-transparent text-xs sm:text-sm font-mono font-bold text-white placeholder:text-slate-600 outline-none select-none tracking-wider"
                    />
                    {customerQuery && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setCustomerQuery("")}
                        className="p-0.5 text-slate-400 hover:text-rose-400 text-xs font-bold font-mono"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs active:scale-95 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleLookupCustomer}
                  disabled={customerLoading || !customerQuery.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 active:scale-95 disabled:opacity-40 text-slate-950 font-black text-xs uppercase tracking-wide font-grotesk shadow-lg shadow-amber-500/20 flex items-center justify-center gap-1 cursor-pointer"
                >
                  {customerLoading ? "Searching..." : "Identify ➔"}
                </button>
              </div>
            </div>

            {/* Right Column: Embedded Virtual Keyboard (~64% Width) */}
            <div className="w-[64%] bg-[#0d1838] border-2 border-amber-500/40 rounded-2xl p-2 sm:p-2.5 flex flex-col justify-between shadow-2xl">
              <VirtualKeyboard
                onChar={(char) => setCustomerQuery((prev) => (prev + char).toUpperCase())}
                onBackspace={() => setCustomerQuery((prev) => prev.slice(0, -1))}
                onSpace={() => setCustomerQuery((prev) => prev + " ")}
                onClear={() => setCustomerQuery("")}
                onSubmit={handleLookupCustomer}
                submitLabel="Enter"
                submitDisabled={customerLoading || !customerQuery.trim()}
                defaultUppercase={true}
                showClear={true}
              />
            </div>
          </div>
        ) : (
          /* ================================================================= */
          /* STEP 2: Dishes Selection & Cart Dispense (2-Column Landscape Split) */
          /* ================================================================= */
          <div className="flex-1 flex gap-2.5 sm:gap-3 min-h-0">
            {/* Left Column: Customer Profile & Dispense Controls (~36% Width) */}
            <div className="w-[36%] bg-[#0d1838] border-2 border-amber-500/40 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between shadow-2xl relative">
              <div>
                {/* Customer Identity Block */}
                <div className="flex items-center gap-2 pb-2 mb-2 border-b border-blue-900/50">
                  <div className="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-cyan-300 font-black text-xs shrink-0">
                    {customer.dispName ? customer.dispName[0].toUpperCase() : "C"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700">
                        {customer.ctypeName || customer.ctypeCode}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 truncate">
                        ID: {customer.loginId}
                      </span>
                    </div>
                    <h4 className="text-xs sm:text-sm font-black text-white font-grotesk tracking-tight leading-tight truncate">
                      {customer.dispName}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomer(null);
                      setCustomerQuery("");
                      setMenuItems([]);
                      setSelectedQuantities({});
                      setSearchQuery("");
                      setIsReviewing(false);
                      setSubmitError(null);
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-mono font-bold border border-slate-700 shrink-0 cursor-pointer"
                    title="Switch to another customer"
                  >
                    Change
                  </button>
                </div>

                {/* Wallet Balance & Benefit Status */}
                <div className="p-2 rounded-xl bg-[#091126] border border-blue-900/50 mb-2">
                  {isContractorOrVisitor ? (
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-400">Wallet Balance:</span>
                      <span className={`font-black ${walletBalance < totalAmount ? "text-rose-400" : "text-emerald-400"}`}>
                        ₹{walletBalance.toFixed(2)}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] font-mono text-emerald-400 font-bold flex items-center gap-1">
                      <span>✓ Subsidized Meal Benefit</span>
                    </div>
                  )}
                </div>

                {/* Selected Items Mini Receipt */}
                <div className="p-2 rounded-xl bg-[#091126] border border-amber-500/30 mb-2 max-h-[120px] overflow-y-auto">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 font-mono mb-1 flex items-center justify-between">
                    <span>Order Tray</span>
                    <span>{totalQty} items</span>
                  </div>
                  {orderItemsList.length === 0 ? (
                    <div className="text-[11px] text-slate-500 italic font-mono text-center py-2">
                      Tap + on dishes to add
                    </div>
                  ) : (
                    <div className="divide-y divide-blue-900/40">
                      {orderItemsList.map((item) => (
                        <div key={item.dayMenuId} className="py-1 flex items-center justify-between text-[11px] font-mono">
                          <span className="text-slate-200 truncate pr-1">
                            {item.itemName} × {item.qty}
                          </span>
                          <span className="text-cyan-400 font-bold shrink-0">
                            ₹{item.amount.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Total Due Banner */}
                <div className="p-2 rounded-xl bg-[#091126] border border-blue-900/50 flex items-center justify-between text-xs font-mono mb-1">
                  <span className="text-slate-300 font-bold uppercase">Total Due:</span>
                  <span className="text-base font-black text-amber-400">
                    ₹{totalAmount.toFixed(2)}
                  </span>
                </div>

                {/* Errors */}
                {hasInsufficientWallet && (
                  <div className="p-1.5 rounded-xl bg-rose-950/80 border border-rose-600 text-rose-200 text-[10px] font-bold font-mono text-center">
                    ⚠️ Insufficient wallet balance
                  </div>
                )}
                {submitError && (
                  <div className="p-1.5 rounded-xl bg-rose-950/80 border border-rose-600 text-rose-200 text-[10px] font-bold font-mono text-center">
                    {submitError}
                  </div>
                )}
              </div>

              {/* Bottom Dispense Actions */}
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs active:scale-95 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmServe}
                  disabled={submitting || totalQty === 0 || hasInsufficientWallet}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 active:scale-95 disabled:opacity-40 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-1 cursor-pointer transition-all"
                >
                  {submitting ? "Dispensing..." : `Dispense Now (${totalQty}) ✓`}
                </button>
              </div>
            </div>

            {/* Right Column: Dish Selection Tray (~64% Width) */}
            <div className="w-[64%] bg-[#0d1838] border-2 border-amber-500/40 rounded-2xl p-2.5 flex flex-col justify-between shadow-2xl">
              {/* Category Pills & Quick Filter Bar */}
              <div className="flex items-center justify-between pb-2 mb-1 border-b border-blue-900/40 shrink-0">
                <span className="text-xs font-bold text-slate-300 font-mono">
                  Today's Surplus Dishes
                </span>
                <span className="text-[10px] font-mono text-cyan-300/80 px-2 py-0.5 rounded-md bg-[#091126] border border-blue-900/60">
                  {customer.ctypeCode === "PRM" ? "Permanent Tier" : "Commercial Tier"}
                </span>
              </div>

              {/* Dish List Scroll Area */}
              <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2">
                {menuLoading ? (
                  <div className="py-12 text-center text-slate-400 text-xs font-mono">
                    Loading surplus menu dishes...
                  </div>
                ) : filteredMenuItems.length === 0 ? (
                  <div className="py-10 text-center text-slate-400 text-xs font-mono">
                    No published dishes available for this meal slot.
                  </div>
                ) : (
                  filteredMenuItems.map((dish) => {
                    const qty = selectedQuantities[dish.dayMenuId] || 0;
                    return (
                      <div
                        key={dish.dayMenuId}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                          qty > 0
                            ? "bg-[#091126] border-amber-500/60 shadow-md ring-1 ring-amber-500/30"
                            : "bg-[#091126]/60 border-blue-900/40 hover:border-blue-800"
                        }`}
                      >
                        <div className="flex-1 pr-2">
                          <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span>{dish.itemName}</span>
                            {dish.isBase && (
                              <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                Base
                              </span>
                            )}
                            {dish.isSpecial && (
                              <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                Special
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-mono font-bold text-cyan-400 mt-0.5">
                            {Number(dish.price) > 0 ? `₹${Number(dish.price).toFixed(2)}` : "Subsidised (₹0.00)"}
                          </div>
                        </div>

                        {/* Tactile Touch Steppers */}
                        <div className="flex items-center gap-1.5 bg-[#0d1a38] p-1 rounded-xl border border-blue-900/60 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(dish.dayMenuId, -1)}
                            disabled={qty === 0}
                            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-sm disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer active:scale-90 transition-all"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-mono font-black text-xs text-white">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(dish.dayMenuId, 1)}
                            className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm cursor-pointer active:scale-90 transition-all shadow"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState, useEffect } from "react";
import { getActiveCanteens } from "../../dayslot/api/daySlotsApi";
import { useAuth } from "../../../hooks/useAuth";
import { formatDateISO } from "../../../utils/date";
import { DateInput } from "../../../components/ui/DateInput";

export default function CanteenDateSelector({ onContextChange }) {
  const { customer, user, activeCanteenId } = useAuth();
  const [canteens, setCanteens] = useState([]);
  const [selectedCanteen, setSelectedCanteen] = useState("");
  const [syncedPreferredId, setSyncedPreferredId] = useState(null);
  
  // Default to tomorrow (local/IST calendar date, not UTC)
  const getTomorrowDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return formatDateISO(d);
  };
  const [selectedDate, setSelectedDate] = useState(getTomorrowDate());

  useEffect(() => {
    async function loadCanteens() {
      try {
        const canteenData = await getActiveCanteens();
        setCanteens(canteenData || []);
        
        // Auto-select preferred canteen (personal default canteen, active workspace, or first available)
        const preferredId = user?.DEFAULTCANTEENID || customer?.DEFAULTCANTEENID || activeCanteenId;
        if (canteenData && canteenData.length > 0) {
          const matched = preferredId ? canteenData.find((c) => c.CANTEENID === Number(preferredId)) : null;
          if (!selectedCanteen || (preferredId && Number(preferredId) !== Number(syncedPreferredId))) {
            setSelectedCanteen(matched ? matched.CANTEENID : canteenData[0].CANTEENID);
            if (preferredId) setSyncedPreferredId(Number(preferredId));
          }
        }
      } catch (err) {
        console.error("Failed to load canteens", err);
      }
    }
    loadCanteens();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCanteenId, customer?.DEFAULTCANTEENID, user?.DEFAULTCANTEENID]);

  // Trigger parent update whenever context changes
  useEffect(() => {
    if (selectedCanteen && selectedDate) {
      onContextChange({ canteenId: selectedCanteen, serviceDate: selectedDate });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCanteen, selectedDate]);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-6">
      <div className="p-4 sm:p-6 bg-slate-50 flex flex-col md:flex-row gap-4 items-end">
        <div className="w-full md:flex-1">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Select Canteen</label>
          <select
            value={selectedCanteen}
            onChange={(e) => setSelectedCanteen(e.target.value)}
            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all"
          >
            <option value="" disabled>Select Canteen...</option>
            {canteens.map((c) => (
              <option key={c.CANTEENID} value={c.CANTEENID}>{c.CANTEENNAME}</option>
            ))}
          </select>
        </div>
        <div className="w-full md:flex-1">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Service Date</label>
          <DateInput
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            min={new Date().toISOString().split("T")[0]}
            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all"
          />
        </div>
      </div>
    </div>
  );
}

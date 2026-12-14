import { useNavigate } from "react-router-dom";
import OfficialBookingForm from "../components/OfficialBookingForm";
import { SparklesIcon, ArrowLeftIcon } from "@heroicons/react/24/outline";
import PageHeader from "../../../components/common/PageHeader";

export default function OfficialBookingPage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-500">
      {/* ISRO Space Blue Hero Banner */}
      <PageHeader
        pageKey="official-booking"
        icon={SparklesIcon}
        actions={
          <button
            onClick={() => navigate("/my-official-bookings")}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Back to My Bookings</span>
          </button>
        }
      />

      <OfficialBookingForm onSuccess={() => navigate("/my-official-bookings")} />
    </div>
  );
}

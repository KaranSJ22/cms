import { useState } from "react";
import { useDaySlots } from "../hooks/useDaySlots";
import DaySlotsTable from "../components/DaySlotsTable";
import DaySlotForm from "../components/DaySlotForm";
import PageHeader from "../../../components/common/PageHeader";

export default function DaySlotsPage() {
  const { daySlots, loading, error, pagination, setPage, setPageSize, addDaySlot, editDaySlot } = useDaySlots();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleOpenAddForm = () => {
    setEditingSlot(null);
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (slot) => {
    setEditingSlot(slot);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingSlot(null);
  };

  const handleSubmit = async (formData) => {
    setIsSubmitting(true);
    const success = editingSlot
      ? await editDaySlot(editingSlot.DAYSLOTID, formData)
      : await addDaySlot(formData);
    setIsSubmitting(false);

    if (success) {
      handleCloseForm();
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header aligned with ISRO Space Blue / Saffron design */}
      <PageHeader
        badge="MENU PLANNING & CATALOG"
        badgeVariant="orange"
        title="Day Slots"
        subtitle="Schedule services for specific canteens on specific dates."
        actions={
          <button
            onClick={handleOpenAddForm}
            className="shrink-0 px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-medium rounded-xl shadow-lg shadow-orange-500/25 transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14" />
              <path d="M12 5v14" />
            </svg>
            Add Day Slot
          </button>
        }
      />

      {/* Main Content Area */}
      <div>
        {error && (
          <div className="mb-6 p-4 bg-rose-50/80 text-rose-700 border border-rose-200 rounded-xl flex items-start gap-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mt-0.5 shrink-0 text-rose-500"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" x2="12" y1="8" y2="12" />
              <line x1="12" x2="12.01" y1="16" y2="16" />
            </svg>
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        {loading ? (
          <div className="py-12 flex justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 rounded-full border-4 border-slate-200 border-t-orange-500 animate-spin"></div>
              <p className="text-sm text-slate-500 font-medium">
                Loading day slots...
              </p>
            </div>
          </div>
        ) : (
          <DaySlotsTable
            daySlots={daySlots}
            onEdit={handleOpenEditForm}
            pagination={pagination}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )}
      </div>

      {/* Form Modal */}
      {isFormOpen && (
        <DaySlotForm
          initialData={editingSlot}
          onSubmit={handleSubmit}
          onCancel={handleCloseForm}
          isSubmitting={isSubmitting}
        />
      )}
    </div>
  );
}

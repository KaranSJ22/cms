import { useState, useEffect, useCallback, useMemo } from "react";
import { PrinterIcon, XMarkIcon, ArrowPathIcon } from "@heroicons/react/24/outline";
import { getBookingPrintReport } from "../api/bookingApi";
import { ORG_BRANDING } from "../../../config/siteContent";
import { formatDate, formatDateTime } from "../../../utils/date";
import { DateInput } from "../../../components/ui/DateInput";

const STATUS_MODES = [
  { key: "CRT", label: "Confirmed Only (CRT)", description: "Pending / active confirmed bookings" },
  { key: "SRV,NOS", label: "Served & No-Show (SRV + NOS)", description: "Completed service & no-show summary" },
  { key: "SRV", label: "Served Only (SRV)", description: "Dispensed meals only" },
  { key: "NOS", label: "No-Show Only (NOS)", description: "Unclaimed bookings only" },
];

function formatShortDate(dateStr) {
  if (!dateStr) return "-";
  return formatDate(String(dateStr).slice(0, 10));
}

function formatGeneratedIST(isoStr) {
  const dt = isoStr ? new Date(isoStr) : new Date();
  if (Number.isNaN(dt.getTime())) return "-";
  return formatDateTime(dt);
}

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getStatusModeLabel(code) {
  const found = STATUS_MODES.find((m) => m.key === code);
  return found ? found.label : code;
}

/**
 * Collapses item-level report rows to one row per employee, merging unique
 * booking dates and combining item short names with quantities in one cell.
 */
function groupReportRows(rows = []) {
  const byEmployee = new Map();

  for (const row of rows) {
    const key =
      row.CUSTOMERID != null
        ? `cid:${row.CUSTOMERID}`
        : `emp:${row.EMPLOYEECODE || "-"}|${row.EMPLOYEENAME || ""}`;

    let group = byEmployee.get(key);
    if (!group) {
      group = {
        key,
        EMPLOYEECODE: row.EMPLOYEECODE || "-",
        EMPLOYEENAME: row.EMPLOYEENAME || "-",
        dates: new Set(),
        items: new Map(),
        TOTALQTY: 0,
      };
      byEmployee.set(key, group);
    }

    const formattedDate = formatShortDate(row.BOOKINGDATE);
    if (formattedDate && formattedDate !== "-") {
      group.dates.add(formattedDate);
    }

    const shortName = String(row.SHORTNAME || row.ITEMNAME || "-").trim() || "-";
    const qty = Number(row.QUANTITY || 0);
    group.items.set(shortName, (group.items.get(shortName) || 0) + qty);
    group.TOTALQTY += qty;
  }

  return Array.from(byEmployee.values()).map((group) => {
    const itemEntries = Array.from(group.items.entries());
    const ITEMTEXT =
      itemEntries.length === 1
        ? itemEntries[0][0]
        : itemEntries.map(([name, qty]) => `${name} (${qty})`).join(", ");

    return {
      key: group.key,
      EMPLOYEECODE: group.EMPLOYEECODE,
      EMPLOYEENAME: group.EMPLOYEENAME,
      BOOKINGDATES: Array.from(group.dates).join(", ") || "-",
      ITEMTEXT,
      TOTALQTY: group.TOTALQTY,
    };
  });
}

export default function BookingPrintReportModal({
  isOpen,
  onClose,
  canteenId,
  initialServiceId = "",
  initialDate,
  initialStatusFilter = "CRT",
  services = [],
}) {
  const defaultStatus =
    initialStatusFilter === "SRV" || initialStatusFilter === "NOS" ? "SRV,NOS" : "CRT";

  const [fromDate, setFromDate] = useState(initialDate || "");
  const [toDate, setToDate] = useState(initialDate || "");
  const [serviceId, setServiceId] = useState(initialServiceId || "");
  const [statusCodes, setStatusCodes] = useState(defaultStatus);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setFromDate(initialDate || "");
      setToDate(initialDate || "");
      setServiceId(initialServiceId || "");
      setStatusCodes(
        initialStatusFilter === "SRV" || initialStatusFilter === "NOS" ? "SRV,NOS" : "CRT"
      );
    }
  }, [isOpen, initialDate, initialServiceId, initialStatusFilter]);

  const fetchReport = useCallback(async () => {
    if (!isOpen || !canteenId || !fromDate) return;
    setLoading(true);
    setError("");
    try {
      const data = await getBookingPrintReport({
        canteenId: Number(canteenId),
        ...(serviceId ? { serviceId: Number(serviceId) } : {}),
        fromDate,
        toDate: toDate || fromDate,
        statusCodes,
      });
      setReport(data);
    } catch (err) {
      setError(
        err.response?.data?.MESSAGE || err.message || "Failed to generate booking report."
      );
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [isOpen, canteenId, serviceId, fromDate, toDate, statusCodes]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const groupedRows = useMemo(
    () => groupReportRows(report?.ROWS || []),
    [report?.ROWS]
  );

  const handlePrint = () => {
    if (!report) return;
    const { META } = report;
    const generatedText = formatGeneratedIST(META.GENERATEDAT);
    const periodText = `${formatShortDate(META.FROMDATE)} to ${formatShortDate(META.TODATE)}`;
    const statusLabel = getStatusModeLabel(META.STATUSCODES);

    const rowsHtml = groupedRows.length
      ? groupedRows
          .map(
            (r) => `
          <tr>
            <td>${escapeHtml(r.EMPLOYEECODE)}</td>
            <td>${escapeHtml(r.EMPLOYEENAME)}</td>
            <td>${escapeHtml(r.BOOKINGDATES)}</td>
            <td>${escapeHtml(r.ITEMTEXT)}</td>
            <td>${escapeHtml(r.TOTALQTY)}</td>
            <td></td>
          </tr>
        `
          )
          .join("")
      : `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:24px;">No matching bookings found for this criteria.</td></tr>`;

    const printHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Booking Report - ${escapeHtml(META.LOCATION)} (${escapeHtml(periodText)})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #1e293b;
      margin: 0;
      padding: 0;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      text-align: center;
      padding-bottom: 12px;
      border-bottom: 2px solid #94a3b8;
      margin-bottom: 14px;
    }
    .brand {
      font-size: 22px;
      font-weight: 700;
      color: #334155;
      margin: 0;
    }
    .org {
      font-size: 11px;
      color: #64748b;
      margin: 3px 0 6px;
    }
    .title {
      font-size: 14px;
      font-weight: 700;
      color: #334155;
      margin: 0;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px 16px;
      font-size: 11px;
      color: #334155;
      margin-bottom: 14px;
    }
    .meta-row span strong {
      font-weight: 700;
      color: #0f172a;
    }
    .status-line {
      font-size: 10.5px;
      color: #475569;
      margin: -8px 0 12px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 16px;
    }
    .kpi-card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 14px 16px;
      text-align: center;
      background: #ffffff;
    }
    .kpi-val {
      font-size: 22px;
      font-weight: 700;
      color: #334155;
      line-height: 1.1;
    }
    .kpi-label {
      font-size: 11px;
      color: #64748b;
      margin-top: 4px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 7px 9px;
      text-align: left;
      vertical-align: middle;
    }
    th {
      background-color: #f8fafc;
      font-weight: 700;
      color: #1e293b;
      font-size: 11px;
    }
    td.num, th.num {
      text-align: left;
    }
    .col-code { width: 12%; }
    .col-name { width: 23%; }
    .col-date { width: 14%; }
    .col-item { width: 24%; }
    .col-qty  { width: 9%; }
    .col-sign { width: 18%; }
    .footer {
      margin-top: 18px;
      padding-top: 10px;
      border-top: 1px solid #cbd5e1;
      text-align: center;
      font-size: 10px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1 class="brand">${escapeHtml(ORG_BRANDING.appName)}</h1>
    <div class="org">${escapeHtml(ORG_BRANDING.centreHeaderLine)}</div>
    <h2 class="title">Booking Report</h2>
  </div>

  <div class="meta-row">
    <span><strong>Location:</strong> ${escapeHtml(META.LOCATION)}</span>
    <span><strong>Type:</strong> ${escapeHtml(META.SERVNAME)}</span>
    <span><strong>Period:</strong> ${escapeHtml(periodText)}</span>
    <span><strong>Generated:</strong> ${escapeHtml(generatedText)}</span>
  </div>
  <div class="status-line"><strong>Booking Status Filter:</strong> ${escapeHtml(statusLabel)}</div>

  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-val">${escapeHtml(META.TOTALBOOKINGS)}</div>
      <div class="kpi-label">Total Bookings</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val">${escapeHtml(META.TOTALQUANTITY)}</div>
      <div class="kpi-label">Total Quantity</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="col-code">Employee<br/>Code</th>
        <th class="col-name">Employee Name</th>
        <th class="col-date">Booking<br/>Date</th>
        <th class="col-item">Item</th>
        <th class="col-qty">Quantity</th>
        <th class="col-sign">Sign</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="footer">
    Generated by: ${escapeHtml(String(META.GENERATEDBY || "").toUpperCase())} | ${escapeHtml(ORG_BRANDING.maintainerCredit)}
  </div>
</body>
</html>`;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(printHtml);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 150);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Modal Controls */}
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold font-grotesk">Print Booking Report</h3>
            <p className="text-xs text-slate-400">
              Select status mode, date range, or service before printing / saving as PDF.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchReport}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={loading || !report}
              className="px-4 py-1.5 rounded-lg text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <PrinterIcon className="w-4 h-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              title="Close"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Report Parameter Controls */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold uppercase text-[0.65rem] text-slate-500 mb-1">
              Report Status Mode
            </label>
            <select
              value={statusCodes}
              onChange={(e) => setStatusCodes(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
            >
              {STATUS_MODES.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold uppercase text-[0.65rem] text-slate-500 mb-1">
              Service
            </label>
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-medium text-slate-800"
            >
              <option value="">All Services</option>
              {services.map((s) => (
                <option key={s.SERVICEID} value={s.SERVICEID}>
                  {s.SERVNAME}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold uppercase text-[0.65rem] text-slate-500 mb-1">
              From Date
            </label>
            <DateInput
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                if (toDate && e.target.value > toDate) {
                  setToDate(e.target.value);
                }
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-[0.65rem] text-slate-500 mb-1">
              To Date
            </label>
            <DateInput
              value={toDate}
              min={fromDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>

        {/* Visual Print Preview Canvas */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-200/70">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs mb-4">
              {error}
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-xl p-16 text-center text-slate-500 text-sm shadow-sm">
              Generating Booking Report...
            </div>
          ) : report ? (
            <div className="bg-white max-w-4xl mx-auto p-8 rounded-lg shadow-sm border border-slate-300 text-slate-800">
              {/* Centered Brand Header */}
              <div className="text-center pb-3 border-b-2 border-slate-400 mb-4">
                <h1 className="text-2xl font-bold text-slate-700">{ORG_BRANDING.appName}</h1>
                <p className="text-xs text-slate-500 mt-0.5">{ORG_BRANDING.centreHeaderLine}</p>
                <h2 className="text-sm font-bold text-slate-700 mt-1">Booking Report</h2>
              </div>

              {/* Metadata Strip */}
              <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-700 mb-2">
                <span>
                  <strong className="text-slate-900">Location:</strong> {report.META.LOCATION}
                </span>
                <span>
                  <strong className="text-slate-900">Type:</strong> {report.META.SERVNAME}
                </span>
                <span>
                  <strong className="text-slate-900">Period:</strong>{" "}
                  {formatShortDate(report.META.FROMDATE)} to {formatShortDate(report.META.TODATE)}
                </span>
                <span>
                  <strong className="text-slate-900">Generated:</strong>{" "}
                  {formatGeneratedIST(report.META.GENERATEDAT)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mb-4">
                <strong>Booking Status Filter:</strong> {getStatusModeLabel(report.META.STATUSCODES)}
              </div>

              {/* KPI Boxes */}
              <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="border border-slate-300 rounded-xl py-3.5 px-4 text-center">
                  <div className="text-2xl font-bold text-slate-700">
                    {report.META.TOTALBOOKINGS}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">Total Bookings</div>
                </div>
                <div className="border border-slate-300 rounded-xl py-3.5 px-4 text-center">
                  <div className="text-2xl font-bold text-slate-700">
                    {report.META.TOTALQUANTITY}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">Total Quantity</div>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-800 font-bold">
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-[12%]">
                        Employee Code
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-[23%]">
                        Employee Name
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-[14%]">
                        Booking Date
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-[24%]">
                        Item
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-[9%]">
                        Quantity
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-[18%]">
                        Sign
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="border border-slate-300 px-4 py-8 text-center text-slate-500"
                        >
                          No matching bookings found for the selected canteen, service, date, and status.
                        </td>
                      </tr>
                    ) : (
                      groupedRows.map((row) => (
                        <tr key={row.key}>
                          <td className="border border-slate-300 px-2.5 py-1.5 font-mono text-[11px]">
                            {row.EMPLOYEECODE}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5">
                            {row.EMPLOYEENAME}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5">
                            {row.BOOKINGDATES}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5">
                            {row.ITEMTEXT}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5">
                            {row.TOTALQTY}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5" />
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer */}
              <div className="mt-6 pt-3 border-t border-slate-300 text-center text-[11px] text-slate-500">
                Generated by: {String(report.META.GENERATEDBY || "").toUpperCase()} | {ORG_BRANDING.maintainerCredit}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   BOOKING_WRITE_PROCEDURES.sql  —  Sybase ASE 16
   Covers Walk-in Visitor Registration and Walk-in Serving Operations
   ============================================================ */

USE CMS_DB
GO

/* ============================================================
   CMSWALKINREGISTERVISITOR — Atomic Walk-in visitor onboarding
   ============================================================ */



/* ============================================================
   CMSWALKINSERVE — Direct Atomic Walk-In Serving & Billing
   ============================================================ */



/* ============================================================
   CMSADDBOOKINGITEM
   Granular Item Addition to Existing Booking
   ============================================================ */



/* ============================================================
   CMSUPDBOOKINGITEMQTY
   Granular Item Quantity Update on Existing Booking
   ============================================================ */



/* ============================================================
   CMSCANCELBOOKINGITEM
   Granular Item Cancellation from Existing Booking
   ============================================================ */



/* ============================================================
   CMSCANCELBOOK
   Cancels a booking with wallet refund and cutoff enforcement
   ============================================================ */



/* ============================================================
   CMSSERVEBOOK
   Marks a booking as served
   ============================================================ */



/* ============================================================
   CMSSERVEBOOKITEM
   Marks an individual booking item as served.
   If all active items are served, finalizes booking header as Served.
   ============================================================ */



/* ============================================================
   CMSNOSHOWSINGLEBOOK
   Marks an individual booking as No-Show
   ============================================================ */



/* ============================================================
   CMSTOGGLEKIOSK
   Live toggle for kiosk availability
   ============================================================ */


/*
   Booking procedures ported to ASE Transact-SQL.

   CMSADDBOOK, CMSUPDBOOKITEM, and CMSADDBOOKWEEKLY accept VARCHAR(8000) JSON strings.
   See database_sybase/procedures/booking/README.md for the payload contract.
*/
GO


/* Creates a booking header and all requested items atomically. */

/* Replaces all items on an editable booking and applies the wallet delta. */

/* Creates one pre-booking per day-service group in one transaction. */

/* End-of-day no-show batch. Scalar inputs. */

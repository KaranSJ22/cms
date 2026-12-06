/*
   Booking procedures ported to ASE Transact-SQL.

   CMSADDBOOK, CMSUPDBOOKITEM, and CMSADDBOOKWEEKLY accept VARCHAR(8000) JSON strings.
   See database_sybase/procedures/booking/README.md for the payload contract.
*/

USE CMS_DB
GO


/* Creates a booking header and all requested items atomically. */

/* Replaces all items on an editable booking and applies the wallet delta. */

/* Creates one pre-booking per day-service group in one transaction. */

/* End-of-day no-show batch. Scalar inputs. */

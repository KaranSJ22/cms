/* ============================================================
   FILE    : SEED_STATUS.sql
   ENGINE  : SAP Sybase ASE 16
   PURPOSE : Seeds CMS_STATUS via dbo.CMSADDSTATUS / dbo.CMSUPDSTATUS.
   NOTES   : Idempotent — safe to run on fresh or existing databases
             without violating FK constraints (no TRUNCATE TABLE).
   ============================================================ */

USE CMS_DB
GO

IF OBJECT_ID('dbo.TMP_SEED_ONE_STATUS') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_ONE_STATUS
GO

CREATE PROCEDURE dbo.TMP_SEED_ONE_STATUS
    @PSTATUSID   INT,
    @PSTATUSCODE VARCHAR(10),
    @PSTATUSNAME VARCHAR(50),
    @PSTATUSGRP  VARCHAR(30),
    @PDESCR      VARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON
    IF EXISTS (SELECT 1 FROM dbo.CMS_STATUS WHERE STATUSID = @PSTATUSID)
        EXEC dbo.CMSUPDSTATUS @PSTATUSID, @PSTATUSNAME, @PSTATUSGRP, @PDESCR
    ELSE
        EXEC dbo.CMSADDSTATUS @PSTATUSID, @PSTATUSCODE, @PSTATUSNAME, @PSTATUSGRP, @PDESCR
END
GO

-- System State (10-19)
EXEC dbo.TMP_SEED_ONE_STATUS 10, 'ACT', 'Active', 'SYS', 'System object is active and available'
EXEC dbo.TMP_SEED_ONE_STATUS 11, 'DIS', 'Disabled', 'SYS', 'System object is disabled'

-- Menu Approval Workflow (20-29)
EXEC dbo.TMP_SEED_ONE_STATUS 20, 'DRF', 'Draft', 'MENU_APPR', 'Menu is being prepared'
EXEC dbo.TMP_SEED_ONE_STATUS 21, 'PEN', 'Pending Approval', 'MENU_APPR', 'Submitted to manager'
EXEC dbo.TMP_SEED_ONE_STATUS 22, 'APR', 'Approved', 'MENU_APPR', 'Menu is finalized'
EXEC dbo.TMP_SEED_ONE_STATUS 23, 'REJ', 'Rejected', 'MENU_APPR', 'Sent back for changes'

-- Booking Lifecycle (30-39)
EXEC dbo.TMP_SEED_ONE_STATUS 30, 'CRT', 'Created', 'BOOKING', 'Booking confirmed'
EXEC dbo.TMP_SEED_ONE_STATUS 32, 'SRV', 'Served', 'BOOKING', 'Item delivered to customer'
EXEC dbo.TMP_SEED_ONE_STATUS 33, 'CAN', 'Cancelled', 'BOOKING', 'Cancelled by customer or admin'
EXEC dbo.TMP_SEED_ONE_STATUS 34, 'NOS', 'No Show', 'BOOKING', 'Time elapsed without claiming'

-- Official Bookings (35-38, 61-63)
EXEC dbo.TMP_SEED_ONE_STATUS 35, 'SUB', 'Submitted', 'OFF_BOOK', 'Official booking submitted, pending approver'
EXEC dbo.TMP_SEED_ONE_STATUS 36, 'PENMGR', 'Pending Manager', 'OFF_BOOK', 'Approved by approver, pending canteen manager'
EXEC dbo.TMP_SEED_ONE_STATUS 37, 'CNF', 'Confirmed', 'OFF_BOOK', 'Confirmed by canteen manager'
EXEC dbo.TMP_SEED_ONE_STATUS 38, 'REJ', 'Rejected', 'OFF_BOOK', 'Rejected by approver or manager'
EXEC dbo.TMP_SEED_ONE_STATUS 61, 'RDY', 'Ready for Dispatch', 'OFF_BOOK', 'Packed and ready for delivery runner'
EXEC dbo.TMP_SEED_ONE_STATUS 62, 'DISP', 'Dispatched', 'OFF_BOOK', 'Dispatched / In transit to event venue'
EXEC dbo.TMP_SEED_ONE_STATUS 63, 'DELV', 'Delivered', 'OFF_BOOK', 'Delivered and fulfilled at event venue'

-- Wallet Transactions (40-49)
EXEC dbo.TMP_SEED_ONE_STATUS 40, 'DEP', 'Deposit', 'WALLET_TXN', 'Funds added to wallet'
EXEC dbo.TMP_SEED_ONE_STATUS 41, 'WTH', 'Withdrawal', 'WALLET_TXN', 'Funds withdrawn/refunded to user'
EXEC dbo.TMP_SEED_ONE_STATUS 42, 'HLD', 'Hold', 'WALLET_TXN', 'Funds locked for advance booking'
EXEC dbo.TMP_SEED_ONE_STATUS 43, 'REL', 'Release', 'WALLET_TXN', 'Funds unlocked due to cancellation'
EXEC dbo.TMP_SEED_ONE_STATUS 44, 'DBT', 'Debit', 'WALLET_TXN', 'Funds permanently deducted for served meal or no-show'

-- Wallet Withdraw Requests (50-59)
EXEC dbo.TMP_SEED_ONE_STATUS 50, 'REQ', 'Requested', 'WITHDRAW_REQ', 'Withdrawal requested by user'
EXEC dbo.TMP_SEED_ONE_STATUS 51, 'COM', 'Completed', 'WITHDRAW_REQ', 'Withdrawal processed and completed'
EXEC dbo.TMP_SEED_ONE_STATUS 52, 'REJ', 'Rejected', 'WITHDRAW_REQ', 'Withdrawal request rejected'
EXEC dbo.TMP_SEED_ONE_STATUS 53, 'CAN', 'Cancelled', 'WITHDRAW_REQ', 'Withdrawal request cancelled by user'
GO

DROP PROCEDURE dbo.TMP_SEED_ONE_STATUS
GO

PRINT 'SEED_STATUS completed successfully.'
GO

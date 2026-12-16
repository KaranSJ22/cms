/* ============================================================
   FILE    : OFFICIAL_READ_PROCEDURES.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   DOMAIN  : Official Catering & Meal Requests (Read Operations)
   PROCEDURES:
     1.  CMSOFFLISTSERVICES     — List official services for canteen
     2.  CMSOFFGETSERVICE      — Service details with combos & items
     3.  CMSOFFLISTMENUITEMS    — Active menu items with official pricing
     4.  CMSOFFLISTLEVELMAPS    — List employee band to tier mappings
     5.  CMSOFFGETAPPROVERS     — Eligible approvers for tier level
     6.  CMSOFFGETBOOKING       — Complete booking details, dishes & audit trail
     7.  CMSOFFLISTMYBOOKINGS   — Employee's official request bookings
     8.  CMSOFFLISTASSIGNEDAPPR — Pending requests assigned to approver
     9.  CMSOFFLISTMGRPENDING   — Pending requests awaiting canteen manager
     10. CMSOFFLISTCONFIRMED    — Confirmed bookings for event schedule
     11. CMSOFFGETKITCHENPREP   — Daily kitchen preparation aggregates
     12. CMSOFFGETBOOKINGHEADER — Booking header for validation & RBAC
     13. CMSOFFGETSERVICEHEADER — Service header for validation & RBAC
     14. CMSOFFGETCOMBOHEADER   — Combo header for validation & RBAC
   ============================================================ */

USE CMS_DB
GO

/* ============================================================
   1. CMSOFFLISTSERVICES — List Official Services for Canteen
   Returns one tagged result set containing SERVICE, COMBO, and ITEM rows.
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFLISTSERVICES') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLISTSERVICES
GO
CREATE PROCEDURE dbo.CMSOFFLISTSERVICES
    @PCANTEENID INT,
    @PSTATUSID  INT = NULL
AS
BEGIN
    SET NOCOUNT ON

    -- Single result set (RS-0): services only (combos via CMSOFFLSTCMBOS, items via CMSOFFLSTCMBITM)
    SELECT os.OFFSERVID, os.CANTEENID, c.CANTEENNAME, os.SERVNAME,
           os.DESCR, os.DESCR AS SERVICEDESCR, os.CUTOFFHOURS, os.REQAPPRLVL,
           os.STATUSID, os.STATUSID AS SERVSTATUSID,
           st.STATUSNAME, st.STATUSNAME AS SERVSTATUSNAME,
           os.CREATEDAT, os.CREATEDAT AS SERVCREATEDAT
    FROM dbo.CMS_OFFSERV os
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = os.CANTEENID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = os.STATUSID
    WHERE os.CANTEENID = @PCANTEENID
      AND (@PSTATUSID IS NULL OR os.STATUSID = @PSTATUSID)
    ORDER BY os.OFFSERVID

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFLSTCMBOS') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLSTCMBOS
GO
CREATE PROCEDURE dbo.CMSOFFLSTCMBOS
    @PCANTEENID INT,
    @PSTATUSID  INT = NULL
AS
BEGIN
    SET NOCOUNT ON

    SELECT oc.OFFCOMBOID, oc.OFFSERVID, oc.COMBONAME, oc.DESCR,
           oc.GROSSPRICE, oc.HANDLINGCHARGE, oc.COMBOPRICE,
           oc.STATUSID, st.STATUSNAME
    FROM dbo.CMS_OFFCOMBO oc
    JOIN dbo.CMS_STATUS st ON st.STATUSID = oc.STATUSID
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = oc.OFFSERVID
    WHERE os.CANTEENID = @PCANTEENID
      AND (@PSTATUSID IS NULL OR os.STATUSID = @PSTATUSID)
      AND oc.STATUSID = 10
    ORDER BY oc.OFFSERVID, oc.OFFCOMBOID

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFLSTCMBITM') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLSTCMBITM
GO
CREATE PROCEDURE dbo.CMSOFFLSTCMBITM
    @PCANTEENID INT,
    @PSTATUSID  INT = NULL
AS
BEGIN
    SET NOCOUNT ON

    SELECT oci.OFFCOMBOID, oci.OFFCOMBDTID, oci.OFFCOMBDTID AS COMBOITEMID,
           oci.MENUITEMID, mi.ITEMNAME AS MENUNAME, mi.ITEMNAME, mi.SHORTNAME,
           COALESCE(s.SERVNAME, mi.SHORTNAME, 'Item') AS CATCODE,
           oci.QTY,
           COALESCE((SELECT d.PRICE
                     FROM dbo.CMS_ITEMPRICE p
                     JOIN dbo.CMS_ITMPRICDT d ON d.ITEMPRICEID = p.ITEMPRICEID
                     JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = d.CTYPEID
                     WHERE p.MENUITEMID = mi.MENUITEMID
                       AND ct.CTYPECODE = 'OFF' AND p.STATUSID = 10
                       AND p.EFFFROM = (SELECT MAX(p2.EFFFROM)
                                        FROM dbo.CMS_ITEMPRICE p2
                                        JOIN dbo.CMS_ITMPRICDT d2 ON d2.ITEMPRICEID = p2.ITEMPRICEID
                                        JOIN dbo.CMS_CUSTTYPE ct2 ON ct2.CTYPEID = d2.CTYPEID
                                        WHERE p2.MENUITEMID = mi.MENUITEMID
                                          AND ct2.CTYPECODE = 'OFF' AND p2.STATUSID = 10)), 0.00) AS OFFPRICE
    FROM dbo.CMS_OFFCOMBDT oci
    JOIN dbo.CMS_MENUITEM mi ON mi.MENUITEMID = oci.MENUITEMID
    LEFT JOIN dbo.CMS_SERVICE s ON s.SERVICEID = mi.SERVICEID
    JOIN dbo.CMS_OFFCOMBO oc ON oc.OFFCOMBOID = oci.OFFCOMBOID
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = oc.OFFSERVID
    WHERE os.CANTEENID = @PCANTEENID
      AND (@PSTATUSID IS NULL OR os.STATUSID = @PSTATUSID)
      AND oc.STATUSID = 10
    ORDER BY oci.OFFCOMBOID, oci.OFFCOMBDTID

    RETURN 0
END
GO


/* ============================================================
   2. CMSOFFGETSERVICE — Service Header Only (Combos/Items via CMSOFFGETSVCCMB / CMSOFFGETSVCITM)
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFGETSERVICE') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETSERVICE
GO
CREATE PROCEDURE dbo.CMSOFFGETSERVICE
    @POFFSERVID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT
        os.OFFSERVID, os.CANTEENID, c.CANTEENNAME,
        os.SERVNAME, os.DESCR, os.DESCR AS SERVICEDESCR, os.CUTOFFHOURS, os.REQAPPRLVL,
        os.STATUSID, st.STATUSNAME,
        os.CREATEDBY, os.CREATEDAT, os.UPDATEDBY, os.UPDATEDAT
    FROM dbo.CMS_OFFSERV os
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = os.CANTEENID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = os.STATUSID
    WHERE os.OFFSERVID = @POFFSERVID

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFGETSVCCMB') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETSVCCMB
GO
CREATE PROCEDURE dbo.CMSOFFGETSVCCMB
    @POFFSERVID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT oc.OFFCOMBOID, oc.OFFSERVID, oc.COMBONAME, oc.DESCR,
           oc.GROSSPRICE, oc.HANDLINGCHARGE, oc.COMBOPRICE,
           oc.STATUSID, st.STATUSNAME, oc.CREATEDAT
    FROM dbo.CMS_OFFCOMBO oc
    JOIN dbo.CMS_STATUS st ON st.STATUSID = oc.STATUSID
    WHERE oc.OFFSERVID = @POFFSERVID
    ORDER BY oc.OFFCOMBOID

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFGETSVCITM') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETSVCITM
GO
CREATE PROCEDURE dbo.CMSOFFGETSVCITM
    @POFFSERVID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT oci.OFFCOMBOID, oci.OFFCOMBDTID, oci.OFFCOMBDTID AS COMBOITEMID,
           oci.MENUITEMID, mi.ITEMNAME AS MENUNAME, mi.ITEMNAME, mi.SHORTNAME,
           COALESCE(ms.SERVNAME, mi.SHORTNAME, 'Item') AS CATCODE,
           oci.QTY,
           COALESCE((SELECT d.PRICE
                     FROM dbo.CMS_ITEMPRICE p
                     JOIN dbo.CMS_ITMPRICDT d ON d.ITEMPRICEID = p.ITEMPRICEID
                     JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = d.CTYPEID
                     WHERE p.MENUITEMID = mi.MENUITEMID
                       AND ct.CTYPECODE = 'OFF' AND p.STATUSID = 10
                       AND p.EFFFROM = (SELECT MAX(p2.EFFFROM)
                                        FROM dbo.CMS_ITEMPRICE p2
                                        JOIN dbo.CMS_ITMPRICDT d2 ON d2.ITEMPRICEID = p2.ITEMPRICEID
                                        JOIN dbo.CMS_CUSTTYPE ct2 ON ct2.CTYPEID = d2.CTYPEID
                                        WHERE p2.MENUITEMID = mi.MENUITEMID
                                          AND ct2.CTYPECODE = 'OFF' AND p2.STATUSID = 10)), 0.00) AS OFFPRICE
    FROM dbo.CMS_OFFCOMBDT oci
    JOIN dbo.CMS_OFFCOMBO oc ON oc.OFFCOMBOID = oci.OFFCOMBOID
    JOIN dbo.CMS_MENUITEM mi ON mi.MENUITEMID = oci.MENUITEMID
    LEFT JOIN dbo.CMS_SERVICE ms ON ms.SERVICEID = mi.SERVICEID
    WHERE oc.OFFSERVID = @POFFSERVID
    ORDER BY oc.OFFCOMBOID, mi.ITEMNAME

    RETURN 0
END
GO


/* ============================================================
   3. CMSOFFLISTMENUITEMS — Active Menu Items with Official Pricing
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFLISTMENUITEMS') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLISTMENUITEMS
GO
CREATE PROCEDURE dbo.CMSOFFLISTMENUITEMS
    @PCANTEENID INT = NULL
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        mi.MENUITEMID,
        mi.MENUCODE,
        mi.ITEMNAME AS MENUNAME,
        mi.ITEMNAME,
        mi.SHORTNAME,
        s.SERVICEID,
        s.SERVNAME,
        COALESCE(s.SERVNAME, mi.SHORTNAME, 'Item') AS CATCODE,
        mi.ISOFFSER,
        mi.ISOFFSER AS OFFSER,
        mi.STATUSID,
        COALESCE(
          (SELECT d.PRICE 
           FROM dbo.CMS_ITEMPRICE p
           JOIN dbo.CMS_ITMPRICDT d ON d.ITEMPRICEID = p.ITEMPRICEID
           JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = d.CTYPEID
           WHERE p.MENUITEMID = mi.MENUITEMID 
             AND ct.CTYPECODE = 'OFF'
             AND p.STATUSID = 10
             AND p.EFFFROM = (
                 SELECT MAX(p2.EFFFROM)
                 FROM dbo.CMS_ITEMPRICE p2
                 JOIN dbo.CMS_ITMPRICDT d2 ON d2.ITEMPRICEID = p2.ITEMPRICEID
                 JOIN dbo.CMS_CUSTTYPE ct2 ON ct2.CTYPEID = d2.CTYPEID
                 WHERE p2.MENUITEMID = mi.MENUITEMID
                   AND ct2.CTYPECODE = 'OFF'
                   AND p2.STATUSID = 10
             )), 
          0.00
        ) AS OFFPRICE,
        COALESCE(
          (SELECT d.PRICE 
           FROM dbo.CMS_ITEMPRICE p
           JOIN dbo.CMS_ITMPRICDT d ON d.ITEMPRICEID = p.ITEMPRICEID
           JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = d.CTYPEID
           WHERE p.MENUITEMID = mi.MENUITEMID 
             AND ct.CTYPECODE = 'OFF'
             AND p.STATUSID = 10
             AND p.EFFFROM = (
                 SELECT MAX(p2.EFFFROM)
                 FROM dbo.CMS_ITEMPRICE p2
                 JOIN dbo.CMS_ITMPRICDT d2 ON d2.ITEMPRICEID = p2.ITEMPRICEID
                 JOIN dbo.CMS_CUSTTYPE ct2 ON ct2.CTYPEID = d2.CTYPEID
                 WHERE p2.MENUITEMID = mi.MENUITEMID
                   AND ct2.CTYPECODE = 'OFF'
                   AND p2.STATUSID = 10
             )), 
          0.00
        ) AS UNITPRICE
    FROM dbo.CMS_MENUITEM mi
    LEFT JOIN dbo.CMS_SERVICE s ON s.SERVICEID = mi.SERVICEID
    WHERE mi.STATUSID = 10 
      AND mi.ISOFFSER = 1
      AND COALESCE(
          (SELECT d.PRICE 
           FROM dbo.CMS_ITEMPRICE p
           JOIN dbo.CMS_ITMPRICDT d ON d.ITEMPRICEID = p.ITEMPRICEID
           JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = d.CTYPEID
           WHERE p.MENUITEMID = mi.MENUITEMID 
             AND ct.CTYPECODE = 'OFF'
             AND p.STATUSID = 10
             AND p.EFFFROM = (
                 SELECT MAX(p2.EFFFROM)
                 FROM dbo.CMS_ITEMPRICE p2
                 JOIN dbo.CMS_ITMPRICDT d2 ON d2.ITEMPRICEID = p2.ITEMPRICEID
                 JOIN dbo.CMS_CUSTTYPE ct2 ON ct2.CTYPEID = d2.CTYPEID
                 WHERE p2.MENUITEMID = mi.MENUITEMID
                   AND ct2.CTYPECODE = 'OFF'
                   AND p2.STATUSID = 10
             )), 
          0.00
      ) > 0
    ORDER BY mi.ITEMNAME ASC

    RETURN 0
END
GO


/* ============================================================
   4. CMSOFFLISTLEVELMAPS — List Employee Level to Tier Mappings
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFLISTLEVELMAPS') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLISTLEVELMAPS
GO
CREATE PROCEDURE dbo.CMSOFFLISTLEVELMAPS
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        LVLMAPID,
        EMPLEVEL,
        APPRLVL,
        ISACTIVE,
        UPDATEDAT
    FROM dbo.CMS_LVLMAP
    ORDER BY EMPLEVEL ASC

    RETURN 0
END
GO


/* ============================================================
   5. CMSOFFGETAPPROVERS — Eligible Approvers for Tier Level
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFGETAPPROVERS') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETAPPROVERS
GO
CREATE PROCEDURE dbo.CMSOFFGETAPPROVERS
    @PAPPRLVL          VARCHAR(10) = NULL,
    @PREQUESTERUSERID  INT = NULL
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        u.USERID,
        u.FULLNAME,
        pe.EMPCODE,
        pe.DEPT,
        pe.DESIG,
        pe.EMPLEVEL,
        pe.EMPLEVEL AS 'LEVEL',
        lm.APPRLVL
    FROM dbo.CMS_USER u
    JOIN dbo.CMS_CUSTOMER c  ON c.USERID = u.USERID
    JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = c.CTYPEID
    JOIN dbo.CMS_PERMEMP pe  ON pe.CUSTOMERID = c.CUSTOMERID
    JOIN dbo.CMS_LVLMAP lm   ON lm.EMPLEVEL = pe.EMPLEVEL AND lm.ISACTIVE = 1
    WHERE u.ISACTIVE = 1
      AND c.STATUSID = 10
      AND ct.CTYPECODE IN ('PRM', 'PERMEMP', 'PERMANENT')
      AND (@PREQUESTERUSERID IS NULL OR u.USERID != @PREQUESTERUSERID)
      AND (
          @PAPPRLVL IS NULL 
          OR (@PAPPRLVL = 'L1' AND lm.APPRLVL IN ('L1', 'L2'))
          OR (@PAPPRLVL = 'L2' AND lm.APPRLVL = 'L2')
      )
    ORDER BY u.FULLNAME ASC

    RETURN 0
END
GO


/* ============================================================
   6. CMSOFFGETBOOKING — Complete Booking Detail with Items & Trail
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFGETBOOKING') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETBOOKING
GO
CREATE PROCEDURE dbo.CMSOFFGETBOOKING
    @PBOOKINGID INT
AS
BEGIN
    SET NOCOUNT ON

    -- Single result set (RS-0): booking header only (items via CMSOFFGETBKITMS, trail via CMSOFFGETBKHIST)
    SELECT 
        ob.OFFBOOKID,
        ob.BOOKNO,
        ob.CANTEENID,
        c.CANTEENNAME,
        ob.OFFSERVID,
        os.SERVNAME,
        ob.OFFCOMBOID,
        oc.COMBONAME,
        oc.DESCR AS COMBODESCR,
        ob.CUSTOMERID,
        cust.DISPNAME AS CUSTOMER_NAME,
        ob.BOOKEDBY,
        u_emp.FULLNAME AS REQUESTER_NAME,
        u_emp.MOBILENO AS REQUESTER_PHONE,
        pe.EMPCODE AS REQUESTER_EMPCODE,
        pe.DEPT AS REQUESTER_DEPT,
        pe.DESIG AS REQUESTER_DESIG,
        ob.PURPOSE,
        ob.VENUE,
        ob.EVENTDATETIME,
        ob.QUANTITY,
        ob.NOOFPEOPLE,
        ob.UNITPRICE,
        ob.HANDLINGCHARGE,
        ob.TOTALAMOUNT,
        ob.APPRLVL,
        ob.APPROVERID,
        u_appr.FULLNAME AS APPROVER_NAME,
        pe_appr.DESIG AS APPROVER_DESIG,
        ob.STATUSID,
        st.STATUSNAME,
        st.STATUSCODE,
        ob.BOOKEDAT,
        ob.UPDATEDBY,
        ob.UPDATEDAT
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = ob.CANTEENID
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = ob.OFFSERVID
    JOIN dbo.CMS_OFFCOMBO oc ON oc.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_USER u_emp ON u_emp.USERID = ob.BOOKEDBY
    JOIN dbo.CMS_CUSTOMER cust ON cust.CUSTOMERID = ob.CUSTOMERID
    LEFT JOIN dbo.CMS_PERMEMP pe ON pe.CUSTOMERID = cust.CUSTOMERID
    JOIN dbo.CMS_USER u_appr ON u_appr.USERID = ob.APPROVERID
    JOIN dbo.CMS_CUSTOMER cust_appr ON cust_appr.USERID = u_appr.USERID
    LEFT JOIN dbo.CMS_PERMEMP pe_appr ON pe_appr.CUSTOMERID = cust_appr.CUSTOMERID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = ob.STATUSID
    WHERE ob.OFFBOOKID = @PBOOKINGID

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFGETBKITMS') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETBKITMS
GO
CREATE PROCEDURE dbo.CMSOFFGETBKITMS
    @PBOOKINGID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT oci.OFFCOMBDTID,
           oci.OFFCOMBDTID AS COMBOITEMID,
           oci.MENUITEMID,
           mi.ITEMNAME AS MENUNAME,
           mi.ITEMNAME,
           mi.SHORTNAME,
           COALESCE(ms.SERVNAME, mi.SHORTNAME, 'Item') AS CATCODE,
           oci.QTY,
           COALESCE((SELECT d.PRICE
                     FROM dbo.CMS_ITEMPRICE p
                     JOIN dbo.CMS_ITMPRICDT d ON d.ITEMPRICEID = p.ITEMPRICEID
                     JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = d.CTYPEID
                     WHERE p.MENUITEMID = mi.MENUITEMID
                       AND ct.CTYPECODE = 'OFF' AND p.STATUSID = 10
                       AND p.EFFFROM = (SELECT MAX(p2.EFFFROM)
                                        FROM dbo.CMS_ITEMPRICE p2
                                        JOIN dbo.CMS_ITMPRICDT d2 ON d2.ITEMPRICEID = p2.ITEMPRICEID
                                        JOIN dbo.CMS_CUSTTYPE ct2 ON ct2.CTYPEID = d2.CTYPEID
                                        WHERE p2.MENUITEMID = mi.MENUITEMID
                                          AND ct2.CTYPECODE = 'OFF' AND p2.STATUSID = 10)), 0.00) AS OFFPRICE
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_OFFCOMBDT oci ON oci.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_MENUITEM mi   ON mi.MENUITEMID  = oci.MENUITEMID
    LEFT JOIN dbo.CMS_SERVICE ms ON ms.SERVICEID = mi.SERVICEID
    WHERE ob.OFFBOOKID = @PBOOKINGID
    ORDER BY oci.OFFCOMBDTID

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFGETBKHIST') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETBKHIST
GO
CREATE PROCEDURE dbo.CMSOFFGETBKHIST
    @PBOOKINGID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT oa.OFFAPPRID,
           oa.ACTIONBY,
           ua.FULLNAME AS ACTIONBY_NAME,
           oa.ACTIONROLE,
           oa.ACTIONCODE,
           oa.ACTIONCODE AS ACTION,
           oa.REJREASON,
           oa.ACTIONAT
    FROM dbo.CMS_OFFAPPR oa
    LEFT JOIN dbo.CMS_USER ua ON ua.USERID = oa.ACTIONBY
    WHERE oa.OFFBOOKID = @PBOOKINGID
    ORDER BY oa.OFFAPPRID

    RETURN 0
END
GO


/* ============================================================
   7. CMSOFFLISTMYBOOKINGS — Customer's Official Bookings
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFLISTMYBOOKINGS') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLISTMYBOOKINGS
GO
CREATE PROCEDURE dbo.CMSOFFLISTMYBOOKINGS
    @PCUSTOMERID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        ob.OFFBOOKID,
        ob.BOOKNO,
        c.CANTEENNAME,
        os.SERVNAME,
        os.REQAPPRLVL,
        oc.COMBONAME,
        ob.PURPOSE,
        ob.VENUE,
        ob.EVENTDATETIME,
        ob.QUANTITY,
        ob.NOOFPEOPLE,
        ob.UNITPRICE,
        ob.HANDLINGCHARGE,
        ob.TOTALAMOUNT,
        u_appr.FULLNAME AS APPROVER_NAME,
        ob.STATUSID,
        st.STATUSNAME,
        st.STATUSCODE,
        ob.BOOKEDAT
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = ob.CANTEENID
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = ob.OFFSERVID
    JOIN dbo.CMS_OFFCOMBO oc ON oc.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_USER u_appr ON u_appr.USERID = ob.APPROVERID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = ob.STATUSID
    WHERE ob.CUSTOMERID = @PCUSTOMERID
    ORDER BY ob.OFFBOOKID DESC

    RETURN 0
END
GO


/* ============================================================
   8. CMSOFFLISTASSIGNEDAPPR — Pending Approver Queue
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFLISTASSIGNEDAPPR') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLISTASSIGNEDAPPR
GO
CREATE PROCEDURE dbo.CMSOFFLISTASSIGNEDAPPR
    @PAPPROVERUSERID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        ob.OFFBOOKID,
        ob.BOOKNO,
        c.CANTEENNAME,
        os.SERVNAME,
        os.REQAPPRLVL,
        oc.COMBONAME,
        ob.PURPOSE,
        ob.VENUE,
        ob.EVENTDATETIME,
        ob.QUANTITY,
        ob.NOOFPEOPLE,
        ob.UNITPRICE,
        ob.HANDLINGCHARGE,
        ob.TOTALAMOUNT,
        u_emp.FULLNAME AS REQUESTER_NAME,
        pe.DEPT AS REQUESTER_DEPT,
        pe.DESIG AS REQUESTER_DESIG,
        ob.STATUSID,
        st.STATUSNAME,
        st.STATUSCODE,
        ob.BOOKEDAT
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = ob.CANTEENID
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = ob.OFFSERVID
    JOIN dbo.CMS_OFFCOMBO oc ON oc.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_USER u_emp ON u_emp.USERID = ob.BOOKEDBY
    JOIN dbo.CMS_CUSTOMER cust ON cust.CUSTOMERID = ob.CUSTOMERID
    LEFT JOIN dbo.CMS_PERMEMP pe ON pe.CUSTOMERID = cust.CUSTOMERID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = ob.STATUSID
    WHERE ob.APPROVERID = @PAPPROVERUSERID
      AND ob.STATUSID = 35 -- SUBMITTED
    ORDER BY ob.OFFBOOKID ASC

    RETURN 0
END
GO


/* ============================================================
   9. CMSOFFLISTMGRPENDING — Canteen Manager Queue
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFLISTMGRPENDING') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLISTMGRPENDING
GO
CREATE PROCEDURE dbo.CMSOFFLISTMGRPENDING
    @PCANTEENID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        ob.OFFBOOKID,
        ob.BOOKNO,
        c.CANTEENNAME,
        os.SERVNAME,
        os.REQAPPRLVL,
        oc.COMBONAME,
        ob.PURPOSE,
        ob.VENUE,
        ob.EVENTDATETIME,
        ob.QUANTITY,
        ob.NOOFPEOPLE,
        ob.UNITPRICE,
        ob.HANDLINGCHARGE,
        ob.TOTALAMOUNT,
        u_emp.FULLNAME AS REQUESTER_NAME,
        pe.DEPT AS REQUESTER_DEPT,
        u_appr.FULLNAME AS APPROVER_NAME,
        ob.STATUSID,
        st.STATUSNAME,
        st.STATUSCODE,
        ob.BOOKEDAT
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = ob.CANTEENID
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = ob.OFFSERVID
    JOIN dbo.CMS_OFFCOMBO oc ON oc.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_USER u_emp ON u_emp.USERID = ob.BOOKEDBY
    JOIN dbo.CMS_CUSTOMER cust ON cust.CUSTOMERID = ob.CUSTOMERID
    LEFT JOIN dbo.CMS_PERMEMP pe ON pe.CUSTOMERID = cust.CUSTOMERID
    JOIN dbo.CMS_USER u_appr ON u_appr.USERID = ob.APPROVERID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = ob.STATUSID
    WHERE ob.CANTEENID = @PCANTEENID
      AND ob.STATUSID = 36 -- PENDING_MANAGER
    ORDER BY ob.EVENTDATETIME ASC

    RETURN 0
END
GO


/* ============================================================
   10. CMSOFFLISTCONFIRMED — Confirmed Orders for Event Schedule
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFLISTCONFIRMED') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLISTCONFIRMED
GO
CREATE PROCEDURE dbo.CMSOFFLISTCONFIRMED
    @PCANTEENID INT,
    @PSTARTDATE DATETIME = NULL,
    @PENDDATE   DATETIME = NULL
AS
BEGIN
    SET NOCOUNT ON

    -- Single result set (RS-0): confirmed bookings only (combo items via CMSOFFLSTCFMITM)
    SELECT 
        ob.OFFBOOKID,
        ob.BOOKNO,
        ob.CANTEENID,
        c.CANTEENNAME,
        ob.OFFSERVID,
        os.SERVNAME,
        os.REQAPPRLVL,
        ob.OFFCOMBOID,
        oc.COMBONAME,
        oc.GROSSPRICE,
        oc.HANDLINGCHARGE AS COMBO_HANDLINGCHARGE,
        ob.CUSTOMERID,
        u_emp.FULLNAME AS REQUESTER_NAME,
        u_emp.FULLNAME AS REQ_NAME,
        u_emp.MOBILENO AS REQUESTER_PHONE,
        u_emp.MOBILENO AS REQ_PHONE,
        pe.EMPCODE AS REQUESTER_EMPCODE,
        pe.DEPT AS REQUESTER_DEPT,
        pe.DEPT AS DEPTNAME,
        pe.DESIG AS REQUESTER_DESIG,
        ob.BOOKEDBY,
        ob.PURPOSE,
        ob.VENUE,
        ob.EVENTDATETIME,
        ob.QUANTITY,
        ob.NOOFPEOPLE,
        ob.UNITPRICE,
        ob.HANDLINGCHARGE,
        ob.TOTALAMOUNT,
        ob.APPRLVL,
        ob.APPROVERID,
        u_appr.FULLNAME AS APPROVER_NAME,
        pe_appr.DESIG AS APPROVER_DESIG,
        ob.STATUSID,
        st.STATUSNAME,
        st.STATUSCODE,
        ob.BOOKEDAT
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = ob.CANTEENID
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = ob.OFFSERVID
    JOIN dbo.CMS_OFFCOMBO oc ON oc.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_USER u_emp ON u_emp.USERID = ob.BOOKEDBY
    JOIN dbo.CMS_CUSTOMER cust ON cust.CUSTOMERID = ob.CUSTOMERID
    LEFT JOIN dbo.CMS_PERMEMP pe ON pe.CUSTOMERID = cust.CUSTOMERID
    JOIN dbo.CMS_USER u_appr ON u_appr.USERID = ob.APPROVERID
    LEFT JOIN dbo.CMS_CUSTOMER cust_appr ON cust_appr.USERID = u_appr.USERID
    LEFT JOIN dbo.CMS_PERMEMP pe_appr ON pe_appr.CUSTOMERID = cust_appr.CUSTOMERID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = ob.STATUSID
    WHERE ob.CANTEENID = @PCANTEENID
      AND ob.STATUSID = 37
      AND (
          (@PSTARTDATE IS NOT NULL AND @PENDDATE IS NOT NULL AND DATEDIFF(day, @PSTARTDATE, ob.EVENTDATETIME) >= 0 AND DATEDIFF(day, ob.EVENTDATETIME, @PENDDATE) >= 0)
          OR (@PSTARTDATE IS NOT NULL AND @PENDDATE IS NULL AND DATEDIFF(day, ob.EVENTDATETIME, @PSTARTDATE) = 0)
          OR (@PSTARTDATE IS NULL AND @PENDDATE IS NULL)
      )
    ORDER BY ob.EVENTDATETIME ASC

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFLSTCFMITM') IS NOT NULL DROP PROCEDURE dbo.CMSOFFLSTCFMITM
GO
CREATE PROCEDURE dbo.CMSOFFLSTCFMITM
    @PCANTEENID INT,
    @PSTARTDATE DATETIME = NULL,
    @PENDDATE   DATETIME = NULL
AS
BEGIN
    SET NOCOUNT ON

    SELECT DISTINCT
        oci.OFFCOMBOID,
        oci.OFFCOMBDTID,
        oci.OFFCOMBDTID AS COMBOITEMID,
        oci.MENUITEMID,
        mi.ITEMNAME AS MENUNAME,
        mi.ITEMNAME,
        mi.SHORTNAME,
        COALESCE(s.SERVNAME, mi.SHORTNAME, 'Item') AS CATCODE,
        oci.QTY,
        COALESCE((SELECT d.PRICE
                  FROM dbo.CMS_ITEMPRICE p
                  JOIN dbo.CMS_ITMPRICDT d ON d.ITEMPRICEID = p.ITEMPRICEID
                  JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = d.CTYPEID
                  WHERE p.MENUITEMID = mi.MENUITEMID
                    AND ct.CTYPECODE = 'OFF' AND p.STATUSID = 10
                    AND p.EFFFROM = (SELECT MAX(p2.EFFFROM)
                                     FROM dbo.CMS_ITEMPRICE p2
                                     JOIN dbo.CMS_ITMPRICDT d2 ON d2.ITEMPRICEID = p2.ITEMPRICEID
                                     JOIN dbo.CMS_CUSTTYPE ct2 ON ct2.CTYPEID = d2.CTYPEID
                                     WHERE p2.MENUITEMID = mi.MENUITEMID
                                       AND ct2.CTYPECODE = 'OFF' AND p2.STATUSID = 10)), 0.00) AS OFFPRICE
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_OFFCOMBDT oci ON oci.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_MENUITEM mi   ON mi.MENUITEMID  = oci.MENUITEMID
    LEFT JOIN dbo.CMS_SERVICE s ON s.SERVICEID   = mi.SERVICEID
    WHERE ob.CANTEENID = @PCANTEENID
      AND ob.STATUSID = 37
      AND (
          (@PSTARTDATE IS NOT NULL AND @PENDDATE IS NOT NULL AND DATEDIFF(day, @PSTARTDATE, ob.EVENTDATETIME) >= 0 AND DATEDIFF(day, ob.EVENTDATETIME, @PENDDATE) >= 0)
          OR (@PSTARTDATE IS NOT NULL AND @PENDDATE IS NULL AND DATEDIFF(day, ob.EVENTDATETIME, @PSTARTDATE) = 0)
          OR (@PSTARTDATE IS NULL AND @PENDDATE IS NULL)
      )
    ORDER BY oci.OFFCOMBOID, oci.OFFCOMBDTID

    RETURN 0
END
GO


/* ============================================================
   11. CMSOFFGETKITCHENPREP — Dish Totals Only (Orders/Stats via CMSOFFKPORDERS / CMSOFFKPSTATS)
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFGETKITCHENPREP') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETKITCHENPREP
GO
CREATE PROCEDURE dbo.CMSOFFGETKITCHENPREP
    @PCANTEENID   INT,
    @PTARGETDATE  DATETIME
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VPREPDATE DATETIME
    SELECT @VPREPDATE = CONVERT(DATETIME, CONVERT(CHAR(8), @PTARGETDATE, 112))

    SELECT mi.MENUITEMID, mi.MENUITEMID AS ITEMID,
           mi.ITEMNAME AS MENUNAME, mi.ITEMNAME, mi.SHORTNAME,
           COALESCE(s.SERVNAME, mi.SHORTNAME, 'General') AS CATCODE,
           COALESCE(s.SERVNAME, 'General') AS CATNAME,
           SUM(oci.QTY * ob.QUANTITY) AS TOTAL_PREP_QTY,
           COUNT(DISTINCT ob.OFFBOOKID) AS ORDER_COUNT,
           COUNT(DISTINCT ob.OFFBOOKID) AS TOTAL_ORDERS_COUNT,
           COALESCE(op.STATUS, 'PENDING') AS PREP_STATUS,
           op.UPDATEDAT AS PREP_UPDATEDAT
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_OFFCOMBDT oci ON oci.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_MENUITEM mi   ON mi.MENUITEMID  = oci.MENUITEMID
    LEFT JOIN dbo.CMS_SERVICE s  ON s.SERVICEID  = mi.SERVICEID
    LEFT JOIN dbo.CMS_OFFPREP op ON op.CANTEENID = @PCANTEENID
                                AND op.PREPDATE  = @VPREPDATE
                                AND op.MENUITEMID = mi.MENUITEMID
    WHERE ob.CANTEENID = @PCANTEENID
      AND ob.STATUSID IN (37, 61, 62, 63)
      AND DATEDIFF(day, ob.EVENTDATETIME, @PTARGETDATE) = 0
    GROUP BY mi.MENUITEMID, mi.ITEMNAME, mi.SHORTNAME, s.SERVNAME, op.STATUS, op.UPDATEDAT
    ORDER BY CATCODE, mi.ITEMNAME

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFKPORDERS') IS NOT NULL DROP PROCEDURE dbo.CMSOFFKPORDERS
GO
CREATE PROCEDURE dbo.CMSOFFKPORDERS
    @PCANTEENID   INT,
    @PTARGETDATE  DATETIME
AS
BEGIN
    SET NOCOUNT ON

    SELECT oci.MENUITEMID, ob.OFFBOOKID, ob.BOOKNO, ob.PURPOSE, ob.VENUE,
           ob.EVENTDATETIME, ob.QUANTITY AS BOOKING_SERVINGS,
           oci.QTY AS COMBO_ITEM_QTY, (oci.QTY * ob.QUANTITY) AS PREP_QTY,
           u_emp.FULLNAME AS REQUESTER_NAME, u_emp.MOBILENO AS REQUESTER_PHONE,
           pe.EMPCODE AS REQUESTER_EMPCODE, pe.DEPT AS REQUESTER_DEPT,
           pe.DESIG AS REQUESTER_DESIG
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_OFFCOMBDT oci ON oci.OFFCOMBOID = ob.OFFCOMBOID
    JOIN dbo.CMS_USER u_emp    ON u_emp.USERID   = ob.BOOKEDBY
    JOIN dbo.CMS_CUSTOMER cust ON cust.CUSTOMERID = ob.CUSTOMERID
    LEFT JOIN dbo.CMS_PERMEMP pe ON pe.CUSTOMERID = cust.CUSTOMERID
    WHERE ob.CANTEENID = @PCANTEENID
      AND ob.STATUSID IN (37, 61, 62, 63)
      AND DATEDIFF(day, ob.EVENTDATETIME, @PTARGETDATE) = 0
    ORDER BY oci.MENUITEMID, ob.EVENTDATETIME

    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSOFFKPSTATS') IS NOT NULL DROP PROCEDURE dbo.CMSOFFKPSTATS
GO
CREATE PROCEDURE dbo.CMSOFFKPSTATS
    @PCANTEENID   INT,
    @PTARGETDATE  DATETIME
AS
BEGIN
    SET NOCOUNT ON

    SELECT COUNT(DISTINCT ob.OFFBOOKID) AS TOTAL_EVENTS,
           COALESCE(SUM(ob.QUANTITY), 0) AS TOTAL_SERVINGS,
           COALESCE(SUM(ob.NOOFPEOPLE), 0) AS TOTAL_ATTENDEES,
           MIN(ob.EVENTDATETIME) AS EARLIEST_EVENT
    FROM dbo.CMS_OFFBOOK ob
    WHERE ob.CANTEENID = @PCANTEENID
      AND ob.STATUSID IN (37, 61, 62, 63)
      AND DATEDIFF(day, ob.EVENTDATETIME, @PTARGETDATE) = 0

    RETURN 0
END
GO


/* ============================================================
   12. CMSOFFGETBOOKINGHEADER — Booking Header for RBAC & Validation
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFGETBOOKINGHEADER') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETBOOKINGHEADER
GO
CREATE PROCEDURE dbo.CMSOFFGETBOOKINGHEADER
    @POFFBOOKID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        b.OFFBOOKID,
        b.BOOKNO,
        b.CANTEENID,
        c.CANTEENNAME,
        b.OFFSERVID,
        os.SERVNAME,
        b.OFFCOMBOID,
        oc.COMBONAME,
        b.CUSTOMERID,
        b.BOOKEDBY,
        b.PURPOSE,
        b.VENUE,
        b.EVENTDATETIME,
        b.QUANTITY,
        b.NOOFPEOPLE,
        b.UNITPRICE,
        b.HANDLINGCHARGE,
        b.TOTALAMOUNT,
        b.APPRLVL,
        b.APPROVERID,
        b.STATUSID,
        st.STATUSCODE,
        st.STATUSNAME,
        b.BOOKEDAT,
        b.UPDATEDBY,
        b.UPDATEDAT
    FROM dbo.CMS_OFFBOOK b
    JOIN dbo.CMS_STATUS st ON st.STATUSID = b.STATUSID
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = b.CANTEENID
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = b.OFFSERVID
    JOIN dbo.CMS_OFFCOMBO oc ON oc.OFFCOMBOID = b.OFFCOMBOID
    WHERE b.OFFBOOKID = @POFFBOOKID

    RETURN 0
END
GO


/* ============================================================
   13. CMSOFFGETSERVICEHEADER — Service Header for RBAC & Validation
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFGETSERVICEHEADER') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETSERVICEHEADER
GO
CREATE PROCEDURE dbo.CMSOFFGETSERVICEHEADER
    @POFFSERVID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        os.OFFSERVID,
        os.CANTEENID,
        c.CANTEENNAME,
        os.SERVNAME,
        os.DESCR,
        os.CUTOFFHOURS,
        os.REQAPPRLVL,
        os.STATUSID,
        st.STATUSNAME,
        os.CREATEDBY,
        os.CREATEDAT,
        os.UPDATEDBY,
        os.UPDATEDAT
    FROM dbo.CMS_OFFSERV os
    JOIN dbo.CMS_CANTEEN c ON c.CANTEENID = os.CANTEENID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = os.STATUSID
    WHERE os.OFFSERVID = @POFFSERVID

    RETURN 0
END
GO


/* ============================================================
   14. CMSOFFGETCOMBOHEADER — Combo Header for RBAC & Validation
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFGETCOMBOHEADER') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETCOMBOHEADER
GO
CREATE PROCEDURE dbo.CMSOFFGETCOMBOHEADER
    @POFFCOMBOID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT 
        oc.OFFCOMBOID,
        oc.OFFSERVID,
        os.CANTEENID,
        oc.COMBONAME,
        oc.DESCR,
        oc.GROSSPRICE,
        oc.HANDLINGCHARGE,
        oc.COMBOPRICE,
        oc.STATUSID,
        st.STATUSNAME,
        oc.CREATEDBY,
        oc.CREATEDAT,
        oc.UPDATEDBY,
        oc.UPDATEDAT
    FROM dbo.CMS_OFFCOMBO oc
    JOIN dbo.CMS_OFFSERV os ON os.OFFSERVID = oc.OFFSERVID
    JOIN dbo.CMS_STATUS st ON st.STATUSID = oc.STATUSID
    WHERE oc.OFFCOMBOID = @POFFCOMBOID

    RETURN 0
END
GO


IF OBJECT_ID('dbo.CMSOFFGETAPPROVERLEVEL') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGETAPPROVERLEVEL
GO
CREATE PROCEDURE dbo.CMSOFFGETAPPROVERLEVEL
    @PUSERID INT
AS
BEGIN
    SET NOCOUNT ON

    SELECT u.USERID, u.FULLNAME, pe.EMPCODE, pe.DEPT, pe.DESIG,
           pe.EMPLEVEL, pe.EMPLEVEL AS 'LEVEL', lm.APPRLVL
    FROM dbo.CMS_USER u
    JOIN dbo.CMS_CUSTOMER c ON c.USERID = u.USERID
    JOIN dbo.CMS_PERMEMP pe ON pe.CUSTOMERID = c.CUSTOMERID
    JOIN dbo.CMS_LVLMAP lm ON lm.EMPLEVEL = pe.EMPLEVEL AND lm.ISACTIVE = 1
    WHERE u.USERID = @PUSERID
      AND u.ISACTIVE = 1
      AND c.STATUSID = 10

    RETURN 0
END
GO

PRINT 'OFFICIAL_READ_PROCEDURES compiled successfully.'
GO


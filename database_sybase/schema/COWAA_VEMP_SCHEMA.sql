/* ============================================================
   FILE    : COWAA_VEMP_SCHEMA.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   MODULE  : HR Master View for CMS
   OBJECTS : cowaa.CMS_VEMP
   ORDER   : Execute right after 00_INIT_DATABASE.sql
   NOTES   :
   - Production runs directly inside the cowaa database where
     cowaa.VIAD_EMPLOYEE and cowaa.TBAD_EMPPHONENUMBER already exist.
   - Creates only the cowaa.CMS_VEMP view (no dummy HR tables).
   - EMPLOYEECODE is strictly 7 characters and matches LOGINID.
   ============================================================ */

USE cowaa
GO

IF OBJECT_ID('cowaa.CMS_VEMP') IS NOT NULL
    DROP VIEW cowaa.CMS_VEMP
GO

CREATE VIEW cowaa.CMS_VEMP
AS
SELECT E.EMPLOYEECODE,
       E.SALUTATIONCODE,
       E.EMPLOYEENAME,
       E.SERVICESTATCODE,
       E.GRADECODE,
       E.DESGCODE,
       E.DESGSHORTNAME,
       E.DESGFULLNAME,
       E.DIVNCODE,
       E.DIVNSHORTNAME,
       E.DIVNFULLNAME,
       E.SECTIONCODE,
       E.SECTIONSHNAME,
       E.SECTIONFULLNAME,
       E.CENTRECODE,
       E.CENTRESHORTNAME,
       P.EMAILIDOFFC
FROM   cowaa.VIAD_EMPLOYEE E
LEFT JOIN cowaa.TBAD_EMPPHONENUMBER P
       ON P.EMPLOYEECODE = E.EMPLOYEECODE
GO

GRANT SELECT ON cowaa.CMS_VEMP TO PUBLIC
GO

PRINT 'cowaa.CMS_VEMP view created successfully.'
GO

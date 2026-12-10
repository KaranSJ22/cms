USE cms_db;

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_SAFE_UPDATES = 0;

-- Clean up existing data to avoid duplicate key errors on rerun
DELETE FROM CMS_WALLET;
DELETE FROM CMS_HOLIDAY;
DELETE FROM CMS_LVLMAP;
DELETE FROM CMS_VISITOR;
DELETE FROM CMS_OCEEMP;
DELETE FROM CMS_CONTEMP;
DELETE FROM CMS_PERMEMP;
DELETE FROM CMS_CUSTOMER;
DELETE FROM CMS_USERROLE;
DELETE FROM CMS_CANTEENROLE;
DELETE FROM CMS_USER;
DELETE FROM CMS_CANTEEN;
DELETE FROM CMS_CENTER;
DELETE FROM CMS_BOOKTYPE;
DELETE FROM CMS_CUSTTYPE;
DELETE FROM CMS_ROLE;

-- ============================================================
-- 1. SEED ROLES
-- ============================================================
INSERT INTO CMS_ROLE (ROLEID, ROLECODE, ROLENAME, DESCR) VALUES 
(1, 'SYSADM', 'System Administrator', 'Full system access'),
(2, 'CNTMGR', 'Canteen Manager', 'Manages canteen operations, menus, and approvals'),
(3, 'CNTAST', 'Canteen Assistant', 'Assists manager with templates and reporting'),
(4, 'CNTSTF', 'Canteen Staff', 'Serving counter kiosk operator')
ON DUPLICATE KEY UPDATE ROLECODE = VALUES(ROLECODE), ROLENAME = VALUES(ROLENAME), DESCR = VALUES(DESCR);

-- ============================================================
-- 2. SEED CUSTOMER TYPES
-- ============================================================
INSERT INTO CMS_CUSTTYPE (CTYPEID, CTYPECODE, CTYPENAME, DESCR) VALUES 
(1, 'PRM', 'Permanent Employee', 'Permanent Staff'),
(2, 'CNT', 'Contract Employee', 'Contract Staff'),
(3, 'OCE', 'Other Center Employee', 'Other Center Staff'),
(4, 'VIS', 'Visitor', 'Guest Visitor'),
(5, 'OFF', 'Official Request', 'Official meeting and event catering')
ON DUPLICATE KEY UPDATE CTYPECODE = VALUES(CTYPECODE), CTYPENAME = VALUES(CTYPENAME), DESCR = VALUES(DESCR);

-- ============================================================
-- 3. SEED BOOKING TYPES
-- ============================================================
INSERT INTO CMS_BOOKTYPE (BOOKTYPEID, BOOKTYPECODE, BOOKTYPENAME, STATUSID) VALUES 
(1, 'PB', 'Pre-Booking', 10),
(2, 'KS', 'Kiosk Booking', 10),
(3, 'WI', 'Walk-in Booking', 10)
ON DUPLICATE KEY UPDATE BOOKTYPECODE = VALUES(BOOKTYPECODE), BOOKTYPENAME = VALUES(BOOKTYPENAME), STATUSID = VALUES(STATUSID);

-- ============================================================
-- 4. SEED CENTERS & CANTEENS
-- ============================================================
INSERT INTO CMS_CENTER (CENTERID, CENTERCODE, CENTERNAME, LOCATION, STATUSID) VALUES 
(1, 'HQ', 'Headquarters', 'Main Campus', 10)
ON DUPLICATE KEY UPDATE CENTERCODE = VALUES(CENTERCODE), CENTERNAME = VALUES(CENTERNAME), LOCATION = VALUES(LOCATION), STATUSID = VALUES(STATUSID);

INSERT INTO CMS_CANTEEN (CANTEENID, CENTERID, CANTEENCODE, CANTEENNAME, LOCATION, STATUSID, CREATEDBY) VALUES 
(1, 1, 'CAN-A', 'Canteen A', 'Building A', 10, 1),
(2, 1, 'CAN-B', 'Canteen B', 'Building B', 10, 1),
(3, 1, 'CAN-C', 'Canteen C', 'Building C', 10, 1)
ON DUPLICATE KEY UPDATE CANTEENCODE = VALUES(CANTEENCODE), CANTEENNAME = VALUES(CANTEENNAME), LOCATION = VALUES(LOCATION);

-- ============================================================
-- 5. SEED USERS 
-- Password: All seed users use 'admin123'
-- ============================================================
INSERT INTO CMS_USER (USERID, LOGINID, FULLNAME, EMAIL, MOBILENO, PWDHASH, ISACTIVE) VALUES 
(1, 'admin', 'System Admin', 'admin@isro.gov.in', '9999999999', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(2, 'mgr1', 'Manager One', 'mgr1@isro.gov.in', '9999999901', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(3, 'mgr2', 'Manager Two', 'mgr2@isro.gov.in', '9999999902', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(4, 'asst1', 'Assistant One', 'asst1@isro.gov.in', '9999999903', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(5, 'asst2', 'Assistant Two', 'asst2@isro.gov.in', '9999999904', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(6, 'staff1', 'Staff One', 'staff1@isro.gov.in', '9999999905', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(7, 'staff2', 'Staff Two', 'staff2@isro.gov.in', '9999999906', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(8, 'staff3', 'Staff Three', 'staff3@isro.gov.in', '9999999907', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(9, 'perm1', 'Perm Emp 1', 'perm1@isro.gov.in', '9999999101', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(10, 'perm2', 'Perm Emp 2', 'perm2@isro.gov.in', '9999999102', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(11, 'perm3', 'Perm Emp 3', 'perm3@isro.gov.in', '9999999103', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(12, 'perm4', 'Perm Emp 4', 'perm4@isro.gov.in', '9999999104', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(13, 'perm5', 'Perm Emp 5', 'perm5@isro.gov.in', '9999999105', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(14, 'perm6', 'Perm Emp 6', 'perm6@isro.gov.in', '9999999106', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(15, 'perm7', 'Perm Emp 7', 'perm7@isro.gov.in', '9999999107', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(16, 'cont1', 'Cont Emp 1', 'cont1@isro.gov.in', '9999999201', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(17, 'cont2', 'Cont Emp 2', 'cont2@isro.gov.in', '9999999202', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(18, 'cont3', 'Cont Emp 3', 'cont3@isro.gov.in', '9999999203', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(19, 'cont4', 'Cont Emp 4', 'cont4@isro.gov.in', '9999999204', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(20, 'cont5', 'Cont Emp 5', 'cont5@isro.gov.in', '9999999205', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(21, 'oce1', 'OCE Emp 1', 'oce1@external.com', '9999999301', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(22, 'oce2', 'OCE Emp 2', 'oce2@external.com', '9999999302', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1),
(23, 'vis1', 'Visitor 1', 'vis1@guest.com', '9999999401', '$2b$10$Aiy6UGHkmFyVghhQpZM3JO.8g3GCeFXwk8B21ZGnlNOGJACP66zRG', 1)
ON DUPLICATE KEY UPDATE 
    FULLNAME = VALUES(FULLNAME),
    EMAIL = VALUES(EMAIL),
    MOBILENO = VALUES(MOBILENO),
    PWDHASH = VALUES(PWDHASH),
    ISACTIVE = VALUES(ISACTIVE);

-- ============================================================
-- 5B. USER ROLE MAPPING (SYSADM for user 1 'admin')
-- ============================================================
INSERT INTO CMS_USERROLE (USERID, ROLEID, ISACTIVE) VALUES 
(1, 1, 1)
ON DUPLICATE KEY UPDATE ISACTIVE = VALUES(ISACTIVE);

-- ============================================================
-- 6. CANTEEN ROLE MAPPING
-- Manager 1 has Canteen A & B. Manager 2 has Canteen C.
-- ============================================================
INSERT INTO CMS_CANTEENROLE (USERID, ROLEID, CANTEENID, ISDEFAULT, ISACTIVE) VALUES 
(2, 2, 1, 1, 1), -- mgr1 -> Canteen A (default)
(2, 2, 2, 0, 1), -- mgr1 -> Canteen B
(3, 2, 3, 1, 1), -- mgr2 -> Canteen C
(4, 3, 1, 1, 1), -- asst1 -> Canteen A
(5, 3, 2, 1, 1), -- asst2 -> Canteen B
(6, 4, 1, 1, 1), -- staff1 -> Canteen A
(7, 4, 2, 1, 1), -- staff2 -> Canteen B
(8, 4, 3, 1, 1) -- staff3 -> Canteen C
ON DUPLICATE KEY UPDATE 
    ISDEFAULT = VALUES(ISDEFAULT),
    ISACTIVE = VALUES(ISACTIVE);

-- ============================================================
-- 7. CUSTOMERS & EMPLOYEES
-- ============================================================
-- Create CMS_CUSTOMER entries for the eaters (Perm, Cont, OCE, Vis)
INSERT INTO CMS_CUSTOMER (CUSTOMERID, USERID, CTYPEID, DISPNAME, STATUSID) VALUES 
(1, 9, 1, 'Perm Emp 1', 10),
(2, 10, 1, 'Perm Emp 2', 10),
(3, 11, 1, 'Perm Emp 3', 10),
(4, 12, 1, 'Perm Emp 4', 10),
(5, 13, 1, 'Perm Emp 5', 10),
(6, 14, 1, 'Perm Emp 6', 10),
(7, 15, 1, 'Perm Emp 7', 10),
(8, 16, 2, 'Cont Emp 1', 10),
(9, 17, 2, 'Cont Emp 2', 10),
(10, 18, 2, 'Cont Emp 3', 10),
(11, 19, 2, 'Cont Emp 4', 10),
(12, 20, 2, 'Cont Emp 5', 10),
(13, 21, 3, 'OCE Emp 1', 10),
(14, 22, 3, 'OCE Emp 2', 10),
(15, 23, 4, 'Visitor 1', 10)
ON DUPLICATE KEY UPDATE USERID = VALUES(USERID), CTYPEID = VALUES(CTYPEID), DISPNAME = VALUES(DISPNAME), STATUSID = VALUES(STATUSID);

-- Permanent Employees (with Employee Levels for Official Request approval workflow)
INSERT INTO CMS_PERMEMP (CUSTOMERID, EMPCODE, DEPT, DESIG, EMPLEVEL) VALUES 
(1, 'P001', 'Propulsion', 'Engineer SE', 'SE'),
(2, 'P002', 'Propulsion', 'Engineer SD', 'SD'),
(3, 'P003', 'Avionics', 'Scientist SC', 'SC'),
(4, 'P004', 'Avionics', 'Technician B', 'SB01'),
(5, 'P005', 'Admin', 'Admin Officer', 'SD'),
(6, 'P006', 'Accounts', 'Accounts Officer', 'SD'),
(7, 'P007', 'Directorate', 'Director', 'SG')
ON DUPLICATE KEY UPDATE EMPCODE = VALUES(EMPCODE), DEPT = VALUES(DEPT), DESIG = VALUES(DESIG), EMPLEVEL = VALUES(EMPLEVEL);

-- Level Approver Tier Mapping (SB01, SC, SD -> L1; SE, SF, SG -> L2)
INSERT INTO CMS_LVLMAP (EMPLEVEL, APPRLVL, ISACTIVE) VALUES 
('SB01', 'L1', 1),
('SC', 'L1', 1),
('SD', 'L1', 1),
('SE', 'L2', 1),
('SF', 'L2', 1),
('SG', 'L2', 1)
ON DUPLICATE KEY UPDATE APPRLVL = VALUES(APPRLVL), ISACTIVE = VALUES(ISACTIVE);

-- Contract Employees
INSERT INTO CMS_CONTEMP (CUSTOMERID, CONTCODE, VENDORNAME, DEFAULTCANTEENID, CONTSTART, CONTEND) VALUES 
(8, 'C001', 'Vendor A', 1, '2026-01-01', '2026-12-31'),
(9, 'C002', 'Vendor A', 1, '2026-01-01', '2026-12-31'),
(10, 'C003', 'Vendor B', 2, '2026-06-01', '2026-12-31'),
(11, 'C004', 'Vendor B', 2, '2026-06-01', '2026-12-31'),
(12, 'C005', 'Vendor C', 1, '2026-01-01', '2027-01-01')
ON DUPLICATE KEY UPDATE CONTCODE = VALUES(CONTCODE), VENDORNAME = VALUES(VENDORNAME), DEFAULTCANTEENID = VALUES(DEFAULTCANTEENID), CONTSTART = VALUES(CONTSTART), CONTEND = VALUES(CONTEND);

-- Other Center Employees
INSERT INTO CMS_OCEEMP (CUSTOMERID, EMPCODE, CENTERNAME, DEPT, DESIG) VALUES 
(13, 'O001', 'SAC', 'Payload', 'Engineer SD'),
(14, 'O002', 'URSC', 'Satellite', 'Scientist SC')
ON DUPLICATE KEY UPDATE EMPCODE = VALUES(EMPCODE), CENTERNAME = VALUES(CENTERNAME), DEPT = VALUES(DEPT), DESIG = VALUES(DESIG);

-- Visitors
INSERT INTO CMS_VISITOR (CUSTOMERID, VISNAME, VISORG, VISPURPOSE, VISDATE, VALIDUNTIL, CREATEDBY, STATUSID) VALUES 
(15, 'Visitor One', 'Tech Corp', 'Meeting', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 DAY), 1, 10)
ON DUPLICATE KEY UPDATE VISNAME = VALUES(VISNAME), VISORG = VALUES(VISORG), VISPURPOSE = VALUES(VISPURPOSE), VISDATE = VALUES(VISDATE), VALIDUNTIL = VALUES(VALIDUNTIL), CREATEDBY = VALUES(CREATEDBY), STATUSID = VALUES(STATUSID);

-- ============================================================
-- 8. SEED WALLETS (0-Balance for Contract Employees & Visitors)
-- ============================================================
INSERT INTO CMS_WALLET (WALLETID, CUSTOMERID, BALANCE, RESERVEDAMT, STATUSID) VALUES 
(1, 8, 0.00, 0.00, 10),
(2, 9, 0.00, 0.00, 10),
(3, 10, 0.00, 0.00, 10),
(4, 11, 0.00, 0.00, 10),
(5, 12, 0.00, 0.00, 10),
(6, 15, 0.00, 0.00, 10)
ON DUPLICATE KEY UPDATE BALANCE = VALUES(BALANCE);

-- KIOSK DEVICES
INSERT INTO CMS_KIOSK (KIOSKID, DEVICECODE, DEVICENAME, IPADDRESS, CANTEENID, KIOSKTYPE, STATUSID)
VALUES 
(1, 'KSK-COUNTER-01', 'Canteen A Staff Counter 1', '192.168.1.15', 1, 'STAFF_COUNTER', 10),
(2, 'KSK-LOBBY-01', 'Canteen A Lobby Self-Service', '192.168.1.14', 1, 'EMP_SELF_SERVICE', 10)
ON DUPLICATE KEY UPDATE 
    DEVICENAME = VALUES(DEVICENAME),
    IPADDRESS = VALUES(IPADDRESS),
    CANTEENID = VALUES(CANTEENID),
    KIOSKTYPE = VALUES(KIOSKTYPE),
    STATUSID = VALUES(STATUSID);

SET FOREIGN_KEY_CHECKS = 1;
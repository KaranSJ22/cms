USE CMS_DB
GO

PRINT '=== OBJECT COUNTS BY TYPE ==='
SELECT type, COUNT(*) AS cnt
FROM sysobjects
WHERE type IN ('U', 'V', 'TR')
GROUP BY type
ORDER BY type
GO

PRINT '=== USER TABLES (EXPECTED: 49 = 47 dbo + 2 cowaa dummy) ==='
SELECT USER_NAME(uid) AS owner_name, name
FROM sysobjects
WHERE type = 'U'
ORDER BY owner_name, name
GO

PRINT '=== VIEWS (EXPECTED: 1 cowaa.CMS_VEMP) ==='
SELECT USER_NAME(uid) AS owner_name, name
FROM sysobjects
WHERE type = 'V'
ORDER BY owner_name, name
GO

PRINT '=== TRIGGERS (EXPECTED: 35) ==='
SELECT name
FROM sysobjects
WHERE type = 'TR'
ORDER BY name
GO


USE CMS_DB
GO

PRINT '=== OBJECT COUNTS BY TYPE ==='
SELECT type, COUNT(*) AS cnt
FROM sysobjects
WHERE type IN ('U', 'TR')
GROUP BY type
ORDER BY type
GO

PRINT '=== USER TABLES (EXPECTED: 47) ==='
SELECT name
FROM sysobjects
WHERE type = 'U'
ORDER BY name
GO

PRINT '=== TRIGGERS (EXPECTED: 37) ==='
SELECT name
FROM sysobjects
WHERE type = 'TR'
ORDER BY name
GO


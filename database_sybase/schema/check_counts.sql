USE cowaa
GO

PRINT '=== CMS OBJECT COUNTS BY TYPE ==='
SELECT type, COUNT(*) AS cnt
FROM sysobjects
WHERE type IN ('U', 'V', 'TR')
  AND (
    (type = 'U'  AND uid = USER_ID('dbo') AND name LIKE 'CMS\_%' ESCAPE '\')
    OR (type = 'V'  AND name = 'CMS_VEMP')
    OR (type = 'TR' AND name LIKE 'TR\_CMS\_%' ESCAPE '\')
  )
GROUP BY type
ORDER BY type
GO

PRINT '=== CMS USER TABLES (EXPECTED: 47 dbo CMS_* tables) ==='
SELECT USER_NAME(uid) AS owner_name, name
FROM sysobjects
WHERE type = 'U'
  AND uid = USER_ID('dbo')
  AND name LIKE 'CMS\_%' ESCAPE '\'
ORDER BY owner_name, name
GO

PRINT '=== CMS VIEWS (EXPECTED: 1 cowaa.CMS_VEMP) ==='
SELECT USER_NAME(uid) AS owner_name, name
FROM sysobjects
WHERE type = 'V'
  AND name = 'CMS_VEMP'
ORDER BY owner_name, name
GO

PRINT '=== CMS TRIGGERS (EXPECTED: 35 TR_CMS_*) ==='
SELECT name
FROM sysobjects
WHERE type = 'TR'
  AND name LIKE 'TR\_CMS\_%' ESCAPE '\'
ORDER BY name
GO

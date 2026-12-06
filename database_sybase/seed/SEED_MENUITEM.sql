/* ============================================================
   FILE    : SEED_MENUITEM.sql
   ENGINE  : SAP Sybase ASE 16
   PURPOSE : Seeds standard canteen menu items and their active price
             bands using dbo.CMSADDMENUITEM and dbo.CMSADDITEMPRICE.
   NOTES   :
   - Customer Types: PRM, CNT, OCE, VIS, OFF.
   - Safe to run on fresh databases or rerun repeatedly (idempotent).
   - Uses VARCHAR(8000) instead of MySQL JSON datatype.
   - Requires SEED_STATUS.sql, SEED_AUTONO.sql, SEED_DATA.sql, and
     SEED_SERVICE.sql first.
   ============================================================ */

USE CMS_DB
GO

-- 1. Ensure auto-number configuration for CMS_MENUITEM exists
DECLARE @VTODAY DATETIME
SELECT @VTODAY = CONVERT(DATETIME, CONVERT(CHAR(8), GETDATE(), 112))

IF NOT EXISTS (
    SELECT 1 FROM dbo.CMS_AUTONOS
    WHERE TBLNAME = 'CMS_MENUITEM' AND DATAITEM = 'MENUCODE'
)
BEGIN
    INSERT INTO dbo.CMS_AUTONOS (
        TBLNAME, DATAITEM, ITEMLEN, PREFIXCHAR, LASTNO, LASTGENDATE, STATUSID
    ) VALUES (
        'CMS_MENUITEM', 'MENUCODE', 15, 'ITM', 0, @VTODAY, 10
    )
END
GO

-- 2. Helper procedure to seed a single menu item with price band
IF OBJECT_ID('dbo.TMP_SEED_ONE_ITEM') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_ONE_ITEM
GO

CREATE PROCEDURE dbo.TMP_SEED_ONE_ITEM
    @p_shortname   VARCHAR(30),
    @p_itemname    VARCHAR(100),
    @p_descr       VARCHAR(255),
    @p_isspecial   TINYINT,
    @p_servcode    VARCHAR(20),
    @p_isoffser    TINYINT,
    @p_prices_json VARCHAR(8000),
    @p_createdby   INT
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @v_service_id INT
    DECLARE @v_menu_id    INT
    DECLARE @v_eff_from   DATETIME

    SELECT @v_service_id = NULL, @v_menu_id = NULL
    SELECT @v_eff_from = CONVERT(DATETIME, '20250101', 112)

    -- Resolve service ID if service code is specified
    IF @p_servcode IS NOT NULL
    BEGIN
        SELECT TOP 1 @v_service_id = SERVICEID
        FROM dbo.CMS_SERVICE
        WHERE SERVCODE = @p_servcode
    END

    -- Create menu item via stored procedure if not already existing
    IF NOT EXISTS (SELECT 1 FROM dbo.CMS_MENUITEM WHERE ITEMNAME = @p_itemname)
    BEGIN
        EXEC dbo.CMSADDMENUITEM @p_shortname, @p_itemname, @p_descr, @p_isspecial, @v_service_id, @p_isoffser, @p_createdby
    END

    -- Look up the menu item ID
    SELECT TOP 1 @v_menu_id = MENUITEMID
    FROM dbo.CMS_MENUITEM
    WHERE ITEMNAME = @p_itemname

    -- Attach complete 5-tier price band if not already configured
    IF @v_menu_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.CMS_ITEMPRICE WHERE MENUITEMID = @v_menu_id)
    BEGIN
        EXEC dbo.CMSADDITEMPRICE @v_menu_id, @v_eff_from, @p_prices_json, @p_createdby
    END
END
GO

-- 3. Batch seeding driver procedure
IF OBJECT_ID('dbo.TMP_SEED_ALL_MENUITEMS') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_ALL_MENUITEMS
GO

CREATE PROCEDURE dbo.TMP_SEED_ALL_MENUITEMS
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @v_mgr_id INT

    -- Look up Canteen Manager ID (mgr1)
    SELECT TOP 1 @v_mgr_id = USERID
    FROM dbo.CMS_USER
    WHERE LOGINID = 'mgr1'

    IF @v_mgr_id IS NULL
        SELECT @v_mgr_id = 2

    -- ============================================================
    -- A. BREAKFAST SERVICE ITEMS
    -- ============================================================

    -- 1. Idli Vada with Sambar & Chutney
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Idli Vada',
        'Idli Vada with Sambar & Chutney',
        'Steamed rice cakes (2 pcs) and crispy medu vada (1 pc) served with hot sambar and fresh coconut chutney.',
        0, 'BREAKFAST', 0,
        '[{"CTYPECODE":"PRM","PRICE":15.00},{"CTYPECODE":"CNT","PRICE":25.00},{"CTYPECODE":"OCE","PRICE":20.00},{"CTYPECODE":"VIS","PRICE":35.00},{"CTYPECODE":"OFF","PRICE":25.00}]',
        @v_mgr_id

    -- 2. Crispy Masala Dosa
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Masala Dosa',
        'Masala Dosa',
        'Dosa with spiced potato masala, served with sambar and chutney.',
        0, 'BREAKFAST', 0,
        '[{"CTYPECODE":"PRM","PRICE":25.00},{"CTYPECODE":"CNT","PRICE":40.00},{"CTYPECODE":"OCE","PRICE":30.00},{"CTYPECODE":"VIS","PRICE":55.00},{"CTYPECODE":"OFF","PRICE":40.00}]',
        @v_mgr_id

    -- 3. Poori with Potato Sagu
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Poori Sagu',
        'Poori with Spiced Potato Sagu',
        'pooris (3 pcs) served with traditional spiced potato sagu.',
        0, 'BREAKFAST', 0,
        '[{"CTYPECODE":"PRM","PRICE":20.00},{"CTYPECODE":"CNT","PRICE":35.00},{"CTYPECODE":"OCE","PRICE":25.00},{"CTYPECODE":"VIS","PRICE":45.00},{"CTYPECODE":"OFF","PRICE":35.00}]',
        @v_mgr_id

    -- 4. Kanda Poha
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Kanda Poha',
        'Kanda Poha',
        'Flattened rice tempered with mustard, curry leaves, onions, turmeric, and roasted crunchy peanuts.',
        0, 'BREAKFAST', 0,
        '[{"CTYPECODE":"PRM","PRICE":12.00},{"CTYPECODE":"CNT","PRICE":20.00},{"CTYPECODE":"OCE","PRICE":15.00},{"CTYPECODE":"VIS","PRICE":30.00},{"CTYPECODE":"OFF","PRICE":20.00}]',
        @v_mgr_id

    -- ============================================================
    -- B. LUNCH SERVICE ITEMS
    -- ============================================================

    -- 5. Standard South Indian Lunch Thali (Base Meal)
    EXEC dbo.TMP_SEED_ONE_ITEM
        'South Thali',
        'South Indian Lunch Thali',
        'Steamed  rice, drumstick sambar, pepper rasam, seasonal vegetable poriyal, curd, appalam, and pickle.',
        0, 'LUNCH', 0,
        '[{"CTYPECODE":"PRM","PRICE":30.00},{"CTYPECODE":"CNT","PRICE":50.00},{"CTYPECODE":"OCE","PRICE":40.00},{"CTYPECODE":"VIS","PRICE":75.00},{"CTYPECODE":"OFF","PRICE":50.00}]',
        @v_mgr_id

    -- 6. Standard North Indian Lunch Thali
    EXEC dbo.TMP_SEED_ONE_ITEM
        'North Thali',
        'North Indian Lunch Thali',
        'Whole wheatchapati (3 pcs), dal tadka, paneer vegetable sabzi, steamed jeera rice, fresh curd, and salad.',
        0, 'LUNCH', 0,
        '[{"CTYPECODE":"PRM","PRICE":35.00},{"CTYPECODE":"CNT","PRICE":55.00},{"CTYPECODE":"OCE","PRICE":45.00},{"CTYPECODE":"VIS","PRICE":85.00},{"CTYPECODE":"OFF","PRICE":55.00}]',
        @v_mgr_id

    -- 7. Dum Vegetable Biryani (Special Item)
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Veg Biryani',
        'Vegetable Biryani with Raita',
        'served with cooling onion raita.',
        1, 'LUNCH', 0,
        '[{"CTYPECODE":"PRM","PRICE":45.00},{"CTYPECODE":"CNT","PRICE":70.00},{"CTYPECODE":"OCE","PRICE":55.00},{"CTYPECODE":"VIS","PRICE":100.00},{"CTYPECODE":"OFF","PRICE":70.00}]',
        @v_mgr_id

    -- 8. Tempered Curd Rice
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Curd Rice',
        'Tempered Curd Rice with Pickle',
        'Served with mango pickle.',
        0, 'LUNCH', 0,
        '[{"CTYPECODE":"PRM","PRICE":15.00},{"CTYPECODE":"CNT","PRICE":25.00},{"CTYPECODE":"OCE","PRICE":20.00},{"CTYPECODE":"VIS","PRICE":35.00},{"CTYPECODE":"OFF","PRICE":25.00}]',
        @v_mgr_id

    -- ============================================================
    -- C. EVENING SNACKS & TEA ITEMS
    -- ============================================================

    -- 9. Punjabi Samosa
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Samosa',
        'Samosa',
        'Served with Chutney',
        0, 'SNACKS', 0,
        '[{"CTYPECODE":"PRM","PRICE":10.00},{"CTYPECODE":"CNT","PRICE":18.00},{"CTYPECODE":"OCE","PRICE":15.00},{"CTYPECODE":"VIS","PRICE":25.00},{"CTYPECODE":"OFF","PRICE":18.00}]',
        @v_mgr_id

    -- 10. Medu Vada Snack
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Medu Vada',
        'Medu Vada',
        'Served with chutney.',
        0, 'SNACKS', 0,
        '[{"CTYPECODE":"PRM","PRICE":12.00},{"CTYPECODE":"CNT","PRICE":20.00},{"CTYPECODE":"OCE","PRICE":15.00},{"CTYPECODE":"VIS","PRICE":30.00},{"CTYPECODE":"OFF","PRICE":20.00}]',
        @v_mgr_id

    -- 11. Masala Chai
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Tea',
        'Tea',
        'Tea',
        0, 'SNACKS', 0,
        '[{"CTYPECODE":"PRM","PRICE":7.00},{"CTYPECODE":"CNT","PRICE":12.00},{"CTYPECODE":"OCE","PRICE":10.00},{"CTYPECODE":"VIS","PRICE":15.00},{"CTYPECODE":"OFF","PRICE":12.00}]',
        @v_mgr_id

    -- 12. Coffee
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Coffee',
        'Coffee',
        'Coffee',
        0, 'SNACKS', 0,
        '[{"CTYPECODE":"PRM","PRICE":7.00},{"CTYPECODE":"CNT","PRICE":12.00},{"CTYPECODE":"OCE","PRICE":10.00},{"CTYPECODE":"VIS","PRICE":15.00},{"CTYPECODE":"OFF","PRICE":12.00}]',
        @v_mgr_id

    -- ============================================================
    -- D. DINNER SERVICE ITEMS
    -- ============================================================

    -- 13. Dinner Chapati Meal
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Chapati Meal',
        'Dinner Chapati Meal with Dal & Sabzi',
        'Fresh whole wheat chapatis (3 pcs), homestyle yellow dal fry, seasonal mixed vegetable sabzi, and green salad.',
        0, 'DINNER', 0,
        '[{"CTYPECODE":"PRM","PRICE":25.00},{"CTYPECODE":"CNT","PRICE":40.00},{"CTYPECODE":"OCE","PRICE":35.00},{"CTYPECODE":"VIS","PRICE":60.00},{"CTYPECODE":"OFF","PRICE":40.00}]',
        @v_mgr_id

    -- 14. Jeera Rice with Dal Tadka
    EXEC dbo.TMP_SEED_ONE_ITEM
        'Jeera Rice Dal',
        'Jeera Rice with Dal Tadka & Papad',
        'Fragrant cumin-tempered basmati rice served with double tadka arhar dal, roasted papad, and pickle.',
        0, 'DINNER', 0,
        '[{"CTYPECODE":"PRM","PRICE":25.00},{"CTYPECODE":"CNT","PRICE":40.00},{"CTYPECODE":"OCE","PRICE":35.00},{"CTYPECODE":"VIS","PRICE":60.00},{"CTYPECODE":"OFF","PRICE":40.00}]',
        @v_mgr_id

    SELECT 'Menu items and pricing bands seeded successfully' AS STATUS
END
GO

EXEC dbo.TMP_SEED_ALL_MENUITEMS
GO

DROP PROCEDURE dbo.TMP_SEED_ALL_MENUITEMS
GO
DROP PROCEDURE dbo.TMP_SEED_ONE_ITEM
GO

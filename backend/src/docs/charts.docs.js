/**
 * @swagger
 * components:
 *   parameters:
 *     ChartStartDateParam:
 *       in: query
 *       name: startDate
 *       schema:
 *         type: string
 *         format: date
 *       description: Start date in YYYY-MM-DD format (defaults to 29 days prior to endDate, or today for capacity-utilization)
 *     ChartEndDateParam:
 *       in: query
 *       name: endDate
 *       schema:
 *         type: string
 *         format: date
 *       description: End date in YYYY-MM-DD format (defaults to today)
 *     ChartCanteenIdParam:
 *       in: query
 *       name: canteenId
 *       schema:
 *         type: integer
 *       description: Optional canteen ID filter (omit for campus-wide totals)
 *     ChartLimitParam:
 *       in: query
 *       name: limit
 *       schema:
 *         type: integer
 *         minimum: 1
 *         maximum: 100
 *         default: 10
 *       description: Maximum number of top items to return (1-100)
 */

/**
 * @swagger
 * /api/charts/booking-trend:
 *   get:
 *     summary: Daily bookings, served, no-show & revenue trend
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Booking trend chart retrieved successfully
 *       400:
 *         description: Invalid query parameters
 *       401:
 *         description: Authentication required
 *
 * /api/charts/channel-mix:
 *   get:
 *     summary: Booking channel mix (PB / KS / WI) by canteen
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Channel mix chart retrieved successfully
 *
 * /api/charts/fulfillment-funnel:
 *   get:
 *     summary: Order fulfillment & wastage breakdown by booking status
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Fulfillment funnel chart retrieved successfully
 *
 * /api/charts/customer-type-split:
 *   get:
 *     summary: Consumption & spend breakdown by customer category
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Customer type split chart retrieved successfully
 *
 * /api/charts/wallet-flow:
 *   get:
 *     summary: Daily wallet inflows, debits & holds breakdown
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Wallet flow chart retrieved successfully
 *
 * /api/charts/withdrawal-status:
 *   get:
 *     summary: Wallet withdrawal request status breakdown
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Withdrawal status chart retrieved successfully
 *
 * /api/charts/top-items:
 *   get:
 *     summary: Top N selling menu items by quantity & revenue
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *       - $ref: '#/components/parameters/ChartLimitParam'
 *     responses:
 *       200:
 *         description: Top selling items chart retrieved successfully
 *
 * /api/charts/service-demand:
 *   get:
 *     summary: Meal service demand (Breakfast / Lunch / Snacks / Dinner)
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Service demand chart retrieved successfully
 *
 * /api/charts/peak-hours:
 *   get:
 *     summary: Hourly serving counter throughput
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Peak serving hours chart retrieved successfully
 *
 * /api/charts/capacity-utilization:
 *   get:
 *     summary: Day-menu capacity vs booked quantity utilization
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Capacity utilization chart retrieved successfully
 *
 * /api/charts/official-pipeline:
 *   get:
 *     summary: Official catering requests & value by status
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Official catering pipeline chart retrieved successfully
 *
 * /api/charts/kiosk-usage:
 *   get:
 *     summary: Kiosk terminal booking load & throughput
 *     tags: [Charts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ChartStartDateParam'
 *       - $ref: '#/components/parameters/ChartEndDateParam'
 *       - $ref: '#/components/parameters/ChartCanteenIdParam'
 *     responses:
 *       200:
 *         description: Kiosk usage chart retrieved successfully
 */

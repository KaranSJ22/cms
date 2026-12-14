import * as MenuTemplateRepository from "./menutemplate.repository.js";
import { BadRequestError, NotFoundError } from "../../common/errors/appError.js";
import { toMySQLDate } from "../../utils/dateTime.js";

/**
 * Creates a new menu template header.
 * @param {Object} data - Template creation payload.
 * @returns {Promise<Object|null>} Created menu template row.
 */
export const addMenuTemplate = async (data) => {
  const result = await MenuTemplateRepository.addMenuTemplate(data);
  return result;
};

/**
 * Updates an existing menu template header.
 * @param {Object} data - Template update payload including `PMENUTPLID`.
 * @returns {Promise<Object|null>} Updated menu template row.
 */
export const updateMenuTemplate = async (data) => {
  const result = await MenuTemplateRepository.updateMenuTemplate(data);
  return result;
};

/**
 * Fetches a menu template header and its detail items by ID.
 * @param {number|string} id - Menu template ID.
 * @returns {Promise<{HEADER: Object, ITEMS: Array<Object>}>} Template header and items.
 */
export const getMenuTemplate = async (id) => {
  const result = await MenuTemplateRepository.getMenuTemplate(id);
  if (!result || !result.HEADER) {
    throw new NotFoundError(`Menu Template with ID ${id} not found.`);
  }
  return result;
};

/**
 * Lists menu templates matching optional canteen and service filters.
 * @param {Object} filters - Filter parameters (`PCANTEENID`, `PSERVICEID`).
 * @returns {Promise<Array<Object>>} List of menu template rows.
 */
export const listMenuTemplates = async (filters) => {
  const result = await MenuTemplateRepository.listMenuTemplates(filters);
  return result;
};

/**
 * Deactivates a menu template by ID.
 * @param {number|string} id - Menu template ID.
 * @returns {Promise<Object|null>} Deactivation result row.
 */
export const deactivateMenuTemplate = async (id) => {
  const result = await MenuTemplateRepository.deactivateMenuTemplate(id);
  return result;
};

/**
 * Adds a menu item detail line to an active menu template.
 * @param {Object} data - Template detail payload including `PMENUTPLID`.
 * @returns {Promise<Object|null>} Created template detail row.
 */
export const addMenuTemplateDt = async (data) => {
  // Validate template exists and is active
  const tpl = await MenuTemplateRepository.getMenuTemplate(data.PMENUTPLID);
  if (!tpl || !tpl.HEADER) {
    throw new NotFoundError(`Menu Template with ID ${data.PMENUTPLID} not found.`);
  }
  if (tpl.HEADER.STATUSID !== 10) {
    throw new BadRequestError(`Cannot add details to an inactive template.`);
  }
  
  const result = await MenuTemplateRepository.addMenuTemplateDt(data);
  return result;
};

/**
 * Removes a menu template detail line by detail ID.
 * @param {number|string} dtId - Template detail ID.
 * @returns {Promise<Object|null>} Removal result row.
 */
export const removeMenuTemplateDt = async (dtId) => {
  const result = await MenuTemplateRepository.removeMenuTemplateDt(dtId);
  return result;
};

/**
 * Lists detail items belonging to a menu template.
 * @param {number|string} id - Menu template ID.
 * @returns {Promise<Array<Object>>} List of template detail rows.
 */
export const listMenuTemplateDt = async (id) => {
  const result = await MenuTemplateRepository.listMenuTemplateDt(id);
  return result;
};

/**
 * Bulk-generates daily meal slots and menu items over a date range from matching weekday templates.
 * @param {Object} data - Bulk generation payload (`PCANTEENID`, `PSERVICEID`, `PSTARTDATE`, `PENDDATE`, `PCREATEDBY`).
 * @returns {Promise<{TOTALSLOTS_CREATED: number, TOTALITEMS_INSERTED: number}|Object>} Generation summary counts.
 */
export const bulkGenerateMenu = async (data) => {
  const startDate = toMySQLDate(data.PSTARTDATE);
  const endDate = toMySQLDate(data.PENDDATE);

  if (startDate > endDate) {
    throw new BadRequestError("Start date cannot be after end date.");
  }

  const result = await MenuTemplateRepository.bulkGenerateMenu({
    ...data,
    PSTARTDATE: startDate,
    PENDDATE: endDate,
  });
  return result;
};

/**
 * Generates a suggested menu template item draft for a meal service.
 * @param {Object} params - Draft generation options.
 * @param {number|string|null} [params.canteenId] - Optional canteen ID.
 * @param {number|string} params.serviceId - Meal service ID.
 * @param {number} [params.count] - Desired number of draft items (defaults to `6`).
 * @returns {Promise<Array<Object>>} Suggested menu item rows.
 */
export const generateDraft = async ({ canteenId, serviceId, count }) => {
  if (!serviceId) {
    throw new BadRequestError("Service ID is required for generating a template draft.");
  }
  const result = await MenuTemplateRepository.draftMenuTemplate({
    PCANTEENID: canteenId || null,
    PSERVICEID: serviceId,
    PCOUNT: count || 6,
  });
  return result;
};

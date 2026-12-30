// Loads one page of the documents that match a filter. A page past the end gives the last page.
async function getPage(Model, { filter, sort, requestedPage, pageSize = 12, populate = [] }) {
  const total = await Model.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const items = await Model.find(filter)
    .sort(sort)
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .populate(populate);

  return { items, total, page, totalPages };
}

module.exports = getPage;

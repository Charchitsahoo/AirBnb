const PAGE_SIZE = 12;

// Loads one page of the documents that match a filter. A page past the end gives the last page.
async function getPage(Model, { filter, sort, requestedPage, populate = [] }) {
  const total = await Model.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  const items = await Model.find(filter)
    .sort(sort)
    .skip((page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .populate(populate);

  return { items, total, page, totalPages };
}

module.exports = getPage;

const dashboardService = require("../services/dashboardService");
const { sendSuccess } = require("../utils/httpResponses");

async function getDashboardSummary(_request, response) {
  const summary = await dashboardService.getDashboardSummary();
  return sendSuccess(response, {
    message: "Dashboard summary retrieved successfully",
    data: summary,
  });
}

module.exports = { getDashboardSummary };

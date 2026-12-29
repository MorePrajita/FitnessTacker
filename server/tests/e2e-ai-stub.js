// Used ONLY for browser tests: pretends an AI provider is configured so the UI flow can be exercised
// without a real API key. (Real provider calls are covered by the manual test MT-AI-02.)
const foodVision = require("../services/foodVision");
foodVision.isConfigured = () => true;
foodVision.analyzeFoodImage = async () => ({ name: "Masala Dosa", calories: 410, items: [{ name: "Dosa", calories: 300 }], confidence: "medium" });

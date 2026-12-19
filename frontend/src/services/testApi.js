import { testApiConnection, getReports } from "./api";

async function runApiTest() {
  try {
    console.log("Testing ModelAudit API...");

    const connection = await testApiConnection();

    console.log("Connection:", connection);

    const reports = await getReports();

    console.log("Available reports:", reports);

  } catch (error) {
    console.error("API Test Failed:", error.message);
  }
}

runApiTest();
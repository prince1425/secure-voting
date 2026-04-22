// scripts/deploy.js
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);
  console.log("Balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString());

  // Election window: starts in 60 seconds, ends 7 days later.
  // Adjust these for your use case.
  const now = Math.floor(Date.now() / 1000);
  const startTime = now + 1800;
  const endTime = startTime + 7 * 24 * 60 * 60;
  const title = process.env.ELECTION_TITLE || "Student Council Election 2026";

  const Voting = await hre.ethers.getContractFactory("Voting");
  const voting = await Voting.deploy(title, startTime, endTime);
  await voting.waitForDeployment();

  const address = await voting.getAddress();
  console.log("Voting deployed to:", address);
  console.log("Election title:", title);
  console.log("Starts:", new Date(startTime * 1000).toISOString());
  console.log("Ends:  ", new Date(endTime * 1000).toISOString());

  // Write deployment info for backend + frontend to consume.
  const deployment = {
    network: hre.network.name,
    chainId: Number((await hre.ethers.provider.getNetwork()).chainId),
    address,
    title,
    startTime,
    endTime,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
  };

  const outDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
  fs.writeFileSync(
    path.join(outDir, `${hre.network.name}.json`),
    JSON.stringify(deployment, null, 2)
  );

  // Also copy the ABI to backend and frontend shared locations.
  const artifact = await hre.artifacts.readArtifact("Voting");
  const shared = { address, abi: artifact.abi };

  const backendOut = path.join(__dirname, "..", "backend", "src", "contract.json");
  const frontendOut = path.join(__dirname, "..", "frontend", "src", "contract.json");
  fs.writeFileSync(backendOut, JSON.stringify(shared, null, 2));
  fs.writeFileSync(frontendOut, JSON.stringify(shared, null, 2));
  console.log("Wrote contract.json to backend and frontend.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

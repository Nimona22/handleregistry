import { ethers } from "ethers";
import { readFileSync } from "fs";
import * as dotenv from "dotenv";
dotenv.config();

const RPC_URL = "https://rpc.testnet.arc.network";
const PRIVATE_KEY = process.env.PRIVATE_KEY;

const provider = new ethers.JsonRpcProvider(RPC_URL);
const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

const artifact = JSON.parse(readFileSync("./artifacts/contracts/HandleRegistry.sol/HandleRegistry.json", "utf8"));

async function main() {
  console.log("Deploying with account:", wallet.address);

  const balance = await provider.getBalance(wallet.address);
  console.log("Account balance:", ethers.formatEther(balance), "USDC");

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy();
  await contract.waitForDeployment();

  console.log("HandleRegistry deployed to:", await contract.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
import { ethers } from "ethers";
import { readFileSync } from "fs";
import * as dotenv from "dotenv";
dotenv.config();

const RPC_URL = "https://rpc.testnet.arc.network";
const PRIVATE_KEY = process.env.PRIVATE_KEY;
const CONTRACT_ADDRESS = "0xF8278aD7B430303129D72F005B852906a32AA7b4";
const USDC_ADDRESS = "0x3600000000000000000000000000000000000000";

const provider = new ethers.JsonRpcProvider(RPC_URL);
const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

const artifact = JSON.parse(readFileSync("./artifacts/contracts/HandleRegistry.sol/HandleRegistry.json", "utf8"));
const contract = new ethers.Contract(CONTRACT_ADDRESS, artifact.abi, wallet);

const USDC_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function balanceOf(address account) external view returns (uint256)",
  "function allowance(address owner, address spender) external view returns (uint256)",
];
const usdc = new ethers.Contract(USDC_ADDRESS, USDC_ABI, wallet);

let passed = 0;
let failed = 0;

async function expectRevert(txPromise, label) {
  try {
    await txPromise;
    console.log(`❌ FAIL [${label}] — should have reverted`);
    failed++;
  } catch (e) {
    console.log(`✅ PASS [${label}] — reverted as expected`);
    passed++;
  }
}

async function expectSuccess(txPromise, label) {
  try {
    const tx = await txPromise;
    await tx.wait();
    console.log(`✅ PASS [${label}]`);
    passed++;
  } catch (e) {
    console.log(`❌ FAIL [${label}] — ${e.message}`);
    failed++;
  }
}

async function main() {
  console.log("\n🧪 Running HandleRegistry Tests...\n");

  // Approve USDC spending
  console.log("Approving USDC...");
  const approveTx = await usdc.approve(CONTRACT_ADDRESS, ethers.parseUnits("1000", 6));
  await approveTx.wait();
  console.log("✅ USDC Approved\n");

  // TEST 1: Check price for 3 char handle - 3 months
  const price = await contract.getPrice("abc", 3);
  console.log(`✅ PASS [Price check] — 'abc' 3 months = ${ethers.formatUnits(price, 6)} USDC`);
  passed++;

  // TEST 2: Register 5+ char handle for 3 months
  await expectSuccess(
    contract.register("nimona", 3),
    "Register 'nimona' for 3 months"
  );

  // TEST 3: Check handle owner
  const [owner, expiry] = await contract.getHandle("nimona");
  if (owner === wallet.address) {
    console.log(`✅ PASS [Handle owner correct]`);
    passed++;
  } else {
    console.log(`❌ FAIL [Handle owner incorrect]`);
    failed++;
  }

  // TEST 4: Check primary handle
  const primary = await contract.getPrimaryHandle(wallet.address);
  if (primary === "nimona") {
    console.log(`✅ PASS [Primary handle set correctly]`);
    passed++;
  } else {
    console.log(`❌ FAIL [Primary handle wrong: ${primary}]`);
    failed++;
  }

  // TEST 5: Handle not available after registration
  const available = await contract.isAvailable("nimona");
  if (!available) {
    console.log(`✅ PASS [Handle unavailable after registration]`);
    passed++;
  } else {
    console.log(`❌ FAIL [Handle should not be available]`);
    failed++;
  }

  // TEST 6: Register same handle again should revert
  await expectRevert(
    contract.register("nimona", 3),
    "Register taken handle should revert"
  );

  // TEST 7: Invalid handle (too short)
  await expectRevert(
    contract.register("ab", 3),
    "2 char handle should revert"
  );

  // TEST 8: Invalid handle (uppercase)
  await expectRevert(
    contract.register("Nimona", 3),
    "Uppercase handle should revert"
  );

  // TEST 9: Invalid duration
  await expectRevert(
    contract.register("hello", 5),
    "Invalid duration should revert"
  );

  // TEST 10: Renew handle
  await expectSuccess(
    contract.renew("nimona", 3),
    "Renew 'nimona' for 3 months"
  );

  // TEST 11: Transfer handle
  await expectSuccess(
    contract.transfer("nimona", "0x000000000000000000000000000000000000dEaD"),
    "Transfer 'nimona' to burn address"
  );

  // TEST 12: Old owner can no longer renew
  await expectRevert(
    contract.renew("nimona", 3),
    "Old owner cannot renew after transfer"
  );

  console.log(`\n📊 Results: ${passed} passed, ${failed} failed\n`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
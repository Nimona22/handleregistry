import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ethers";
import * as dotenv from "dotenv";
dotenv.config();

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.20",
  },
  paths: {
    sources: "./contracts",
  },
  networks: {
    arc: {
      type: "http",
      url: "https://rpc.testnet.arc.network",
      accounts: [process.env.PRIVATE_KEY as string],
      chainId: 5042002,
    },
  },
};

export default config;
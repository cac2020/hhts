import { HardhatUserConfig, vars } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import "@openzeppelin/hardhat-upgrades";
import "@nomicfoundation/hardhat-ignition-ethers";

const ETHERSCAN_API_KEY = vars.get("ETHERSCAN_API_KEY");
const INFURA_API_KEY = vars.get("INFURA_API_KEY");
const PRIVATE_KEY1 = vars.get("PRIVATE_KEY1");
const PRIVATE_KEY2 = vars.get("PRIVATE_KEY2");
const PRIVATE_KEY3 = vars.get("PRIVATE_KEY3");
const PRIVATE_KEY4 = vars.get("PRIVATE_KEY4");
const PRIVATE_KEY5 = vars.get("PRIVATE_KEY5");

const config: HardhatUserConfig = {
  solidity: "0.8.28",
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    sepolia: {
      url: `https://sepolia.infura.io/v3/${INFURA_API_KEY}`,
      accounts: [
        PRIVATE_KEY1,
        PRIVATE_KEY2,
        PRIVATE_KEY3,
        PRIVATE_KEY4,
        PRIVATE_KEY5,
      ],
      chainId: 11155111,
    },
  },
  etherscan: {
    apiKey: ETHERSCAN_API_KEY,
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
  mocha: {
    timeout: 40000,
  },
};

export default config;
